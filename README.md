# api-fuelconversion

Backend API for **Fuel Conversion**: converts fleet fuel-card transaction files (Excel) into CSV, and manages companies and users.
The web app that uses it is in the [`fuelconversion`](https://github.com/mobileinnovationth/fuelconversion) repo.

**Stack:** Node.js 24 · Express 5 · MySQL 8 (`mysql2`) · JWT auth · ExcelJS

## Documentation

| Guide | What's in it |
|------|------|
| [apiguide.md](apiguide.md) | How to call the API: sign-in, every endpoint, errors, examples — also served at **`/api-guide`** |
| [deploymentguide.md](deploymentguide.md) | Deploying to the server, `.env`, first-run setup, troubleshooting |
| [create_new_db.md](create_new_db.md) | SQL for the database tables |
| `/api-docs` | Swagger UI — try requests in the browser |

## Getting started

```bash
git clone https://github.com/mobileinnovationth/api-fuelconversion.git
cd api-fuelconversion
npm install          # also turns on the version-bump git hook
cp .env.example .env # then fill in the values
npm run dev
```

Open:
- http://localhost:5001/api/v1/health — health check: version, commit, uptime and database status (`503` if the database is down)
- http://localhost:5001/api-guide — API guide
- http://localhost:5001/api-docs — Swagger UI
- http://localhost:5001/api/v1/logs — error log viewer

### `.env`

```
PORT=5001

DB_HOST=192.168.10.6
DB_PORT=3306
DB_DATABASE=fuelconversion
DB_USER=
DB_PASSWORD=
```

- Wrap the password in quotes if it contains `#`: `DB_PASSWORD="abc#123"`.
- On the server itself use `DB_HOST=127.0.0.1`.
- Nothing else is needed: the token signing key is created on first start in `.jwt-secret` (gitignored).

### Database

On start the API creates any missing tables, if the DB user is allowed to (otherwise create them once with [create_new_db.md](create_new_db.md)). Existing tables and data are never changed.

If the `users` table is empty, the web app opens a **setup page** that creates the first company and the `SUPER_ADMIN` account (`POST /api/v1/setup`).

## Scripts

| Command | What it does |
|------|------|
| `npm run dev` | start with nodemon (restarts on file changes) |
| `npm start` | start once |
| `npm run pm2-start` | start on the server with pm2 (name `api-fuelconversion`) |
| `npm run pm2-restart` / `pm2-stop` / `pm2-logs` | manage the pm2 process |

## How it works

- **Auth:** `POST /api/v1/auth/login` returns a JWT; every other route needs `Authorization: Bearer <token>`.
- **Roles:** the account named exactly `SUPER_ADMIN` manages users and companies; other users can use the converter and change their own password and username.
- **Converter:** `POST /api/v1/converter` takes a master file and a fleet file (`.xlsx`), matches fuel cards to vehicles, and returns a CSV.
- **Error log:** every failed request (status ≥ 500, or any `console.error`) is saved with its stack trace, SQL and request to `logs/error-YYYY-MM-DD.log` (kept 30 days), viewable at `/api/v1/logs`. Passwords and tokens are hidden.

## Project structure

```
src/
  server.js            start: prepare DB tables, connect, listen
  app.js               Express app: middleware, Swagger, /api-guide, routes
  config/              MySQL connection pool, table bootstrap
  routes/              URL → controller (index.js sets which routes need a token)
  controllers/         read the request, validate, send the response
  services/            database queries and business logic (converter, users, companies)
  middlewares/         token auth (auth.middleware.js), error handler
  utils/               JWT tokens, error logger, SUPER_ADMIN name
  docs/openapi.js      Swagger spec (edit when you add or change a route)
  views/logs.html      error log viewer page
apiguide.md            API guide (also shown at /api-guide)
scripts/               git hook setup
.githooks/pre-commit   bumps the patch version on every commit
```

## Contributing

- Each commit bumps the patch version in `package.json` (`1.0.3 → 1.0.4`) automatically, so every deploy shows a new version at `/api/v1`. Skip once with `SKIP_VERSION_BUMP=1 git commit ...`.
- When you add or change an endpoint, update [src/docs/openapi.js](src/docs/openapi.js) (Swagger) and [apiguide.md](apiguide.md).
- Deploy the API and the frontend together — see [deploymentguide.md](deploymentguide.md).
