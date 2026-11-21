# Maintenance Request System

## Use case

The system helps residents report maintenance issues in a residential building. Administrators assign reports to approved technicians, who share updates and resolve their assigned requests. Administrators also control staff access by reviewing technician and admin registrations.

| Role              | What they can do                                                                             |
| ----------------- | -------------------------------------------------------------------------------------------- |
| Resident (`user`) | Create and track their requests; message technicians while work is open or in progress.      |
| Technician        | Prioritize assigned requests, exchange messages, resolve work, and delete resolved requests. |
| Administrator     | Prioritize and assign requests; approve or reject staff access through `/admin/accounts`.    |

### Example: reporting a leaking kitchen tap

1. A resident signs in through `/login` and submits a request titled **Leaking kitchen tap**, with the location **Unit 204, kitchen**, category **Plumbing**, and a description of the leak. The request starts with status **Open** and no priority.
2. An administrator signs in through `/admin-login`, opens the dashboard, reviews **Awaiting priority**, sets the priority to **Normal**, reviews technician workloads, chooses a technician in the report row, and selects **Assign report**. This changes its status to **In progress**. Until assignment, technicians cannot view or respond to the report.
3. The assigned technician signs in through `/technician-login`, opens the dashboard, and responds with a proposed visit time. Dashboards automatically check for updates about every five seconds, so the resident sees the assigned technician and response without refreshing.
4. The assigned technician can add further responses, which appear automatically on the resident's dashboard.
5. After fixing the tap, the assigned technician selects **Mark as resolved**, optionally adding notes about the repair. The request changes to **Resolved** and records the resolution time. The result and notes appear automatically on the resident's dashboard.
6. The assigned technician can select **Delete resolved request** and confirm to permanently remove the request and its responses from both dashboards.

Technician and admin accounts require approval from an existing administrator before receiving staff access. See [Sign-in and account verification](#sign-in-and-account-verification) for the approval process and [Create the first local admin](#3-create-the-first-local-admin) for initial setup.

### Report dashboards

Only administrators and the assigned technician can set, change, or clear a report's priority. Residents see the current priority but cannot choose one on submission or change it through the API. New reports start without a priority. Both staff dashboards have an **Awaiting priority** view containing reports without a priority; technicians see only their assigned reports. Save priority directly in a report row or in its detail view. Saving a priority removes the report from this view; clearing it returns the report to the view.

Administrators see report totals, unassigned reports, work in progress, and resolved reports. The technician workload panel shows each technician’s active and total assignments; select a technician or **Unassigned** to filter the report table. Assign or reassign active reports directly from a row or from the report’s detail view.

Technicians see a dashboard of their own assigned reports, ordered by priority (urgent, high, normal, low, then reports without a priority), with newest reports first within each priority. The dashboard also shows progress and priority counts. Both staff dashboards support search, status and priority filters. Select **View report** to read the full description, location, requester, assignment, responses, and resolution notes. Residents can send messages on their own open or in-progress reports; conversations become read-only after resolution, closure, or cancellation; residents, assigned technicians, and administrators can read the conversation, with each message labeled by sender. Technicians can post updates and resolve work from this view. **Back to reports** returns to the dashboard with its filters preserved. Assignments and updates refresh automatically about every five seconds.

## Sign-in and account verification

- `/login`: resident sign-in and registration.
- `/technician-login`: technician sign-in and registration.
- `/admin-login`: admin sign-in and registration.
- `/pending-approval`: account verification status for new staff.
- `/admin/accounts`: existing admins review new technician and admin accounts, with role filters, search, approval, and rejection.

Staff registration records the requested role but keeps the account's actual role as `user`. Only an existing admin can grant the requested role. Rejected accounts do not receive staff access. Reviews record the reviewing admin and timestamp; repeated reviews are rejected. Pending staff cannot enter the dashboard or review accounts. Account approval is separate from email verification.

If there is no admin yet, the system owner must provision the first admin before staff requests can be approved.

Once an admin exists, all subsequent staff requests are reviewed through `/admin/accounts`. No public registration endpoint grants admin access automatically.

## Run the site locally

Use Node.js 24 and pnpm 12.4.1 (the version declared in `package.json`). Run the commands below from the project root, which contains this README and the root `package.json`. Local development uses Wrangler and does not require a Cloudflare login.

### 1. Configure the environment

Create a `.env` file in the project root:

```dotenv
VITE_SERVER_URL=http://localhost:3000
BETTER_AUTH_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3001
BETTER_AUTH_SECRET=replace-with-your-generated-secret
```

Generate a secret with this command, then paste its output into `BETTER_AUTH_SECRET`:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

The secret must be at least 32 characters long. Keep your existing secret if the project is already configured. The `.env` file is ignored by Git.

### 2. Install dependencies and start both services

```bash
pnpm install
pnpm run dev
```

Installation generates the environment types. Startup applies any pending migrations to the local D1 database and starts the API and frontend. Existing local data persists across restarts.

Wait until the terminal shows the frontend URL and Wrangler's `Ready on http://localhost:3000` message. Keep this terminal running while using the site; press `Ctrl+C` to stop it.

| Service                         | URL                                                                                          |
| ------------------------------- | -------------------------------------------------------------------------------------------- |
| Website                         | [http://localhost:3001](http://localhost:3001)                                               |
| Admin registration/sign-in      | [http://localhost:3001/admin-login](http://localhost:3001/admin-login)                       |
| API health check (returns `OK`) | [http://localhost:3000/api/health](http://localhost:3000/api/health)                         |
| Local database viewer           | [http://localhost:3000/cdn-cgi/local/explorer](http://localhost:3000/cdn-cgi/local/explorer) |

Use **`pnpm run dev`** exactly. `pnpm dev run` forwards an extra `run` argument to Vite, which makes it serve the wrong folder and can cause a 404 on port 5173.

To start one service separately, use `pnpm run dev:web` or `pnpm run dev:server` in separate terminals.

### Share the local app through Cloudflare Tunnel

Run this from the project root:

```bash
pnpm run dev:tunnel
```

The command uses `cloudflared` from `.cache/cloudflared`, your `PATH`, or the `CLOUDFLARED_BIN` environment variable. If it is missing, [install cloudflared](https://developers.cloudflare.com/tunnel/downloads/) first.

Wait for **Tunnel ready** and open the printed HTTPS URL. The current URL is also saved in `.cache/tunnel/url.txt`. The website and API share this origin so sign-in cookies and report actions work through the tunnel. The launcher sets the public API URL, authentication URL, and allowed origin for its child processes; your root `.env` stays unchanged.

This session uses ports 3101 (website), 3100 (API), and 9239 (debugger), so it can run alongside `pnpm run dev`. It uses your existing local database. Anyone with the link can open the app, and the app's sign-in and role permissions still apply. Press `Ctrl+C` in the tunnel terminal to stop the tunnel and its dev servers.

[Quick Tunnels](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) are temporary development links. The address changes on each start and works while the launcher is running. A permanent hostname requires a named tunnel and a domain in your Cloudflare account.

### 3. Create the first local admin

The first admin must be provisioned manually so it can approve subsequent staff registrations.

1. Open [the admin registration page](http://localhost:3001/admin-login), choose registration, and create an account. For example, use the name `Test Admin`, email `admin@example.com`, and a password of at least 8 characters. Enter the same password in the confirmation field. The account initially has pending approval status.
2. Open [Local Explorer](http://localhost:3000/cdn-cgi/local/explorer). Select **D1 → maintenance-request-system**, then open its SQL editor. Run this query, replacing the email with the one you registered:

```sql
UPDATE "user"
SET role = 'admin',
    requested_role = 'admin',
    approval_status = 'approved',
    updated_at = CAST(unixepoch('subsecond') * 1000 AS INTEGER)
WHERE email = 'admin@example.com';
```

3. Check that the account was updated:

```sql
SELECT email, role, requested_role, approval_status
FROM "user"
WHERE email = 'admin@example.com';
```

4. Sign out and sign back in through `/admin-login`. Open [the account approvals page](http://localhost:3001/admin/accounts).

Register through the app before running the query. Registration creates the password credentials in the `account` table as well as the `user` row.

To test approval, use another browser or a private window to register through `/technician-login` or `/admin-login` with a different email. In the first admin's browser, refresh `/admin/accounts` and approve the new account. Sign in with that account to verify its technician or admin access.

### View local database records

[Local Explorer](http://localhost:3000/cdn-cgi/local/explorer) includes a table browser and SQL editor. Select the `user` table to see registrations and approval status.

Local accounts and requests are saved under `apps/server/.wrangler/state`. The Cloudflare dashboard's D1 Studio displays the separate remote database. Generated local configuration and secrets are ignored by Git.

You can also query the local database from the project root after its first startup:

```bash
pnpm --filter server exec wrangler d1 execute maintenance-request-system --local --config .wrangler/dev/wrangler.json --persist-to .wrangler/state --command 'SELECT email, role, approval_status FROM "user";'
```

### Troubleshooting local startup

| Symptom                                                | What to do                                                                                                                                                                                 |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `ERR_CONNECTION_REFUSED` opening the site              | Start `pnpm run dev` and wait for both services to be ready. Open port 3001.                                                                                                               |
| Registration says `Failed to fetch`                    | Check that the API at `http://localhost:3000` returns `OK` and that `VITE_SERVER_URL=http://localhost:3000` in the root `.env`. Restart the dev session after changing environment values. |
| A 404 page on port 5173                                | Stop the current session and start it with `pnpm run dev`.                                                                                                                                 |
| `Address already in use`                               | Stop the earlier development session with `Ctrl+C` before starting another. The app needs ports 3000 and 3001.                                                                             |
| Registered users are missing from Cloudflare D1 Studio | Open Local Explorer to view accounts created by the local app.                                                                                                                             |
| The first admin is still pending                       | Verify the query matched its registered email, then sign out and sign back in.                                                                                                             |

## Database Setup

This project uses Cloudflare D1 (SQLite) with Drizzle ORM.

Runtime database access uses the Cloudflare `DB` binding. Alchemy configures it for deployment in `packages/infra/alchemy.run.ts`; Wrangler configures it locally in `apps/server/wrangler.local.json`. If a local `DATABASE_URL` is present, it is only for database tooling.

Alchemy provisions the remote D1 database and applies migrations during `pnpm run deploy`. Local API startup applies migrations automatically.

After changing the schema, generate migration files:

```bash
pnpm run db:generate
```

To apply local migrations without starting the API:

```bash
pnpm --filter server run db:migrate:local
```

## Environment Configuration

Keep local environment values in one ignored `.env` at the repository root. See [Configure the environment](#1-configure-the-environment) for the local values and secret generation command.

The root `.env.schema` defines validation and public/secret visibility. Each app imports only the keys it needs through its own `.env.schema`; infrastructure and database tooling reuse the server's schema. Varlock generates `src/env.ts` during installation; run `pnpm run env:generate` after changing a schema. Commit schemas, and keep secrets in the ignored root `.env` or your deployment platform.

Import the generated `ENV` accessor in application code. Shared database and auth packages receive configuration or initialized clients from the application. See [Varlock's monorepo guide](https://varlock.dev/guides/monorepos/).

For Cloudflare, Alchemy loads and validates deployment inputs with `varlock/auto-load` in its Node/Bun deployment process. Worker code reads native bindings; web clients use the framework's public env API through `src/env.public.ts` where needed. Alchemy supplies resource URLs and managed database credentials. In-Worker Varlock protections are deferred until an official Alchemy integration is available; see [the non-Wrangler deployment guidance](https://varlock.dev/integrations/cloudflare/#non-wrangler-deploy-tools-alchemy-sst-pulumi).

Bun's automatic env loading is disabled in `bunfig.toml`; the framework integration or server bootstrap loads Varlock. Node deployments must include Varlock and its dependencies alongside the app schema.

Run standalone Node/Bun tools that use Varlock from the owning app directory so they load that app's schema, which imports values from the root `.env`. `env:generate` only generates TypeScript files; it does not initialize environment values in a subsequent command.

## Deployment

The React website and Hono API deploy together as one Cloudflare Worker, backed by D1. The production deployment uses a `workers.dev` address. Website routes such as `/login` and `/dashboard` serve the React app; `/api/*` always reaches the API. `/api/health` returns `OK`.

### Sign in and deploy

Keep the root `.env` configured as described above, including a stable `BETTER_AUTH_SECRET` of at least 32 characters. Sign in to Cloudflare, preview the changes, then deploy from the project root:

```bash
pnpm --filter server exec wrangler login
pnpm run deploy:plan
pnpm run deploy
```

Both deployment commands explicitly select Alchemy's `production` stage. The launcher reuses Wrangler's login without writing its token into the repository. If the login expires, run the login command again. If you have multiple Cloudflare accounts, set `CLOUDFLARE_ACCOUNT_ID` in your shell to select the account containing the database. CI can supply `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, and `BETTER_AUTH_SECRET` as environment secrets instead of using browser login.

Alchemy builds the website and API, uploads the static assets, binds D1, and applies pending SQL migrations. It finds the `maintenance-request-system` database by name, creating it if missing. Review the plan against the intended account before deploying; local development records remain in the separate local database.

The deployment prints `website` and `server` outputs pointing to the same public URL. Alchemy sets `VITE_SERVER_URL`, `BETTER_AUTH_URL`, and `CORS_ORIGIN` to that URL automatically. The localhost URLs in your root `.env` can stay as they are for local development.

### Verify and provision the first administrator

Open the printed website URL and check `/api/health`. Register through `/admin-login`. If the production database has no administrator yet, use **Cloudflare Dashboard → D1 → maintenance-request-system → Console** to run the [first-admin SQL](#3-create-the-first-local-admin) with your registered email. Sign out and sign back in, then approve other staff accounts through `/admin/accounts`.

Local accounts and passwords are not copied into production. Keep the deployed `BETTER_AUTH_SECRET` stable across deployments.

## Git Hooks and Formatting

- Optional native Vite+ hooks: `pnpm run hooks:setup`
- Docs: [Vite+ commit hooks](https://viteplus.dev/guide/commit-hooks)
- Run checks: `pnpm run check`

## Project Structure

```text
Maintenance-Request-System/
├── apps/
│   ├── web/src/
│   │   ├── components/             # React views and shared app components
│   │   ├── lib/                    # API clients, account helpers, and labels
│   │   └── routes/                 # TanStack Router pages and layouts
│   └── server/src/
│       ├── accounts/
│       │   ├── approvals.ts        # Staff approval queries and reviews
│       │   └── routes.ts           # Current account and approval endpoints
│       ├── requests/
│       │   ├── assignment.ts       # Technician selection and assignment
│       │   ├── creation.ts
│       │   ├── load-request.ts
│       │   ├── messages.ts
│       │   ├── permissions.ts
│       │   ├── priority.ts
│       │   ├── resolution.ts       # Resolution and deletion
│       │   ├── routes.ts
│       │   ├── permissions.test.ts
│       │   └── requests.integration.test.ts
│       ├── authenticated-routes.ts # Session loading and shared HTTP behavior
│       ├── permissions.ts          # Shared role guard
│       ├── services.ts             # Database and authentication factories
│       └── index.ts                # API entry point
├── packages/
│   ├── auth/                       # Better Auth configuration
│   ├── config/                     # Shared TypeScript configuration
│   ├── db/src/
│   │   ├── auth-constants.ts        # Dependency-free role and approval enums
│   │   ├── migrations/
│   │   └── schema/
│   ├── infra/                      # Alchemy deployment configuration
│   └── ui/src/                     # Shared primitives, hooks, and styles
└── scripts/dev-tunnel.mjs
```

The server uses **request** in code identifiers. `accounts/routes.ts` serves the current account and staff approvals; `requests/routes.ts` serves request listing and actions. Both use the shared authenticated router setup, while write queries recheck permissions and current state to reject stale updates.

Server tests cover authentication middleware, request permission guards, route behavior, and migration safety:

```bash
pnpm exec vp test run apps/server/src
```

## Available Scripts

- `pnpm run dev`: Start all applications in development mode
- `pnpm run build`: Build all applications
- `pnpm run dev:web`: Start only the web application
- `pnpm run dev:server`: Start only the server
- `pnpm run dev:tunnel`: Start the app with a temporary Cloudflare HTTPS URL
- `pnpm run check-types`: Check TypeScript types across all apps
- `pnpm run db:generate`: Generate SQL migrations from schema changes
- `pnpm run check`: Run Vite+ format/lint checks and workspace TypeScript checks
- `pnpm run lint`: Run Vite+ lint checks
- `pnpm run format`: Run Vite+ formatting
- `pnpm run staged`: Run Vite+ checks against staged files
- `pnpm run hooks:setup`: Install Vite+ native Git hooks with `vp config`
