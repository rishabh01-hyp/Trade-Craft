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

Use **Create an account** to register with an email and a unique ten-digit roll number. Your profile, skills, and password hash are saved in MySQL. Registration signs you in immediately. The browser keeps an HTTP-only session cookie for up to seven days (or until you log out), and you can sign in again with the same credentials afterward. Records in old browser storage or the retired `.tradecraft-db/` PGlite folder are not imported.

For the two local classroom profiles (roll numbers `2510990316` and `2510990029`), set `TRADECRAFT_RISHABH_PASSWORD` and `TRADECRAFT_NISHANT_PASSWORD` in your ignored `.env` or shell environment, then run `npm run db:classroom-accounts`. This creates or updates the accounts without changing their profiles, and passwords are not built into the app. Do not provision shared classroom credentials on a public deployment.

Browse another student's profile, request a future slot (India time), choose **Confirm (demo)**, then reschedule or complete the session. Submit a review and reload. The learner sees feedback given; the teacher sees it as received feedback and in their teaching rating.

## Database and verification

| Path | What to demonstrate |
| --- | --- |
| [`db/001-schema.sql`](db/001-schema.sql) | InnoDB DDL, primary/foreign keys, checks, junction tables, virtual columns with unique slot indexes |
| [`db/002-workflows.sql`](db/002-workflows.sql) | Stored procedures, UDF, `IN`/`OUT`, `CASE`, `IF`, `LOOP`, `WHILE`, `SIGNAL`, handlers, row locks, triggers, cursors and analytical view |
| [`server/database.mjs`](server/database.mjs) | mysql2 pool, prepared SQL, migration lock, InnoDB transactions and joined reads |
| [`server/api.mjs`](server/api.mjs) | Registration, scrypt password hashes, session cookies and owner-scoped mutations |
| [`db/004-demo-ratings.sql`](db/004-demo-ratings.sql) | Demo rating table, installed on API startup for both new and existing databases |
| [`tests/db.test.mjs`](tests/db.test.mjs) | Live SQL/HTTP cases, competing requests, rollback, and persistence after reconnecting |

```sh
npm test                # Node unit tests and Jest UI tests; no server required
npm run test:db         # Live MySQL tests
npm run check           # All tests, lint, build, runtime audit
npm run db:maintenance  # Expire overdue pending requests and flag 30+ days of inactivity
npm run db:report -- path/to/TradeCraft_DBMS_Project_Report.docx
```

The live tests/report use a temporary `tradecraft_test_<random>` schema and drop it afterwards. Supply credentials on a **disposable test instance** that can create/drop these schemas and install objects. To use a separate test identity on the configured host/port, set `TRADECRAFT_MYSQL_TEST_USER` and `TRADECRAFT_MYSQL_TEST_PASSWORD`; tests otherwise use the app connection's credentials. CI starts a MySQL 8.0 service for these tests. First-run MySQL DDL auto-commits; seeds and the version marker commit in a separate transaction. Application mutations and batch calls use explicit InnoDB transactions. If demonstrating `CALL`s directly in a SQL client, wrap multi-statement routines with `START TRANSACTION`, then `COMMIT` on success or `ROLLBACK` on error.

## Where to add or edit data

**Through the app or code:** Use **Register**, **My Skills**, and **Reviews & Ratings** for live data. The corresponding API handlers are in [`server/api.mjs`](server/api.mjs); they call `register_student`, `save_skill`, and `submit_review` from [`db/002-workflows.sql`](db/002-workflows.sql) with bound parameters inside transactions. To change sample data for a **fresh** database, edit the `students` array in [`src/data/mockData.js`](src/data/mockData.js). [`server/database.mjs`](server/database.mjs) loads those profiles and scores on first migration; editing the file does not overwrite an initialized database.

**Through MySQL Workbench or the MySQL CLI:** Run the following against your configured database (replace `tradecraft` if needed), after starting the API at least once:

```sql
USE tradecraft;
SELECT id, name FROM students ORDER BY name;
SELECT * FROM demo_ratings ORDER BY student_id;

-- Update the sample scores for an existing seeded student.
UPDATE demo_ratings
SET teaching_rating = 4.6, learning_rating = 4.8
WHERE student_id = 'rishabh';

-- Add a directory profile and a teaching skill. This does not create a login.
START TRANSACTION;
INSERT INTO students (id, name, campus, department)
VALUES ('sample-student', 'Sample Student', 'Punjab', 'Computer Science');
INSERT INTO teaching_modes (student_id, mode) VALUES ('sample-student', 'Google Meet');
CALL save_skill('sample-student', 'React', 'teaches', TRUE);
COMMIT;
```

Use the Register form if the student needs a login. For real teaching feedback, use `CALL submit_review('learner-id', 'completed-booking-id', 5, 'Great session!');` in a transaction, replacing both IDs with values from `bookings`. The rating must be 1–5, and the booking must belong to that learner, be completed, and not already have a review.

## Deploy the full app

Set the service root to `tradecraft/`. Use a Node.js 24+ web service, not a static-only deployment:

- **Build:** `npm ci && npm run build`
- **Start:** `npm start` (listens on `PORT`, or 4174 if unset)
- **Environment:** configure `TRADECRAFT_MYSQL_*` using the host's secret settings and provision MySQL 8.0. Do not set database credentials in `VITE_*` variables.

The Node process serves `dist/` and handles `/api/*` on the same origin. Use an HTTPS endpoint and configure any reverse proxy to preserve the public `Host` header; production login cookies use `Secure`. For a deployment smoke test, open `/students` directly and check that `/api/session` returns JSON `null` before login. JSON `null` is a successful anonymous response; HTML from that URL usually means a static SPA rewrite swallowed the API request. The existing Netlify and Vercel configs only build the static frontend; they do not run this Node service or MySQL.

## Limits

- Confirm and Complete simulate the teacher and session lifecycle; no invitation is sent. Slot checks enforce matching start times, not overlapping durations or real calendars.
- Seeded profiles show labeled demo scores until there is real feedback for that role. Real teaching reviews take precedence over demo teaching scores; there is no learner-review workflow, so learning scores are demo-only. New registrations start unrated. Demo scores do not create sessions or reviews.
- For now, use a private/demo deployment. Do not deploy shared classroom accounts; before public deployment, enforce HTTPS and add abuse controls and backups.
- The older [viva guide](FLOW_OF_CONTROL.md), [implementation decisions](DECISIONS.md) and [PE syllabus mapping](PROJECT_TOPICS.md) describe the original front-end version in places. Use this README and the DBMS report for current data flows.

- `db/003-syllabus-queries.sql`: demo queries (HAVING, joins, set operations, DCL, savepoints). Run manually after the app has created the schema.