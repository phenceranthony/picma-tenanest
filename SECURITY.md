# TenaNest security and licence rules

## Security
- Passwords: Argon2id (min 19 MiB memory, 2 iterations, parallelism 1, unique salt).
- Sessions: random tokens, stored as SHA-256 hashes, in HttpOnly, Secure, SameSite cookies.
- Password reset: random, hashed, single-use links that expire in 30 minutes.
- ID numbers and CCTV credentials: AES-256-GCM, key held in environment variables.
- Payment webhooks: verify the provider's signature; reject duplicates.
- Two-factor login (authenticator app): optional, each user chooses whether to turn it on.
- Tenant isolation: server-side checks plus PostgreSQL row-level security,
  with an app role that cannot bypass it.
- Never commit secrets, connection strings or real personal data.

## Licensing
- Proprietary. Keep this repository private. Add no open-source licence.
- Dependencies: MIT, Apache 2.0 or BSD. No GPL or AGPL without legal approval.
