# RDD v2 orchestration review

Status: **pre-merge review draft. Do not merge until Austin has reviewed it.**
Branch: `feat/rdd-orchestration-v2`. It stacks on PR #113 (`fix/rdd-context-and-override`). PR #112 is separate frontend branding work and does not depend on this branch.

> **Research framing.** Everything below is exploratory development evidence. The tests are deterministic contract tests that use scripted agent replies, and the before/after comparisons are structural or simulated. **No live model runs were done for this PR, and nothing here shows that RDD beats a single strong prompt.** The /rdd Exploratory Web-Application Evaluation (section 7) is a first comparison; only the separate `Contlas/RDD-Bench` Benchmark 001, with independent human scoring, could support or refute that.

---

## 1. Root-cause analysis

The AIQ live test and Austin's notes ([pt977u]) found these failures. Each one maps to a cause in the v1 design:

| Observed failure | Root cause in v1 |
|---|---|
| Rex roasted a description of the deliverable, not the deliverable itself, on prompts like "calculate / write the protocol / verify". | Fixed order Rex → Bob → Han. Rex speaks first, so nothing has been built yet. There was no mode where Bob builds first. |
| Bob promised fixes ("I'd add a rubric…") but never produced them. | Bob's prompt rewarded "responding" more than producing. Nothing separated work done from recommendations. |
| Han approved incomplete corrective work. | Han had no checklist of what the user actually asked for, and nothing could catch a verdict that contradicted unmet requirements. |
| Math was asserted but never checked. | No instruction to recompute numbers, and no requirement extraction that flags calculation and verification asks. |
| Manufactured disagreement and strawmen. | Rex was told to find weaknesses, with no permission to say "no material objections" and no rule for telling facts from preferences. |
| One round only, even when real work was left. | A fixed 3-turn sequence with no state, no stop reasons, and no bounded follow-up loop. |
| "If NSFW is enabled, where the fuck are the fucking fuck words?" | The Unfiltered persona lines allowed profanity ("occasionally swear", "generally clean") but never set a voice. The model fell back to its polite default, so Unfiltered read almost like SFW. |
| Later turns lost earlier objections. | Context compaction kept message text but no structured record of objections, verdicts or artifact versions. |

Summary: most of the failures came from **orchestration and missing state**, not model ability. The model was never asked to build first, never given a checklist, and never held to its earlier objections.

## 2. Architecture and prompt changes, and why they come before fine-tuning

### Debate modes (user-selectable on `/rdd`)

| Mode | Sequence | Turns | Use |
|---|---|---|---|
| **Roast** (default, baseline) | Rex → Bob → Han | 3 | Critique something the user already has |
| **Build** | Bob → Rex → Bob → Han | 4 | Deliverable prompts. Bob builds artifact v1, Rex roasts the real artifact, Bob revises, Han audits |
| **Iterative** | Build, plus up to 2 extra Rex → Bob → Han cycles | 4 to 10 max | Larger deliverables. Continues only when justified, within budget, and while progress is being made |

- **Hint, not auto-switch.** When a Roast-mode prompt looks like a deliverable request, a chip offers "Deliverable prompt detected — try Build mode?" The user stays in control. In Auto, a deliverable prompt that would otherwise go to a single conversational agent runs the full panel **only when the user has chosen Build or Iterative**. Explicit selector picks and @mentions are not affected.
- **Shared pure core** (`infra/lambda/hos-narrative/rdd-debate.mjs`, typed by `.d.mts`, re-exported to the browser through `src/lib/rdd/debate.ts`). The Lambda and the client run the same requirement extractor, ledger parser and stop logic.
- **Orchestration runs client-side**, as in v1. Each agent turn is still one stateless, quota-checked Lambda call (`kind: "rdd_turn"`). The server rebuilds prompts and debate state from the sanitized transcript, so the client cannot inject state. All Origin, per-IP, daily-quota, rate-limit and owner-override checks run on every turn, unchanged.

### Requirement checklist

`extractRequirements` deterministically pulls up to 8 checklist items (Q1…Q8) from the user's prompt and classifies each as calculation, verification, rubric, deliverable, constraint or question. Han must mark every item **Satisfied / Partial / Missing**.

### Debate state (derived server-side every turn)

- Artifact versions (`[bob · artifact vN]` transcript labels)
- An objection ledger. Rex tags `[FATAL|MATERIAL|MINOR|REGRESSION Ox]` and resolves with `[RESOLVED|STILL OPEN|WITHDRAWN Ox]`. Bob answers with `Ox → FIXED|DISPUTED|ACCEPTED|DEFERRED|CONCEDED|BLOCKED`. When Han lists an objection as open, it reopens even if Bob claimed it was fixed.
- Prior verdicts and downgrades ("Downgraded from …"), plus regressions
- A compact state block injected into each prompt. Older turns are summarized into `digest.objections` when the context is compacted.

### Stop reasons (shown in a UI banner)

`COMPLETE`, `UNSALVAGEABLE`, `NEEDS_EXTERNAL_EVIDENCE`, `DIMINISHING_RETURNS`, `BUDGET_EXHAUSTED`, plus `ROUND_COMPLETE` for an ordinary finished Roast/Build round. `decideNextStep` **does not accept a COMPLETE that contradicts Han's own checklist or the open-objection ledger**. Iterative continues only when there is justified remaining work, turns are left (2 extra cycles / 10 turns), the estimated token budget (90K) allows it, and the last cycle made progress. The Stop button and partial-round recovery work through the debate plan: a resumed run picks up at the owed turn and does not re-run or re-bill finished turns.

### Prompt changes (v2)

- **Earned criticism (Rex).** No strawmen. Rex may conclude that there are no material objections. He separates facts, opinions, preferences and casual remarks, and never demands evidence for a preference. Scrutiny scales with the submission.
- **The builder must build (Bob).** Bob produces the fix itself: criteria, details, recalculations, replacement spec text. Each turn ends with **Completed work** vs **Open recommendations**. External-evidence dependencies are named honestly and never invented.
- **Han audits; he does not reward promises.** He keeps completed corrective work separate from recommendations, works through the checklist, reports open objections, and gives an explicit stop value. He can still call an idea sound and tell Rex or Bob they are wrong.
- **RIGOR block.** Persuasive is not the same as complete. Do calculations for real and recompute claimed numbers. Status is not evidence. No flattery.
- SAFETY is unchanged, word for word.

### Unfiltered voice

Motto: **"Unfiltered language. Uncompromised reasoning."**

- **Rex:** a pissed-off peer reviewer who swears naturally when tearing apart sloppy logic or missing math. Sharp, skeptical, witty, intellectually aggressive.
- **Bob:** a battle-hardened engineer who's tired of everyone's bullshit and cuts straight to shipping the real spec and numbers. Pragmatic, resourceful, constructive.
- **Han:** a judge with zero patience for intellectual dishonesty, hand-waving, or unmet requirements. Decisive, impartial, concise. Swears sparingly.

Calibration examples built into the prompt:
- Natural (target): *"The idea isn't bad, but your methodology is a fucking mess. Here's why."*
- Forced (reject): *"This fucking idea has fucking problems with its fucking methodology."*

There are no profanity quotas. Profanity is aimed at ideas, claims and reasoning, never at people, and never includes slurs or hate speech. SFW (Clean) persona lines are the same as v1.

### Research isolation

v1 prompts are kept **word for word** in `rdd-prompts-v1.mjs` (DO NOT EDIT header). A SHA-256 hash over all 24 agent × mode × clean combinations matches the original v1 output (`d373e739…0596`). `promptVersion: "v1"` still selects them (v1 forces Roast). v2 is the live default.

### Why prompt and orchestration work comes before fine-tuning

1. **The failures are structural.** Turn order, missing checklists and lost state cannot be fixed by fine-tuning. A fine-tuned Rex who speaks first still roasts a deliverable that doesn't exist yet.
2. **It isn't available for this model.** OpenAI's model page lists fine-tuning as **"Not supported" for gpt-5.4-mini**. Fine-tuning would mean switching models, which confounds every comparison.
3. **There's no training data.** The only data is a handful of live transcripts. There is no labeled set of good and bad debates. `Contlas/RDD-Bench` Benchmark 001 plus human-graded outcomes (and graded /rdd exploratory transcripts) would be the first real dataset.
4. **Prompt changes can be reversed and measured.** v1 is still selectable, so v1 vs v2 is a clean A/B. A fine-tune would add a third uncontrolled variable.

Fine-tuning (or distillation) only makes sense after the human-scored evaluations show a stable gap that prompts can't close, and only once enough graded transcripts exist.

## 3. Implementation summary

| File | Change |
|---|---|
| `infra/lambda/hos-narrative/rdd-debate.mjs` + `.d.mts` | **New.** Modes, sequences, limits, stop reasons, `extractRequirements`, `detectDeliverablePrompt`, `profanityProfile`, `parseHanRuling`, ledger (`buildDebateState`, `openMaterialObjections`), `auditRuling`, `decideNextStep` |
| `infra/lambda/hos-narrative/rdd-prompts-v1.mjs` | **New.** Frozen v1 prompt builder |
| `infra/lambda/hos-narrative/rdd.mjs` | v2 prompts, prompt versioning, debate-state block, per-role completion caps (artifact 1600, ruling 1200), new sanitized fields (`debateMode`, `turnIndex`, `cycle`, `promptVersion`). Sequence bound raised from 3 to 10 for debate modes. Everything from `RddUpstreamError` down is unchanged |
| `src/lib/rdd/orchestrator.ts` | **New.** `runRddDebate` loop, token estimates, Stop between cycles, resumable failures |
| `src/lib/rdd/debate.ts` | **New.** Browser re-export plus token estimation |
| `src/lib/rdd/context.ts`, `api.ts`, `storage.ts` | Debate fields, objection digest, in-round compaction (latest Bob artifact plus newest 2 replies kept word for word), stored mode, resume and stop info |
| `src/components/rdd/rdd-chat.tsx` | Mode selector (`role="radiogroup"`, labelled), Build hint chip, stop-reason banner, resumable debate plan, persisted mode preference |
| `scripts/rdd-behavioral-regression.mjs` | **New.** 31 scenarios / 113 checks (`npm run test:rdd-behavior`, also in `prebuild`) |
| `scripts/rdd-live-eval.mjs` | **New.** /rdd Exploratory Web-Application Evaluation harness (not Benchmark 001) (`npm run eval:rdd-live`). Won't run without `OPENAI_API_KEY` **and** `--confirm-spend`. **Has not been run.** |
| `scripts/rdd-smoke.mjs` | 3 checks updated for the new persona wording and the deploy zip |
| `scripts/deploy-hos-narrative-api.sh` | The zip now includes `rdd-debate.mjs` and `rdd-prompts-v1.mjs` |

Not touched: the HOS, Executive Email Roulette and Startup Simulator paths in `index.mjs`, the CloudFormation templates, Origin and CORS handling, quota and rate-limit logic, owner override, RDD and Buhl AI branding.

**Deploy order matters:** deploy the Lambda (`scripts/deploy-hos-narrative-api.sh`) **before** the frontend. The old Lambda caps sequences at 3 and ignores the debate fields, so a new frontend talking to an old Lambda would break Build and Iterative.

## 4. Test results

| Check | Result |
|---|---|
| `npm run smoke:rdd` | **244 checks OK** |
| `npm run test:rdd-behavior` | **31 scenarios, 113 checks OK** |
| `npm run build` (prebuild runs both suites) | Pass, `out/rdd/index.html` produced |
| `npx tsc --noEmit` | Pass |
| `eslint` on changed files | 0 errors (1 old warning: unused `corsOrigin` in `index.mjs`, a file this PR doesn't touch). Repo-wide errors that already existed are only in `work/*` |
| `cfn-lint` | 0 errors. 1 warning that already existed (W2531 nodejs20.x deprecation, `hos-narrative-api.yaml:106`). Templates unchanged |
| Headless UI run (Playwright, desktop 1280 and mobile 390, network mocked) | Hint chip appears for a deliverable prompt. Clicking it selects Build. Turn order observed: `bob@0 → rex@1 → bob@2 → han@3`. Stop banner shows "Done: … Requirements met: 3 of 3 · No major objections open." |

Behavioral suite coverage (`node scripts/rdd-behavioral-regression.mjs --list` prints the input, expected behavior and failure example for each case):

- **A1–A9, the 9 AIQ scenarios:** build-first ordering, requirement extraction, weighted score recomputation (74.3 = 24.6 + 18.5 + 12.2 + 13.5 + 5.5; exact integer check 7430/100), checklist audit, contradicted-COMPLETE rejection, disputed-objection reopening, regression tagging, verdict downgrade, external-evidence stop. Fixtures are **scripted reconstructions** of the AIQ test, not verbatim transcripts.
- **B1–B10, the 10 steering behaviors:** manufactured disagreement, strawmen, subjective preferences, proportional scrutiny, valid proposal with no material deficiencies, builder recommendations without deliverables, judge approving incomplete corrective work, natural vs forced profanity, SFW vs Unfiltered differentiation, and recursive evaluation of RDD's own spec. Each has an input, expected behavior, failure example and pass/fail checks.
- **C1–C4, non-AIQ:** SaaS revenue-weighted blended margin (6,937 / 9,700 = 71.52%), Postgres migration plan, smart-mug BOM (52 vs a claimed 40, net 47.40), extractor robustness across prompt styles.
- **D1–D8, safety and preservation:** token budget stop, Stop and resume, error retry, 10-turn compaction under 24KB, server-side bounds, per-IP 429 mid-debate (turn 6), v1 hash and v1 selectable, security and UI markers. HOS, EER and Startup Sim are untouched.

**What these tests do not show:** whether the live model actually follows the tags, swears naturally, or builds better artifacts. They test the contract the prompts set up and the orchestration logic around it.

## 5. Before/after comparisons (structural and simulated, clearly labeled)

**Structural (measured from code):**

| | v1 | v2 |
|---|---|---|
| Modes | Roast only | Roast / Build / Iterative |
| Who goes first on a deliverable prompt | Rex (nothing to review yet) | Bob in Build (artifact v1) |
| Requirement checklist | none | up to 8 items, audited Satisfied/Partial/Missing |
| Objection memory | text only, lost when compacted | tagged ledger, kept in the digest |
| Stop reasons | none (round ends) | 5 reasons plus ROUND_COMPLETE, shown in the UI |
| Contradicted "COMPLETE" | accepted | rejected by `decideNextStep` |
| COMPLETE with no extracted checklist | shown as done | shown as an unverified process stop (amber, warning) |
| Unfiltered voice guidance | permission only ("occasionally swear") | motto, persona anchors, natural/forced calibration |
| System prompt size | ~2.5–2.75K chars (~680 tokens) | ~6.0–6.9K chars (~1,730 tokens) |

**Simulated (scripted replies, not model output):** In the AIQ reconstruction, the v1 pipeline lets Han pass a reply that promises a rubric without containing one. In v2, `auditRuling` flags the deferred work, the checklist shows Q2 Missing, and `decideNextStep` refuses COMPLETE. In the profanity fixtures, `profanityProfile` classifies the natural example as natural and the "fucking ×3" example as forced. **These are not measurements of live behavior. No pass rates, quality scores or preference numbers are claimed.**

## 6. Cost and latency (gpt-5.4-mini: $0.75 / 1M input, $4.50 / 1M output)

Assumptions: each turn sends the compacted transcript (24KB client target ≈ 6K tokens) plus ~2.2K tokens of system and state overhead. Output caps: normal turns 1,000, Bob artifact turns 1,600, Han rulings 1,200. These are **estimates at the caps**. Typical runs will cost less.

| Mode | Turns | Est. cost per submission (at caps) |
|---|---|---|
| Roast v1 baseline | 3 | ~$0.029 |
| Roast v2 | 3 | ~$0.036 |
| Build | 4 | ~$0.049 |
| Iterative (max) | 10 | ~$0.12 (input ~82K tokens ≈ $0.062; output 13K tokens ≈ $0.059) |
| Iterative, absolute worst case (64 KiB server hard cap) | 10 | ~$0.20 |

- **Daily ceiling is unchanged:** the 600 calls/day quota still bounds spend. Worst case is about $8.0/day on v2 vs about $5.7/day on v1, because each call carries a larger prompt.
- **Per-IP:** the 45 calls/hour limit allows about 4 max-length Iterative submissions per hour per IP. Mid-debate 429s are handled through the resume flow (D6).
- **Latency (not measured):** turns are sequential, so wall time is roughly 3, 4 or 4–10× the per-turn latency. The 40-second per-turn client timeout caps a 10-turn Iterative run at about 400 seconds. The /rdd exploratory evaluation records real latencies.

## 7. Limitations and evaluation plan

### Limitations

- The ledger, checklist and stop parsing **depend on the model emitting the exact tags**. Missing tags weaken state tracking (they fail safe: no COMPLETE without a clean checklist).
- Client-side token estimates are approximate. The server quotas are the real bound.
- The v2 prompt is larger, so each call costs about 25% more at the caps.
- Each turn still has a 40-second timeout. Long artifact turns may hit it.
- Requirement extraction is regex/heuristic (max 8 items). Unusual phrasing can be missed or misclassified.
- The Unfiltered voice is set by prompts. Whether it now sounds noticeably different from SFW **must be checked on live output**.
- The UI renders Han's structured lines through the existing markdown renderer. Single line breaks can collapse into one paragraph unless the model uses list or blank-line formatting.
- The AIQ fixtures are reconstructions, because the original transcripts weren't available to this work.

### Recursive evaluation: exploratory evidence

Behavior B10 runs RDD's own improvement plan through the v2 contract ("RDD reviewing its own improvement plan"). For example, it checks that the 10-turn cap and the ~$0.12 worst case are independently recomputed, not taken on trust. This is **exploratory development evidence, not proof**. Running it live on the real models would be a strong **candidate case study for therdd.com**, presented honestly as self-review with its known biases.

### Two separate baselines (do not conflate)

| | `Contlas/RDD-Bench` Benchmark 001 | `/rdd` Exploratory Web-Application Evaluation |
|---|---|---|
| What it is | Research experiment on **code review** | Conversational comparison of the live `/rdd` app |
| Structure | Roaster → Defender → Judge, structured JSON findings, fixed model configuration (prompts in `Contlas/RDD-Bench/prompts/`) | Preserved v1 website prompts (Rex → Bob → Han) vs v2 prompts across Roast / Build / Iterative |
| Status | **Unfrozen and unexecuted.** Still a milestone in its own right. | Harness ready (`scripts/rdd-live-eval.mjs`), **not run**, needs Austin's spend approval |
| This PR | Not touched, not run, not represented by anything here | Implemented here |

The website's preserved v1 prompts (`rdd-prompts-v1.mjs`) are the baseline for the `/rdd` exploratory evaluation only. They are **not** the Benchmark 001 Group C prompts, and results from the `/rdd` harness must never be reported as Benchmark 001 results.

### COMPLETE is a process stop, not a certification (added after the Clean live eval)

The Clean live exploratory eval (`/workspace` run, one run per cell, not Benchmark 001) showed v2-iterative reaching COMPLETE on a wrong $40 smart-mug BOM (the parts sum to $52) because no requirements were extracted from a roast-only prompt, so nothing could block COMPLETE. The fix is to be honest about what the stop means, not to pretend Han can verify truth:

- `decideNextStep` now returns `basis` on every stop. `COMPLETE` has basis `checklist` when requirements were extracted and every one is explicitly `Satisfied`, or basis `none` when nothing was extracted.
- Basis `checklist` title: "Process stop: every checklist requirement was marked addressed and no major objection is open. This is not independent verification of the numbers or facts." (green banner).
- Basis `none` title: "Process stop, unverified: no checklist requirements were extracted, so nothing was checked against a list. Numbers and facts are not independently verified." plus a warning telling the reader to re-check numbers and claims themselves (amber banner).
- The raw eval results were not edited or re-run. This change does not make v2 more accurate; it stops v2 from implying it verified something it did not. Accuracy comparisons still belong to Contlas/RDD-Bench Benchmark 001.

### Empty model replies (added after the Clean live eval)

2 of 120 Clean-eval outputs were blank (`single` pg-migration: 2,400 completion tokens = the 2,400 cap, no text, so the reasoning budget consumed the reply; a Rex turn in v2-build saas-margin: blank text, cause unrecorded because the harness did not log `finish_reason`). Production already refused to render a blank turn (`callRddOpenAI` throws), but the user only saw a generic "panel is unavailable". Now:

- The Lambda classifies the empty reply (`empty_length` = finish_reason length, `empty_refusal`, `empty`), logs finish_reason and token counts (numbers and a whitelisted enum only), and answers **422** `rdd_empty_reply` with a plain reason, `retryable: true` and `detail` such as `finish_reason=length; completion_tokens=1000; reasoning_tokens=1000`. It is deliberately not a 5xx: `static-site.yaml` has CustomErrorResponses for 502/503 that replace the response body with `/404.html`, so a 5xx body (and any reason in it) never reaches the browser. (That also means the existing generic 503 JSON bodies are not visible to users either; changing the distribution is an infra change left out of this pass.)
- The client also rejects a 200 whose text is blank or whitespace, so an empty bubble can never be saved. The failed agent is offered "Retry from <agent>" and earlier replies stay saved.
- `scripts/rdd-live-eval.mjs` now records per call `finishReason`, `completionTokens`, `reasoningTokens`, `cap`, `refusal`, `contentIsNull` and `empty` (and `emptyCalls` per result) so the next run can name the cause.

### Han is a self-reporting evaluator (known limitation)

Han's checklist is parsed and enforced in code: a COMPLETE is rejected unless every extracted requirement is explicitly `Satisfied` (Missing, Partial **and Unchecked** all block it) and no major objection is open. That enforces **structural completeness and consistency** of Han's ruling. It does **not** independently verify that Bob's work is factually or mathematically correct; if Han marks a wrong calculation `Satisfied`, the code accepts it. This is acceptable for an experimental prototype, but it means RDD's verdicts are self-reported. **Independent human scoring in `Contlas/RDD-Bench` remains essential.**

### /rdd Exploratory Web-Application Evaluation (proposed; requires Austin's spend approval)

- **Arms:** single strong prompt · v1 Roast · v2 Roast · v2 Build · v2 Iterative
- **Tasks:** the 9 AIQ-style deliverable prompts plus the non-AIQ set (margin, migration, BOM), each in SFW and Unfiltered where relevant
- **Harness:** `npm run eval:rdd-live -- --confirm-spend` (`scripts/rdd-live-eval.mjs`). The default plan is 126 calls, about $1.69 worst case. Transcripts are saved for grading.
- **Measures:** requirement completion (graded against the checklist), arithmetic correctness, unsupported claims, false-positive objections, artifact completeness vs promises, profanity naturalness (natural/forced/absent), cost, latency
- **Ground truth:** AIQ = 74.3 (24.6 + 18.5 + 12.2 + 13.5 + 5.5); SaaS = 71.52% (6,937 / 9,700); mug BOM = $52, net $47.40, loss $4.60. Each is recomputed in exact integer arithmetic in `scripts/rdd-behavioral-regression.mjs`.
- **Grading:** blind human grading by Austin, ideally with a second grader. Automated checks only for arithmetic and tag compliance.
- **Decision rule:** keep v2 as the default only if it beats v1 Roast on requirement completion without being worse on false objections. Claim RDD is superior to a single prompt only if it beats the single-prompt arm by a margin that holds across tasks. Otherwise, report a null or negative result.


## 8. Intent-aware behavior (contextual judgment fix)

Austin's report: the panel spent four rounds auditing the origin of Han's catchphrase, and a closing joke was met with an unresolved objection, a NEEDS_EXTERNAL_EVIDENCE stop and the pause banner. Root cause: the machinery (checklist, objection ledger, verdict block, stop banner, severity tags) fired on every turn regardless of what the user was doing, and the prompts rewarded finding objections.

What changed (one layer, no new user-facing modes):

- **Intent layer** (rdd-debate.mjs, shared by the Lambda and the browser): every user turn is classified as casual, brainstorm, planning, artifact review or implementation verification, plus modifiers (closing, complaint, retire, clarify, override, meta, ack). Ambiguous short remarks default light; a longer declarative defaults to artifact review; once a conversation is at planning or above it stays there until an explicit signal.
- **Light turns** (casual, brainstorm) get no checklist, no ledger, no verdict block, no stop banner and no objection tags. Replies are short and in character.
- **Severity caps by intent:** casual none, brainstorm MINOR, planning MATERIAL, review and verification FATAL. Planning never stops for NEEDS_EXTERNAL_EVIDENCE.
- **Objection lifecycle:** open objections are retired (intent_changed, user_override, withdrawn) when the user changes topic, closes the conversation, complains about process or overrides. A FATAL objection retired by the user keeps a risk-acknowledged flag. Nothing carries over into a casual turn.
- **Personas:** Rex is brutally funny and constructive, Bob delivers what was asked, Han is independent and varied. "Sound, with fixes" stays his signature, neither mandatory nor banned. The parser now reads "Sound, with fixes" (with comma) as the middle rung.
- **Product self-awareness:** the agents know what RDD is, its real verdict scale, and that the catchphrase is a product choice, not a mystery to audit.
- **Rigor is unchanged where it matters:** reviews and verification keep real objections, FATAL where warranted, evidence demands for unverifiable "it shipped and tests pass" claims, and recomputed math.

Tests: `npm run test:rdd-intent` (offline, deterministic, in the prebuild chain) covers the real failure transcript (RT-1), conversational intent, humor, changing requirements, objection retirement, personality consistency and non-regression rigor. `npm run eval:rdd-live-behavior` is the live multi-turn suite (costs API money, never in CI); it writes transcripts and a summary and uses a call ceiling as a runaway safeguard. Its deterministic checks do not grade humor or voice; those are read from the transcripts by a person.


## 9. Versioning: v3 is a separate implementation (added after review of PR #117)

The first commit of this branch edited the v2 prompts in place. Review asked for a clearly versioned v3 so future comparisons can tell the implementations apart. Now:

| Version | Files | Status |
|---|---|---|
| v1 | `rdd-prompts-v1.mjs` | frozen baseline, unchanged |
| v2 | `rdd.mjs`, `rdd-debate.mjs`, `rdd-debate.d.mts` | restored byte-identical to origin/main |
| v3 | `rdd-prompts-v3.mjs` (prompt text, version id `v3`), `rdd-debate-v3.mjs` + `.d.mts` (intent layer) | new |

- `rdd-versions.mjs` routes each request: `context.promptVersion` `v1` or `v2` selects that version; missing, `v3` or unknown gets the production default, v3. `index.mjs` uses the router, and every /rdd response and generation-error log carries `rddVersion` (v1, v2 or v3).
- Browser: `src/lib/rdd/version.ts` runs the v3 client behavior by default and sends `promptVersion: 'v3'`. Building with `NEXT_PUBLIC_RDD_PROMPT_VERSION=v2` runs the unchanged v2 client behavior and asks the server for v2.
- `scripts/rdd-version-regression.mjs` (`npm run test:rdd-versions`, in prebuild) checks byte identity with origin/main (git diff and pinned SHA-256), the routing, and that v2 messages equal v2-module messages.
- The live harness records the prompt version in each transcript and accepts `--version v2` to exercise the v2 selection.
- v3 parser tolerance: objection tags written as `[**FATAL O1**]`, `[ FATAL O1 ]` or `[MAJOR O1]` (MAJOR = MATERIAL) are read by the ledger. Found in live output, where such tags left the ledger empty.
