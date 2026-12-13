# /rdd endpoint security notes

The /rdd chat shares the `austinbuhltech-hos-narrative` Lambda with House of Strategy, Executive Email Roulette, and Startup Simulator. Its Function URL is `AuthType: NONE`, so anyone on the internet can POST to it directly. This document records what is enforced in code and what is a deliberate tradeoff.
The /rdd page is the Roast-Driven Development (RDD) chat, featuring three equal participants: Rex (Roaster), Bob (Builder), and Han (Judge).

## Enforced

| Control | Where | Behavior |
|---|---|---|
| Global daily ceiling | DynamoDB `HosNarrativeRddUsageTable`, `reserveRddCall` | Atomic conditional ADD per UTC day (default 600). Holds across all Lambda instances and every client. This is the hard cost bound. |
| No in-memory fallback | `getRddStore` in `infra/lambda/hos-narrative/index.mjs` | Missing `RDD_USAGE_TABLE` or `RDD_IP_SALT`, or any DynamoDB error -> 503 `rdd_unavailable`, zero OpenAI calls. The memory store is test-only and must be injected via `__setRddTestHooks`. |
| Per-IP hourly window | `viewerIp` in `rdd.mjs` | Uses `requestContext.http.sourceIp` (set by AWS from the TCP connection). `X-Forwarded-For` and client-sent `CloudFront-Viewer-Address` are ignored. `CloudFront-Viewer-Address` is trusted only when the origin-verify header matches. |
| Origin policy | `isAllowedRddOrigin` / `isAllowedOrigin` | /rdd needs an exact allowed `Origin` (no Referer fallback). Legacy games: exact Origin, or the Referer's parsed origin (the old prefix match accepted `https://austinbuhltech.com.evil.example`). Empty `ALLOWED_ORIGINS` in Lambda denies all. |
| CloudFront-only /rdd (optional) | `ORIGIN_VERIFY_SECRET` + static-site `OriginCustomHeaders` | When configured, /rdd rejects requests without the secret `x-abt-origin-verify` header (403, no OpenAI call). CloudFront overwrites any viewer-sent copy of that header. Legacy games are unaffected because some clients call the Function URL directly. |
| No direct Invoke API | `HosNarrativePublicInvokePermission` | `InvokedViaFunctionUrl: true` limits the public `lambda:InvokeFunction` grant to Function URL calls, so nobody can hand-craft an event (and a fake `sourceIp`) through the Invoke API. |
| Body-size DoS cap | `handler` in `index.mjs` | Raw body > 12,000 bytes -> 413 for every legacy kind (unchanged). Only `kind: rdd_turn` may go up to `RDD_MAX_BODY_BYTES` (64 KiB); nothing larger is parsed. The browser compacts context to ~24 KB (see below), so a real client never gets near the cap. |
| Structured /rdd limits | `sanitizeRddContext` / `sanitizeRddDigest` in `rdd.mjs` | Latest user message 2,000 chars; other messages 2,000 (user) / 4,000 (agent); 14 verbatim messages / 24,000 chars; digest 4,000 chars, 12 items per list, 400 chars per item. The current round is always kept verbatim; anything else that doesn't fit is counted and named in the prompt, never dropped silently. |
| Owner rate-limit override | `hasValidOwnerKey` in `rdd.mjs` | Optional. See "Owner rate-limit override" below. |
| Client-safe errors | `handler` / `handleRddTurn` | Generic error text, a `code`, and a `requestId` (Lambda request id) for CloudWatch correlation. Upstream error bodies are drained and discarded; `err.message` is never returned or logged. |

## Tradeoffs (not fixable in code alone)

- **Origin/Referer are not authentication.** Non-browser clients can forge them. Real authentication would need IAM-authed Function URLs behind CloudFront OAC (with signed POST bodies), per-user tokens, or WAF. All are architecture changes; the global ceiling bounds the worst case at the daily limit.
- **Without the origin-verify secret**, requests through CloudFront arrive from CloudFront edge IPs, so the per-IP bucket is per edge location (coarser; can throttle several real users together), and a direct caller gets their own bucket. Either way the global ceiling holds. Turn on the secret to get true per-viewer buckets and block direct /rdd calls.
- **IP rotation** (many source IPs) defeats any per-IP limit; only the global ceiling stops it.
- **Stop does not cancel billed inference.** The Function URL is BUFFERED, and Lambda does not abort the outbound OpenAI request when the browser disconnects. Stop halts the displayed sequence and any remaining turns; a turn already in flight may still complete and be billed (it was already counted against the ceiling when reserved).

## Rollout for the origin-verify secret

1. Generate a value: `openssl rand -hex 32`.
2. Update the static-site stack with `HosOriginVerifySecret=<value>` (CloudFront starts sending the header; the Lambda ignores it until step 3).
3. Add GitHub secret `HOS_ORIGIN_VERIFY_SECRET=<value>`, add `env: HOS_ORIGIN_VERIFY_SECRET: ${{ secrets.HOS_ORIGIN_VERIFY_SECRET }}` to the "Deploy stack and Lambda code" step in `.github/workflows/deploy-hos-narrative-api.yml` (or run `HOS_ORIGIN_VERIFY_SECRET=<value> ./scripts/deploy-hos-narrative-api.sh` locally), and redeploy the narrative API. `scripts/deploy-hos-narrative-api.sh` passes it as `OriginVerifySecret`; later deploys without it keep the stack's existing value.
4. Verify: a POST to `/play/hos/narrate` with `kind: rdd_turn` works; the same POST straight to the Function URL returns 403.

Doing step 3 before step 2 makes /rdd return 403 for everyone (games keep working).

## Long conversations ("Payload too large" fix)

Each agent turn is a stateless request that carries the conversation. Before this fix the browser sent the last 14 messages at up to 1,500 chars each (up to ~21 KB), the shared handler rejected anything over 12,000 bytes before parsing, and the server would only have used 9,000 chars of it anyway. Every turn in a round adds one reply, so after ~3 rounds a long prompt fit for Rex (11,659 bytes) and failed for Bob (12,828 bytes); Han never ran. `scripts/rdd-payload-repro.mjs` reproduces it deterministically.

Now `src/lib/rdd/context.ts` builds every request to a 24,000-byte target: the current round verbatim, then earlier rounds verbatim (newest first) while they fit, and a structured digest of anything older (earlier pitches, constraints/facts the user stated such as budget and timeline, Han's verdicts, Rex/Bob positions). If a turn still fails (timeout, 429, 503, network), completed replies stay in the thread and the UI offers "Retry from Bob" / "Continue from Han", which runs only the agents still owed.

## Owner rate-limit override

For the site owner only. A request with header `x-rdd-owner-key` equal to the Lambda's `RDD_OWNER_BYPASS_TOKEN` skips the per-IP hourly window and the global daily ceiling.

- **Fail closed:** empty, unset, or shorter-than-32-char token = no override for anyone. A wrong key gets the normal limits (no error that confirms whether an override exists).
- **Still enforced:** exact Origin, the optional CloudFront origin-verify gate, the body-size cap, input validation, and the in-memory 20 requests/minute burst guard.
- **Comparison:** both values are SHA-256 hashed, then compared with `crypto.timingSafeEqual`, so neither content nor length leaks through timing.
- **Never logged or echoed:** logs record only `rdd_owner_bypass` / `rdd_owner_key_rejected` with `ownerBypass: true|false`. Successful owner turns return `owner: true`, never the key.
- **Cost:** owner turns are not counted against the daily ceiling, so they are bounded only by the burst guard and your own use.

Setup (once, from a machine with the AWS credentials the deploy script uses):

```bash
export HOS_RDD_OWNER_BYPASS_TOKEN="$(openssl rand -hex 32)"; echo "$HOS_RDD_OWNER_BYPASS_TOKEN"   # save it in your password manager
./scripts/deploy-hos-narrative-api.sh
```

The script passes it as the `NoEcho` CloudFormation parameter `RddOwnerBypassToken` (wired to `RDD_OWNER_BYPASS_TOKEN`). Later deploys that don't set it, including the GitHub Actions deploy on merge, keep the existing value. To manage it from GitHub instead, add a repo secret `HOS_RDD_OWNER_BYPASS_TOKEN` and these lines under the "Deploy stack and Lambda code" step in `.github/workflows/deploy-hos-narrative-api.yml` (a workflow edit has to be pushed by someone whose token can change workflows):

```yaml
        env:
          HOS_RDD_OWNER_BYPASS_TOKEN: ${{ secrets.HOS_RDD_OWNER_BYPASS_TOKEN }}
```

Use: on /rdd, open **Owner access** at the bottom of the sidebar, paste the key, and press **Save owner key**. The header shows "Owner override active" (or "Owner key not accepted" if the server didn't accept it). **Remove owner key** clears it from the browser. The key lives in this browser's localStorage under `rdd:v1:owner-key`, separate from conversations; "Clear history" doesn't remove it. Use it only on your own devices.

Rotate: rerun the setup with a new value. Disable: `HOS_RDD_OWNER_BYPASS_TOKEN=off ./scripts/deploy-hos-narrative-api.sh`.

## RDD v2 debate modes (feat/rdd-orchestration-v2)

- New sanitized `rdd_turn` context fields: `debateMode` (roast | build | iterative), `turnIndex`, `cycle`, `promptVersion` (v2 default; v1 frozen baseline forces roast). Debate sequences are bounded server-side to 10 turns (v1: 3). Each turn is still one quota-checked call; Origin, per-IP, daily ceiling, rate-limit and owner-override checks are unchanged.
- Debate state (objection ledger, checklist, prior verdicts) is derived server-side from the sanitized transcript; the client cannot inject it.
- Deploy order: Lambda first (the zip now includes `rdd-debate.mjs` and `rdd-prompts-v1.mjs`), then the frontend. See `docs/rdd-v2-orchestration-review.md`.
