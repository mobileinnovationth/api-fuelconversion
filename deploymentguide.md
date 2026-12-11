# Deployment Guide

## Server information

| Item | Value |
|------|------|
| Server | `gensv01` |
| SSH | `ssh -p 22 miadmin@192.168.10.7` |
| LAN IP (`hostname -I`) | `192.168.10.6` |
| API path | `/ITPv3AdditainalSystem/Fuel_API/api-fuelconversion` |
| Frontend path | `/ITPv3AdditainalSystem/Fuelconversion/fuelconversion` |
| MySQL | on the same server, `127.0.0.1:3306`, database `fuelconversion` |
| pm2 process | `api-fuelconversion` |

> ⚠️ **Always deploy the API and the frontend together.** The frontend signs in with a token from the API:
> - old API + new frontend → login fails with "เซิร์ฟเวอร์ไม่ได้ส่ง access token กลับมา"
> - new API + old frontend → every request except login returns 401

---

## 1. API `.env` (first deploy, or when values change)

`.env` is not in git. Create it in the API folder. It needs only these values:

```bash
cd /ITPv3AdditainalSystem/Fuel_API/api-fuelconversion
nano .env
```

```
PORT=5001

DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=fuelconversion
DB_USER=
DB_PASSWORD=
```

- If the password contains `#`, wrap it in quotes: `DB_PASSWORD="abc#123"` (otherwise everything after `#` is dropped).
- No `JWT_SECRET` is needed. The token signing key is created on first start in `.jwt-secret` (gitignored), so the API folder must be writable by the user that runs pm2. Delete `.jwt-secret` and restart to sign everyone out.

## 2. Deploy the API

```bash
ssh -p 22 miadmin@192.168.10.7

cd /ITPv3AdditainalSystem/Fuel_API/api-fuelconversion
git pull
npm install

pm2 delete api-fuelconversion
npm run pm2-start
pm2 logs api-fuelconversion --lines 30
```

Use `pm2 delete` + `pm2-start` (not only `pm2 restart`) so pm2 drops old environment values.

In the log you should see:

```
🗄️ Database fuelconversion ready (tables checked)
✅ MySQL Connected
Server running on port localhost:5001 🚀
```

`⚠️ Cannot create database fuelconversion (no permission) — assuming it exists` is normal when the DB user has no CREATE permission.

## 3. Deploy the frontend

```bash
cd /ITPv3AdditainalSystem/Fuelconversion/fuelconversion
git pull
npm install
npm run build
```

## 4. First-run setup (only when the `users` table is empty)

Right after deploying, open the website. With no users, it goes to the setup page (`/auth/setup`):

1. Enter the company name and a password (at least 8 characters).
2. This creates the company and the `SUPER_ADMIN` account and signs you in.
3. Create the other users from the user management page.

> ⚠️ Do this immediately. Until the first user exists, **anyone who can open the site** can set the `SUPER_ADMIN` password. After that, setup is closed for good.

## 5. Check after deploy

| Check | Expected |
|------|------|
| `https://api-fuelconversion.mobileinnovation.asia/api/v1/health` | `200`, `"status": "OK"`, `"database": { "status": "up" }`, and `"version"` / `"commit"` = what you just pulled. `503` + `"DEGRADED"` means the API can't reach MySQL |
| `.../api/v1/setup/status` | `needsSetup: false` (after setup) |
| Sign in on the website | works; users and companies pages open for `SUPER_ADMIN` |
| `.../api-docs` | Swagger UI |
| `.../api/v1/logs` | error log viewer (no password) |

---

## Version numbers

Both repos bump the patch version in `package.json` automatically on **every commit** (`1.0.1 → 1.0.2`), using the git hook in `.githooks/pre-commit`. So every deploy has a new version, and you can see which one is live:

- API: `GET /api/v1` → `"version"`
- Frontend: "เวอร์ชัน vX.Y.Z" in the page footer

Notes:
- The hook is turned on by `npm install` (the `prepare` script). Run `npm install` once after cloning.
- Merge commits keep their version.
- To skip the bump once: `SKIP_VERSION_BUMP=1 git commit ...`
- For a bigger change, edit the version in `package.json` by hand (e.g. `1.1.0`) and commit; the hook continues from there (`1.1.1`).

---

## New database (only when setting up a new MySQL)

The API creates missing tables on start, but only if its DB user has the CREATE permission. Recommended: create everything once as admin and give the app user only data permissions.

```bash
sudo mysql
```

```sql
CREATE DATABASE IF NOT EXISTS fuelconversion
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
-- then run the table definitions from create_new_db.md

CREATE USER IF NOT EXISTS '<db_user>'@'localhost' IDENTIFIED BY '<password>';
GRANT SELECT, INSERT, UPDATE, DELETE ON fuelconversion.* TO '<db_user>'@'localhost';
FLUSH PRIVILEGES;
```

To allow developer PCs on the LAN to connect (`DB_HOST=192.168.10.6`):

1. In `/etc/mysql/mysql.conf.d/mysqld.cnf` set `bind-address = 0.0.0.0`, then `sudo systemctl restart mysql`.
2. Create the same user for the LAN: `'<db_user>'@'192.168.10.%'` with the same GRANT.

## Troubleshooting

| Error | Cause / fix |
|------|------|
| `No database selected` | `DB_DATABASE` missing in `.env`, or pm2 kept old values → fix `.env`, then `pm2 delete` + `npm run pm2-start` |
| `ECONNREFUSED ...:3306` | MySQL not running, or listening on `127.0.0.1` only (see `bind-address` above) |
| `CREATE command denied ... for table` | a table is missing and the DB user cannot create it → create the tables as admin (`create_new_db.md`) |
| `Access denied for user` | wrong `DB_USER` / `DB_PASSWORD`, or the user is not allowed from that host |
| Login: "เซิร์ฟเวอร์ไม่ได้ส่ง access token กลับมา" | API is older than the frontend → deploy the API |
| Everything returns 401 | token expired (sign in again), or the frontend is older than the API |

Full error details: `pm2 logs api-fuelconversion` or `logs/error-YYYY-MM-DD.log` in the API folder.

---

## Other services on this server

```
/HeroAdditainalSystem/fleetviews
/ITPv3AdditainalSystem/Fuel_API/api-fuelconversion
/ITPv3AdditainalSystem/Fuelconversion/fuelconversion
```
