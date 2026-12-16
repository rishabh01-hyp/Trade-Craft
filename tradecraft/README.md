# TradeCraft — hosted Supabase edition

This branch (`vercel-demo`) is for a Vercel Hobby deployment with a Supabase Free project. `main` retains the full MySQL + Node application. The hosted edition has email/password signup and login, a public student directory, persistent teaching and learning skills, and public profile reviews. Bookings and admin access are not part of this edition. The GitHub pages still use the public GitHub API.

## 1. Set up Supabase

1. Create a **Free** Supabase project. PostgreSQL is the correct database for this branch. Use a new project so no existing Auth triggers or tables conflict.
2. In **SQL Editor → New query**, paste the entire [`supabase/migrations/001_tradecraft.sql`](supabase/migrations/001_tradecraft.sql) file and click **Run**, once on the new project. Do not run the MySQL files in `db/`. This creates `profiles`, `skills`, `student_skills`, access policies, an Auth trigger for signup, and a function for skill changes.
3. Make sure **Email** sign-in and **new user signups** are enabled. Keep **Confirm email** enabled when email delivery is configured. Supabase's built-in mailer only sends to project team addresses; for a class demo without SMTP, use an address on the project team. Other recipients need custom SMTP. If you turn confirmation off for a controlled demo, new email addresses are not verified; don't treat them as proof of identity.
4. Copy the **Project URL** and **Publishable key** from **Connect** or **Project Settings → API Keys**. A publishable key starts with `sb_publishable_`. Never use a secret/service-role key or database password in frontend variables.
5. In **SQL Editor → New query**, run [`supabase/migrations/002_reviews.sql`](supabase/migrations/002_reviews.sql), then [`supabase/migrations/003_demo_students.sql`](supabase/migrations/003_demo_students.sql). Run each unapplied migration once, in order. Migration `003` inserts the four directory-only rows without creating Supabase Auth accounts.

## 2. Deploy on Vercel

1. Import **Trade-Craft** and set the **Production Branch** to **`vercel-demo`** in the project's Git/environments settings. Do not deploy `main` for this setup.
2. Set **Framework Preset** to **Vite**, **Root Directory** to `tradecraft`, **Build Command** to `npm run build`, and **Output Directory** to `dist`. Use Node.js 24 if the dashboard asks for a version.
3. Set these environment variables for the environment you deploy:

   | Key | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | Supabase Project URL |
   | `VITE_SUPABASE_PUBLISHABLE_KEY` | Supabase Publishable key |

   No MySQL variables, `PORT`, start command, GitHub token, or Vercel Functions are needed. A change to Vite environment variables requires a new build/deploy.
4. Deploy `vercel-demo`. In Supabase **Authentication → URL Configuration**, set **Site URL** to the final Vercel origin and add that same origin to **Redirect URLs**, for example `https://your-tradecraft.vercel.app`. Add your local or preview origin separately only when you intend to use it.
5. Test from the live URL: register a fresh account with a new roll number, verify the email if required, sign in with **email** and password, add one teaching skill and one learning skill, then log out and back in. Both should still show under **My Skills**. In Supabase **Table Editor**, verify the two `student_skills` rows for the same `student_id`, one with `kind = teaches` and the other with `kind = learning`. The public directory also shows four labeled demo profiles: Rishabh, Nishant, Aditya, and Shirshak. These are read-only example rows in `demo_students`, not Supabase Auth accounts.

## Local setup and checks

Copy `.env.example` to `.env.local` and fill in the two public Supabase settings. Then run `npm ci` and `npm run dev`. The existing `tradecraft/.env` for the MySQL branch can stay private and unchanged; this branch ignores MySQL settings.

`npm run check` runs ESLint, Node and Jest tests, the Vite build, and the runtime dependency audit. The PostgreSQL tests exercise the migration and database permissions in an embedded database with a simulated Supabase Auth schema. They do not replace the live signup/email test after deployment.

## What is stored where?

- **Supabase Auth** stores account credentials and manages sessions. The app never writes passwords to `profiles`.
- **`profiles`** stores the student's name, campus, department, bio and unique roll number. Confirmed profile details can be listed publicly; email and roll number cannot be queried by the public app.
- **`skills`** is a shared catalogue. **`student_skills`** has one row per student, skill, and type (`teaches` or `learning`). The composite primary key prevents duplicate links. The skill-change function takes the student ID from the authenticated session, not from the browser request.
- **`demo_students`** stores the four mock directory profiles. They have no login, email, password, or roll number.
- **`reviews`** stores public 1–5 star ratings and feedback. Signed-in students can leave one review per other listed student, directly from their profile. **Reviews & Ratings** shows reviews given and received. The hosted edition does not verify a completed booking. Demo profiles show sample reviews and cannot receive submissions.
- **Admin (design only):** the same sign-in form could be used for both roles, but role assignment and permissions must be enforced server-side or with database policies. Signup must not allow users to select admin privileges. No admin feature is implemented.
