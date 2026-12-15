<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&height=200&section=header&text=TradeCraft&fontSize=62&fontAlignY=38&desc=Trade%20what%20you%20know.%20Learn%20what%20you%20don%27t.&descAlignY=62&animation=fadeIn" alt="TradeCraft banner" />
</p>

<p align="center">
  A campus peer-to-peer skill exchange. No fees, no tutors, just students teaching students.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite" />
  <img src="https://img.shields.io/badge/React_Router-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white" alt="React Router" />
  <img src="https://img.shields.io/badge/Context_API-state-blueviolet?style=for-the-badge" alt="Context API" />
  <img src="https://img.shields.io/badge/ESLint-4B32C3?style=for-the-badge&logo=eslint&logoColor=white" alt="ESLint" />
</p>

---

## 💡 The idea

You play guitar and want to learn Python. Someone down the hall codes in Python and wants to play guitar. Today that match happens by luck, if it happens at all.

**TradeCraft makes it happen on purpose.** Find the right student on your campus, book a session, swap skills and leave a review.

> A team project for **Front End Engineering-II (React)** and **Database Management Systems (raw SQL / MySQL)**. This repo holds the React front end.

## 🧭 How it feels to use

```mermaid
flowchart LR
    A[Browse skills] --> B[Open a profile]
    B --> C[Request a session]
    C --> D[Teacher confirms]
    D --> E[Session upcoming]
    E --> F[Reschedule or complete]
    F --> G[Leave a review]
```

## ✨ Features

| | What you get |
|---|---|
| 🔎 **Discover** | Categories, skill search and teacher profiles with ratings |
| 👥 **Student directory** | Debounced search, campus and department filters, sorting, pagination |
| 📅 **Bookings** | Request, confirm (demo), reschedule, complete or cancel, with past-date and duplicate-slot checks |
| ⭐ **Reviews** | One review per completed session |
| 🧰 **My Skills** | Add and remove what you teach and want to learn |
| 🔐 **Accounts** | Demo register and login, protected pages that return you to where you were headed |
| 🌐 **Community** | Live repositories from the GitHub API, with offline fallback data |
| 🧼 **Polish** | Loading, error and retry states, toasts, keyboard-friendly dialogs, responsive layout |

## 🚀 Try it in 60 seconds

Requires **Node.js 24+** and **MySQL 8.0**. Follow the [database setup and deployment guide](tradecraft/README.md) before running the commands below.

```sh
git clone https://github.com/rishabh01-hyp/Trade-Craft.git
cd Trade-Craft/tradecraft
npm ci
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`). Use the seeded demo sign-in documented in the app README, or register a demo profile with an unused ten-digit roll number.

**Quick tour:** log in → open **Students** → pick a teacher → **Request session** → go to **Bookings** → confirm it → complete it → write a **Review**.

<details>
<summary><b>🛠 All scripts</b></summary>

<br>

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build in `dist/` |
| `npm start` | Serve the production frontend and API together |
| `npm run preview` | Preview the production frontend locally (run `npm run server` separately for API calls) |
| `npm run lint` | Run ESLint |
| `npm test` | Run Node workflow/deployment tests and Jest UI tests |
| `npm run test:db` | Run live MySQL and HTTP integration tests |

</details>

## 🧱 Under the hood

```mermaid
flowchart TD
    M[main.jsx] --> A[App]
    A --> R[BrowserRouter]
    R --> T[ToastProvider]
    T --> W[WorkspaceProvider]
    W --> L[AppLayout]
    L --> P[Active page]
```

- **Global state** (Context): bookings and skills per user in `WorkspaceProvider`, notifications in `ToastProvider`.
- **Local state:** form fields, modals and tabs stay inside the page that owns them.
- **Custom hooks:** `useFetchData` (loading, error, retry), `useLocalStorage`, `useDebouncedValue`.
- **Reusable forms:** controlled inputs in `components/ui`, validated on blur, while typing and on submit.
- **Rules live in services:** booking validation and slot conflicts sit in `services/bookings.js`, away from the UI.

<details>
<summary><b>📁 Project structure</b></summary>

```
tradecraft/
├── src/
│   ├── Pages/        Route-level screens (Home, Students, Bookings, ...)
│   ├── components/   Modal, Pagination, Toasts, ui/ form fields
│   ├── layouts/      AppLayout: sidebar, top bar, page area
│   ├── hooks/        useFetchData, useLocalStorage, useDebouncedValue
│   ├── services/     api.js, bookings.js, storage.js
│   ├── data/         Mock data and demo credentials
│   └── styles/       global.css, ReviewsPage.css
└── tests/            Workflow tests
```

</details>

<details>
<summary><b>🗺 Routes</b></summary>

<br>

| Path | Page | Access |
|---|---|---|
| `/` | Home | Public |
| `/search` | Search | Public |
| `/students` | Student directory | Public |
| `/categories`, `/categories/:categoryId` | Categories | Public |
| `/skill/:skillName` | Skill page | Public |
| `/student/:studentId` | Student profile | Public |
| `/community` | GitHub community feed | Public |
| `/login`, `/register` | Authentication | Public |
| `/book/:studentId` | Request a session | 🔒 Login |
| `/bookings` | Manage bookings | 🔒 Login |
| `/my-skills` | Manage skills | 🔒 Login |
| `/reviews` | Reviews | 🔒 Login |
| `*` | 404 page | Public |

</details>

## 🛣 Roadmap

- [x] Multi-page SPA with dynamic and protected routes
- [x] Context-based workspace for bookings and skills
- [x] Validated, reusable form components
- [x] Async loading, error and retry handling
- [x] Node.js HTTP backend with MySQL (raw SQL, no ORM)
- [ ] **Skill Credits**: earn credits by teaching, spend them to learn
- [ ] Google Meet link on every online session

## ⚠️ Demo boundaries

TradeCraft stores accounts, skills, bookings, and reviews in MySQL; the browser stores the campus preference locally.

- Teacher confirmation and completion are simulated. Nothing is sent to another person.
- The directory starts with sample students and includes new registered profiles. Booking and review data drive real counts and ratings.
- Slot checks compare start times only, not session length.
- Use `npm start` on a Node web service with MySQL to serve the SPA and `/api/*` together. Static hosting alone does not run the API.

## 📚 Go deeper

- [`FLOW_OF_CONTROL.md`](tradecraft/FLOW_OF_CONTROL.md): startup, every route, state ownership
- [`DECISIONS.md`](tradecraft/DECISIONS.md): design decisions and trade-offs
- [`PROJECT_TOPICS.md`](tradecraft/PROJECT_TOPICS.md): syllabus topics mapped to files

<!--
Add screenshots here once you have them, for example:
## 📸 Screenshots
![Home](docs/home.png)
-->

<p align="center">
  Made with ☕ and React by the TradeCraft team.
</p>
