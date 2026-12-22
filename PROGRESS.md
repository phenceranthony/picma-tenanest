# Progress
Done: Step 1A (schema, migrations, sign-in, roles, RLS, audit of logins, isolation test).
Not yet: optional two-factor (user choice), password reset (needs an email provider), AES-GCM fields, file uploads.
Decisions: Neon; app connects as tenanest_app; own authentication, not Neon Auth.
Next: Step 1B (Super Admin), including optional two-factor and password change.
Preview: proposed long-lived Neon branch `preview` with its own APP_DATABASE_URL and DATABASE_URL_UNPOOLED.
