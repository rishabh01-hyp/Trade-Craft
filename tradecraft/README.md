# TradeCraft

TradeCraft is a campus skill exchange backed by **MySQL 8.0** (InnoDB). Students can register, list teaching and learning skills, book demo sessions, and review completed sessions.

## Run locally

Use Node.js 24+ and a running MySQL 8.0 server (tested with 8.0.46). An existing MySQL installation works; Docker is not required. As a MySQL administrator, provision a fresh local schema and application account:

```sql
CREATE DATABASE tradecraft CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs;
CREATE USER 'tradecraft'@'127.0.0.1' IDENTIFIED BY 'replace_with_your_password';
GRANT ALL PRIVILEGES ON tradecraft.* TO 'tradecraft'@'127.0.0.1';
```

The account needs schema creation privileges for the first run to install tables, routines and triggers. If the local server enables binary logging and rejects trigger/function creation (error 1419), have your administrator run the initial migration or enable `log_bin_trust_function_creators` on the **local development server**. Do not use a root account for the running app.

Copy `.env.example` to `.env` in `tradecraft/` and set `TRADECRAFT_MYSQL_PASSWORD` to the password you chose. Set the other connection fields if your setup differs. Keep the schema collation shown above. Remote connections require trusted MySQL TLS; local development uses loopback.

```sh
npm ci
npm run dev
```

Open the Vite URL (normally `http://localhost:5173`). The same command starts the Node API on `127.0.0.1:4174`. If PowerShell blocks `npm.ps1`, use `npm.cmd`.

Try **2510990316 / TradeCraftDemo!26**, or create an account with a fictional email and a different ten-digit roll number. Browse another student's profile, request a future slot (India time), choose **Confirm (demo)**, then reschedule or complete the session. Submit a review and reload. The learner sees feedback given; the teacher sees it as received feedback and in their teaching rating. The browser stores only the campus preference. The MySQL database is seeded fresh; records in old browser storage or the retired `.tradecraft-db/` PGlite folder are not imported.

## Database and verification

| Path | What to demonstrate |
| --- | --- |
| [`db/001-schema.sql`](db/001-schema.sql) | InnoDB DDL, primary/foreign keys, checks, junction tables, virtual columns with unique slot indexes |
| [`db/002-workflows.sql`](db/002-workflows.sql) | Stored procedures, UDF, `IN`/`OUT`, `CASE`, `IF`, `LOOP`, `WHILE`, `SIGNAL`, handlers, row locks, triggers, cursors and analytical view |
| [`server/database.mjs`](server/database.mjs) | mysql2 pool, prepared SQL, migration lock, InnoDB transactions and joined reads |
| [`server/api.mjs`](server/api.mjs) | Registration, scrypt password hashes, session cookies and owner-scoped mutations |
| [`tests/db.test.mjs`](tests/db.test.mjs) | Eight live SQL/HTTP cases, competing requests, rollback, and persistence after reconnecting |

```sh
npm test                # Node unit tests and Jest UI tests; no server required
npm run test:db         # Live MySQL tests
npm run check           # All tests, lint, build, runtime audit
npm run db:maintenance  # Expire overdue pending requests and flag 30+ days of inactivity
npm run db:report -- path/to/TradeCraft_DBMS_Project_Report.docx
```

The live tests/report use a temporary `tradecraft_test_<random>` schema and drop it afterwards. Supply credentials on a **disposable test instance** that can create/drop these schemas and install objects. To use a separate test identity on the configured host/port, set `TRADECRAFT_MYSQL_TEST_USER` and `TRADECRAFT_MYSQL_TEST_PASSWORD`; tests otherwise use the app connection's credentials. CI starts a MySQL 8.0 service for these tests. First-run MySQL DDL auto-commits; seeds and the version marker commit in a separate transaction. Application mutations and batch calls use explicit InnoDB transactions. If demonstrating `CALL`s directly in a SQL client, wrap multi-statement routines with `START TRANSACTION`, then `COMMIT` on success or `ROLLBACK` on error.

## Limits

- Confirm and Complete simulate the teacher and session lifecycle; no invitation is sent. Slot checks enforce matching start times, not overlapping durations or real calendars.
- Seeded directory profiles are sample data; the category catalog, home suggestions and GitHub fallbacks remain bundled separately. Ratings and completed counts come from stored sessions/reviews.
- Static hosting alone cannot run the database workflow. Deploy the API with same-origin routing for `/api` and a MySQL server. Remove the shared demo account, enforce HTTPS with Secure cookies, and add abuse controls and backups before public deployment.
- The older [viva guide](FLOW_OF_CONTROL.md), [implementation decisions](DECISIONS.md) and [PE syllabus mapping](PROJECT_TOPICS.md) describe the original front-end version in places. Use this README and the DBMS report for current data flows.

- `db/003-syllabus-queries.sql`: demo queries (HAVING, joins, set operations, DCL, savepoints). Run manually after the app has created the schema.