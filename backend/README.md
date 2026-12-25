# Backend — Legal Case Advisor

Quick start (Windows PowerShell):

1. Install dependencies

```powershell
cd backend
npm install
```

2. Generate Prisma client and create DB

```powershell
npx prisma generate
npx prisma db push
npm run seed
```

3. Run dev server

```powershell
npm run dev
```

Contact messages require MongoDB and SMTP configuration in `backend/.env`. Copy
`.env.example`, set `MONGODB_URI`, `ADMIN_EMAIL`, `EMAIL_USER`, `EMAIL_PASS`,
and a long `ADMIN_JWT_SECRET`. The admin API expects a JWT bearer token whose
payload includes `role: "admin"` (or `isAdmin: true`).

API Endpoints:
- GET /api/health
- POST /api/analyze { text }
- POST /api/contact { fullName, email, phone, subject, message }
- GET/PATCH/DELETE /api/admin/contact-messages (admin JWT required)
- GET /api/admin/contact-messages/unread-count (admin JWT required)
- GET /api/admin/contact-messages/recent (admin JWT required)
- PATCH /api/admin/contact-messages/:id/read (admin JWT required)

The backend emits Socket.IO `contact:created` and `contact:updated` events to
authenticated admin connections. Set `FRONTEND_ORIGIN` when the dashboard is
served from a different origin.
- Admin: GET/POST /api/ipc (stubs)

Notes:
- Add your OpenAI API key to `.env` as `OPENAI_API_KEY` and implement `llmService.ts` to enable LLM fallback.
# Authentication setup

Configure `MONGODB_URI`, `AUTH_JWT_SECRET` (at least 32 random characters),
`FRONTEND_ORIGIN`, and SMTP credentials in the backend environment. In
production, set `FRONTEND_ORIGIN` to the exact frontend origin; use a
comma-separated list only when multiple trusted origins are required.

Apply the SQLite complaint ownership migration with `npm run prisma:deploy`.
Provision an administrator only from a trusted environment by setting
`ADMIN_SETUP_EMAIL`, `ADMIN_SETUP_FULL_NAME`, `ADMIN_SETUP_PHONE`, and a strong
`ADMIN_SETUP_PASSWORD`, then running `npm run create-admin`. Clear the setup
password from the environment after provisioning. There is no public admin
registration endpoint.

User sessions use an HttpOnly cookie backed by MongoDB session records.
Password reset email delivery requires the configured SMTP settings.
