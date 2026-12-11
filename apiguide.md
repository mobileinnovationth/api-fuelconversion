# Fuel Conversion API — Usage Guide

How to call the Fuel Conversion API: signing in, the endpoints, request and response formats, and errors.
Read this guide as a web page at **`/api-guide`**. Interactive docs (try requests in the browser): **`/api-docs`** (Swagger UI).

## Base URL

| Environment | Base URL |
|------|------|
| Production | `https://api-fuelconversion.mobileinnovation.asia/api/v1` |
| Local development | `http://localhost:5001/api/v1` |

All paths below are relative to the base URL. Request and response bodies are JSON, except the converter (file upload in, CSV out).

---

## Authentication

1. Sign in with `POST /auth/login` to get an `access_token`.
2. Send it on every other request:

```
Authorization: Bearer <access_token>
```

| | |
|------|------|
| Token lifetime | **12 hours**, or **30 days** when signing in with `"remember": true` |
| When it expires | requests return `401` with `code: "TOKEN_EXPIRED"` → sign in again |
| No refresh endpoint | sign in again to get a new token |
| Deleted or renamed accounts | old tokens stop working right away (`401`, `USER_NOT_FOUND`) |

### Who can call what

| Endpoints | Access |
|------|------|
| `/auth/login`, `/setup/*`, `/logs/*` | public, no token |
| `/auth/change-password`, `/auth/change-username`, `/converter` | any signed-in user |
| `/users/*`, `/companies/*` | **`SUPER_ADMIN` only** (others get `403`, `SUPERADMIN_ONLY`) |

There is one admin account, and it is identified by its username: exactly `SUPER_ADMIN`. It cannot be renamed or deleted, and no other user can take that name.

---

## Errors

Most errors look like this:

```json
{ "success": false, "message": "Invalid username or password", "code": "OPTIONAL_CODE" }
```

`/companies` errors only have `message`: `{ "message": "Company not found" }`.

| Status | Meaning |
|------|------|
| `400` | invalid input, or a rule was broken (see `message` / `code`) |
| `401` | missing, invalid or expired token, or wrong login |
| `403` | signed in, but not allowed (not `SUPER_ADMIN`) |
| `404` | not found |
| `409` | duplicate (username or company name already exists, setup already done) |
| `422` | nothing to change (company name unchanged) |
| `500` | server error — details in the error log (`/logs`) |

`401` codes: `AUTH_REQUIRED` (no token), `TOKEN_EXPIRED`, `TOKEN_INVALID`, `USER_NOT_FOUND` (account deleted or renamed).

---

## Auth

### `POST /auth/login` — sign in

Public.

```json
{ "username": "SUPER_ADMIN", "password": "********", "remember": false }
```

**200**

```json
{
  "success": true,
  "data": {
    "isMatch": true,
    "user": {
      "id": 1,
      "username": "SUPER_ADMIN",
      "company_code": "CMP-20261211-M01",
      "company_name": "Mobile Innovation"
    },
    "access_token": "eyJhbGciOi...",
    "expires_in": "12h"
  }
}
```

Errors: `400` username or password missing · `401` wrong username or password (the same answer for both, so usernames can't be probed).

### `POST /auth/change-password` — change your own password

Signed in. `{ "currentPassword": "...", "newPassword": "..." }`

- `newPassword`: at least 6 characters, different from the current one.
- **200** `{ "success": true, "message": "Password updated successfully" }`
- Errors: `400` missing fields / too short / same password / `CURRENT_PASSWORD_INVALID`.

### `POST /auth/change-username` — rename yourself

Signed in. `{ "username": "new_name", "currentPassword": "..." }`

- `username`: 3–30 characters, letters, numbers and `_` only.
- **200** returns a **new token** — replace the stored one, because the old token has the old username:

```json
{
  "success": true,
  "message": "Username changed successfully",
  "data": { "user": { "id": 5, "username": "new_name", "company_code": "...", "company_name": "..." }, "access_token": "eyJ..." }
}
```

- Errors: `400` invalid name / `CURRENT_PASSWORD_INVALID` / `USERNAME_SAME` / `SUPERADMIN_RENAME_DENIED` / `SUPERADMIN_NAME_RESERVED` · `409` `USERNAME_EXISTS`.

---

## First-run setup

Public, but only works while there are **no users**. After the first user exists, `POST /setup` returns `409` (`SETUP_ALREADY_DONE`).

### `GET /setup/status`

**200** `{ "success": true, "data": { "needsSetup": true } }`

### `POST /setup` — create the first company and `SUPER_ADMIN`

```json
{ "company_name": "Mobile Innovation", "password": "at-least-8-chars" }
```

**201** — same shape as login, so the caller is signed in right away:

```json
{ "success": true, "message": "Setup complete", "data": { "isMatch": true, "user": { "...": "..." }, "access_token": "eyJ...", "expires_in": "12h" } }
```

Errors: `400` company name missing or password shorter than 8 · `409` `SETUP_ALREADY_DONE`.

---

## Converter

### `POST /converter` — convert fuel transactions to CSV

Signed in. `multipart/form-data`:

| Field | Required | Description |
|------|------|------|
| `master` | yes | Master file (`.xlsx`). Row 1 = headers, must include `CardNumber`, `VehicleNumber`, `VehicleCode` |
| `fleet` | yes | Fleet fuel file (`.xlsx`) — date in column F, time G, card number I, amount AA |
| `vehicleField` | no | `vehicleNumber` (default) or `vehicleCode` — which master value goes into the CSV |

**200** — a CSV file download (`text/csv`), no header row. One line per fuel transaction whose card number is found in the master file:

```
"2026-03-24 09:25:49","N11111","1","11","000003031"
```

Columns: date-time, vehicle (number or code), `1`, `11`, amount. Transactions whose card is not in the master file are skipped.

Example files: `public/docs/Master_file_example.xlsx` and `Fuel_Info_example.xlsx` in the frontend repo.

> Known issue: sending the request without both files returns `500` instead of `400`.

---

## Users (`SUPER_ADMIN` only)

User objects never include the password hash:

```json
{ "id": 5, "username": "somchai", "company_code": "CMP-20261211-M01", "created_at": "...", "updated_at": "..." }
```

| Method & path | Body | Success |
|------|------|------|
| `GET /users` | — | `200` `{ success, data: { count, users: [...] } }` |
| `GET /users/:id` | — | `200` `{ success, data: user }` · `404` |
| `POST /users` | `{ username, password, company_code }` | `201` `{ success, message, data: { userId } }` |
| `PUT /users/:id/password` | `{ new_password, admin_password }` | `200` `{ success, message }` |
| `PUT /users/:id/username` | `{ username }` | `200` `{ success, message, data: { id, username } }` |
| `DELETE /users/:id` | — | `200` `{ success, message }` |

Rules and errors:

- **Create:** `username` 3–30 characters (letters, numbers, `_`); `password` at least 6; `company_code` must exist. `409` if the username is taken.
- **Reset password:** `admin_password` is the `SUPER_ADMIN` account's own password, to confirm the action (`400` `ADMIN_PASSWORD_INVALID` if wrong). `new_password` at least 6.
- **Rename:** same username rules. `400` `USERNAME_SAME` / `SUPERADMIN_RENAME_DENIED` / `SUPERADMIN_NAME_RESERVED` · `409` `USERNAME_EXISTS`. The renamed user's current token stops working; they sign in again with the new name.
- **Delete:** you can't delete yourself (`400`) or `SUPER_ADMIN` (`403`). The user's token stops working right away.

---

## Companies (`SUPER_ADMIN` only)

Company objects:

```json
{ "id": 1, "company_code": "CMP-20261211-M01", "name": "Mobile Innovation", "created_at": "...", "updated_at": "..." }
```

`company_code` is generated by the server (`CMP-<date>-<first letter><id>`) — it can't be set or changed.

| Method & path | Body | Success |
|------|------|------|
| `GET /companies` | — | `200` array of companies |
| `GET /companies/:id` | — | `200` company · `404` |
| `GET /companies/code/:companyCode` | — | `200` company · `404` |
| `POST /companies` | `{ name }` | `201` `{ id, companyCode, name, created_at, updated_at }` |
| `PUT /companies/:id` | `{ name }` | `200` `{ id, name, updated_at }` |
| `DELETE /companies/:id` | — | `204` (no body) |

Rules and errors:

- `name` is required, at most 255 characters, unique (`409` "Company name already exists").
- Renaming to the same name → `422`.
- **Deleting a company also deletes all its users.** The company that holds `SUPER_ADMIN` can't be deleted (`400`).
- Note: these responses are not wrapped in `{ success, data }`, and `POST` returns `companyCode` (camelCase) while other responses use `company_code`.

---

## Other endpoints

| Path | Description |
|------|------|
| `GET /health` (also `GET /` at the base URL) | health check, public — see below |
| `GET /logs` | error log viewer page (public). Shows the full error, stack trace, SQL and request for each failed request; passwords and tokens are hidden |
| `GET /logs/data?date=YYYY-MM-DD&q=text&limit=200` | the same log entries as JSON |
| `/api-docs` (outside the base URL) | Swagger UI · `/api-docs.json` for the OpenAPI spec (import into Postman) |
| `/api-guide` (outside the base URL) | this guide as a web page · `/api-guide/raw` for the Markdown |

### `GET /health` — health check

Public. Also checks the database (`SELECT 1`, 3-second timeout). Use it for uptime monitoring.

**200** when everything works:

```json
{
  "success": true,
  "message": "Fuel Conversion API v1",
  "status": "OK",
  "version": "1.0.4",
  "commit": "a69cee8",
  "startedAt": "2026-12-11T10:24:26.696Z",
  "uptimeSeconds": 3600,
  "database": { "status": "up", "latencyMs": 2 },
  "timestamp": "2026-12-11T11:24:26.696Z"
}
```

**503** when the database can't be reached: `"success": false`, `"status": "DEGRADED"`, `"database": { "status": "down", "latencyMs": 3000, "error": "ECONNREFUSED" }`. Only the error code is shown, never host names or credentials.

- `version` / `commit`: which code is deployed.
- `startedAt` / `uptimeSeconds`: when the API last restarted.

---

## Quick start (curl)

```bash
BASE=http://localhost:5001/api/v1

# 1. Sign in and keep the token
TOKEN=$(curl -s -X POST $BASE/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"SUPER_ADMIN","password":"YOUR_PASSWORD"}' \
  | node -pe 'JSON.parse(require("fs").readFileSync(0)).data.access_token')

# 2. Call protected endpoints
curl -s $BASE/users -H "Authorization: Bearer $TOKEN"

# 3. Convert files
curl -s -X POST $BASE/converter \
  -H "Authorization: Bearer $TOKEN" \
  -F master=@Master_file_example.xlsx \
  -F fleet=@Fuel_Info_example.xlsx \
  -F vehicleField=vehicleNumber \
  -o output.csv
```

## Quick start (JavaScript)

```js
const BASE = "https://api-fuelconversion.mobileinnovation.asia/api/v1";

const login = await fetch(`${BASE}/auth/login`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ username, password, remember: false }),
}).then((r) => r.json());

const token = login.data.access_token;

const users = await fetch(`${BASE}/users`, {
  headers: { Authorization: `Bearer ${token}` },
}).then((r) => r.json());
```
