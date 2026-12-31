<div align="center">

<img src="client/public/cap.svg" width="64" alt="">

# Campus Crack

**Your campus. Your career. One place to prepare.**

[Explore the platform](#inside-campus-crack) · [Run locally](#run-locally) · [Deploy](docs/deployment.md) · [API guide](server/README.md)

</div>

![Campus Crack home with a searchable library and separate paths for placement prep and academics](docs/images/home1440.jpg)

## Why I built Campus Crack

When I was preparing for placements, I kept losing time looking for the right notes, a worked example, or advice for a particular company. With semester exams around the corner, even deciding where to start could feel like another assignment.

I built Campus Crack so the next student can spend that time practising. If you have ten minutes before class, look up a formula. If you have an interview next week, collect the problems and company notes you want to revisit. I hope this makes the path a little easier for you.

**Dhaval Prajapati** · Developer and creator of Campus Crack

## Inside Campus Crack

### Campus Hub

Start with a department, choose your semester and open a subject. Browse folders, filter materials and move through results one page at a time. Within a subject, expand **Resources** to find related links alongside the files.

The initial catalog starts with **Computer Engineering**. An administrator can add departments, semesters, subjects, nested folders and files directly from the site. Each new department uses the same navigation and search tools.

### Placement Crack

| Track | What you can use it for |
| :--- | :--- |
| **Aptitude** | Open a topic row to review formulas, cheat sheets, reference links and practice files. |
| **Coding & DSA** | Read named code examples, copy a solution to your editor and revisit the accompanying explanation. |
| **Technical Interview** | Organize revision notes and interview questions by topic. |
| **HR Interview** | Keep common questions and preparation guides together for mock interviews. |
| **Roadmap** | Follow study guides and use bookmarks to keep your next steps handy. |
| **Company Prep** | Open a company card for its files, useful links and tips from the administrator. |

The six tracks are included in the database setup. Administrators populate them over time. A fresh installation contains the structure, with no student accounts or private study files bundled in Git.

### Your study library

Search from the home page, browse freely and sign in when you want to save or download a resource. Your bookmarks follow your account. Recent browsing history stays in the browser.

| Sign in | Create an account |
| :---: | :---: |
| ![Sign-in form with a violet campus illustration on the left](docs/images/login1280.jpg) | ![Registration form with a mint campus illustration on the right](docs/images/register1280.jpg) |

### Publishing and access

| Access | Capabilities |
| :--- | :--- |
| Visitor | Search, browse, read public content, copy code and contact the creator. |
| Student | Save resources, manage bookmarks, download attachments and change a password. |
| Admin | Manage folders, upload and replace materials, edit tips and delete individual resources. |
| Protected owner | Manage roles, activate, deactivate or block accounts and read the private message inbox. |

There are two database roles, `STUDENT` and `ADMIN`. Registration creates a student. One protected admin has the owner flag. The server checks permissions on requests, and account changes revoke affected sessions.

**Contact** sends messages to the owner's inbox. An optional public email link opens the student's mail app. Automatic email forwarding is currently unavailable.

## How it works

```mermaid
flowchart LR
    Student[Student or admin] --> Web[React on Vercel]
    Web -->|/api/*| API[Express on Render]
    API -->|Prisma over TLS| DB[(Neon PostgreSQL)]
```

| Directory | Responsibility |
| :--- | :--- |
| [client](client/) | React 19, TypeScript, Vite, React Router, Bootstrap, Sass and Lucide icons |
| [server/src](server/src/) | Express 5 routes, Zod validation, permissions, uploads and downloads |
| [server/prisma](server/prisma/) | PostgreSQL schema, migrations, permissions and integrity constraints |
| [server/tests](server/tests/) | API authorization, database invariants and optional connected checks |

- **Accounts** use usernames and passwords with Argon2id hashing and secure HTTP-only session cookies. Registration does not collect or verify email addresses.
- **Uploads** accept PDF, Word, PowerPoint and UTF-8 text up to 25 MB per file at the API. Private file bytes live in PostgreSQL. Deleting a file also removes the corresponding bytes and bookmarks in one transaction.
- **Catalog** requests are paginated. The client currently loads the catalog pages for local search and filtering. Monitor memory, network usage and database storage as the library grows.

## Run locally

Use Node.js 22.17 or a later 22.x release, npm and a configured development PostgreSQL database. For an empty database, follow the [database setup](docs/deployment.md#database-setup) first.

```sh
git clone https://github.com/Dhaval-0511/CampusCrack.git
cd CampusCrack/server
npm ci
npm run build
```

Copy `server/.env.example` to `server/.env` and set `DATABASE_URL` to the restricted development connection. Keep the default origin and port. Leave `DIRECT_URL` empty during normal use. From the server directory run `npm start`.

Open a second terminal at the repository root.

```sh
cd client
npm ci
npm run dev
```

Visit [Campus Crack locally](http://127.0.0.1:5174). Vite forwards API calls to port 4000. Use the exact address shown here to match the server's origin check.

## Verification

| Directory | Command | Checks |
| :--- | :--- | :--- |
| `server` | `npm test` | API behavior, session boundaries and permissions |
| `server` | `npm run test:sql` | Initial schema and constraints in memory |
| `server` | `node tests/accounts.cjs` | Owner protection and session revocation in memory |
| `client` | `npm run build` | TypeScript and production bundle |
| `client` | `npm test` | Responsive guest flows with Edge and the API running |

## Going live

Follow the [Vercel, Render and Neon deployment guide](docs/deployment.md) for service settings, environment variables, smoke tests and troubleshooting. Keep credentials in the hosting provider's secret settings.

---

<div align="center">

**Built by [Dhaval Prajapati](https://github.com/Dhaval-0511) for students preparing for their next step.**

</div>
