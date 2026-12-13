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
