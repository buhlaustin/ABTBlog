# Studio Empire Cloud Saves (AWS Serverless Stack)

Minimal, reusable AWS serverless backend for optional Studio Empire cloud saves (`us-east-1`).

## Architecture
- **API Gateway HTTP API (v2):** `abt-studio-empire-saves-api` with `$default` stage throttling (20 req/s, 40 burst).
- **Lambda (Node.js 22.x):** `abt-studio-empire-saves-api` (zero external npm dependencies; uses built-in Node `crypto` + Lambda runtime AWS SDK v3).
- **DynamoDB (PAY_PER_REQUEST):**
  - `abt-studio-empire-saves-auth` — user accounts (per-user random salt + `scrypt`), hashed revocable sessions (30-day TTL), and per-IP/per-username rate-limit counters (TTL).
  - `abt-studio-empire-saves-slots` — per-user save slot metadata and optimistic-concurrency checks.
- **S3 Bucket:** `abt-studio-empire-saves-<account-id>` — private (all public access blocked), SSE-S3 encrypted, versioned, lifecycle rule capping noncurrent versions (5 newer versions, 30-day expiry).

## Auth & Privacy Rules
- Basic username + password only. No email, no SES, no password recovery.
- `userId` is always derived server-side from the verified Bearer session token.
- Maximum 10 validated save slots per user; 5 MB compressed payload limit (`413` above cap).
- Optimistic concurrency (`409 Conflict` with cloud metadata if a cloud slot diverged).
- `DELETE /account` permanently deletes the user, all sessions, all slot metadata, and all S3 object versions.

## Deploying
Requires AWS credentials in the environment (never commit credentials):
```bash
chmod +x infra/studio-empire-cloud-saves/deploy.sh
./infra/studio-empire-cloud-saves/deploy.sh
```
