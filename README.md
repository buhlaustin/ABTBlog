# austinbuhltech.com

Personal website for [Austin Buhl](https://github.com/buhlaustin): about, blog, and hosted projects under `/work`.

- **Production URL:** [austinbuhltech.com](https://austinbuhltech.com)
- **Stack:** Next.js (static export), Tailwind CSS, Markdown blog
- **Deploy:** S3 + CloudFront — see [docs/deploy-aws.md](docs/deploy-aws.md)

## Development

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Hosted project assets live in `work/` (source of truth). `npm run prebuild` copies them to `public/play/` (e.g. `/play/hos/index.html`) so they do not collide with Next routes under `/work/[slug]/`.

## Adding hosted work

1. Create `work/<slug>/` with your app (static entry HTML or assets).
2. Register the project in `src/lib/work-registry.ts` (`kind: "hosted"`, `hostedEntry`).
3. Add the slug to `scripts/copy-work-assets.mjs` `projects` array.
4. Register the slug in `src/lib/work-registry.ts` (sitemap is generated from the registry at build time via `src/app/sitemap.ts`).
5. Add a Next route under `src/app/work/<slug>/page.tsx` using `workPageMetadata()` from `src/lib/work-seo.ts`.

## House of Strategy (HOS)

Game source is in `work/hos/`. Play at `/work/hos/`. Upstream history lives in [buhlaustin/HOS](https://github.com/buhlaustin/HOS).

## Blog

Posts are Markdown files in `content/blog/` with frontmatter (`title`, `date`, `description`, optional `slug`, `tags`).

## SEO

- Site-wide defaults live in `src/lib/site.ts`; per-page metadata uses `pageMetadata()` in `src/lib/seo.ts`.
- `npm run audit:seo` fails the build if the bare domain appears in marketing titles/descriptions.
- `robots.txt` and `sitemap.xml` are emitted by Next at build time (`src/app/robots.ts`, `src/app/sitemap.ts`).

## RDD chat (/rdd)

Roast-Driven Development (RDD), "Your ideas. Under fire.", is an experimental chat (Rex = Roaster, Bob = Builder, Han = Judge).

- **Client:** src/app/(main)/rdd/page.tsx, src/components/rdd/, src/lib/rdd/ (routing, localStorage history, API client). History lives only in the browser's localStorage.
- **Server:** the shared hos-narrative Lambda (kind rdd_turn, one agent per request) in infra/lambda/hos-narrative/rdd.mjs. Model is fixed to gpt-5.4-mini (RDD_OPENAI_MODEL); HOS/EER/Startup Sim stay on OPENAI_MODEL (gpt-4o-mini).
- **Cost ceilings:** atomic DynamoDB counters (HosNarrativeRddUsageTable in infra/cloudformation/hos-narrative-api.yaml): global per-UTC-day ceiling (RddDailyLimit) and per-viewer-IP hourly window (RddPerIpHourlyLimit, salted IP hash only). There is no in-memory fallback: if RDD_USAGE_TABLE or RDD_IP_SALT is missing, or DynamoDB errors, /rdd fails closed (503) without calling OpenAI. The in-memory store exists only for tests, injected explicitly.
- **Public endpoint:** the Function URL is AuthType NONE, so Origin/Referer checks are a browser policy, not authentication; the hard global ceiling is the cost bound. /rdd requires an exact allowed Origin. The per-IP bucket uses the connection source IP (never X-Forwarded-For or a client-sent CloudFront-Viewer-Address). Optional hardening: set the same 32-128 char value as HosOriginVerifySecret on the static-site stack (deploy first) and pass it to the narrative deploy as HOS_ORIGIN_VERIFY_SECRET (GitHub secret + workflow env, see docs); then /rdd rejects direct Function URL calls (403) and trusts CloudFront-Viewer-Address for per-viewer limits. Direct lambda:InvokeFunction is limited to Function URL calls (InvokedViaFunctionUrl). See docs/rdd-endpoint-security.md.
- **Errors:** every Lambda path (HOS, EER, Startup Sim, RDD) returns a generic error plus a requestId correlation id; upstream error bodies and err.message never reach the browser.
- **Stop:** cancels the browser fetch and any remaining agent turns. A reply already generating on the server may still finish and count toward usage/cost.
- **Logs:** prompts, history, and model output are never logged; only sanitized metadata.
- **Tests:** npm run smoke:rdd (offline; OpenAI and DynamoDB mocked). Runs in prebuild.
