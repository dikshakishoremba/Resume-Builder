# Threadline — Career Graph Resume Builder

> Tell your career story in plain language. Threadline turns it into a connected graph of roles, XYZ accomplishments, and skills—then matches it against any job description to surface real gaps and write a traceable, 1-page ATS-friendly resume built around one clear narrative arc.

---

## Why Threadline?

Most resume tools start from a finished document and stuff keywords into it. **Threadline** starts from *everything you have done*, structured as a graph:

```text
Role  ──►  Accomplishment (XYZ)  ──►  Shared Skill  ◄──  Job Requirement
```

When you paste a job description, Threadline maps its requirements onto the **same 34 canonical skills** as your Career Graph. Matching becomes a direct path lookup from each job requirement back to the exact accomplishment and role that prove it:

- **Cross-role story threads** emerge naturally when the same skill connects multiple roles.
- **Skill gaps are surfaced honestly** instead of fabricated—feeding straight into a short Gap Interview.
- **Every resume bullet is traceable** to a real accomplishment node, with automated checks preventing invented numbers.
- **Always ATS-readable** with single-column structure, standard section headings, and a plain-text parse preview.

---

## Key Features

### 1. Career Graph (Interactive Layered SVG)
- Visualize your career left-to-right across **Roles → XYZ Accomplishments → Shared Skills → Job Requirements**.
- Click any node to highlight every connected path across your history and inspect details.
- Toggle the **Job Handshake overlay** to see proven requirements (green) vs. unproven gaps (red).
- Add **Roles** and **XYZ Accomplishments** manually, edit any accomplishment's *What / How / Outcome*, or delete entries.
- **Overall Career Story** editor lets you write or update your overarching narrative—or click **Draft from Graph** to synthesize a 2–3 sentence summary from your current nodes.
- **New Career Story** lets you paste a full resume or plain-language summary to rebuild your graph, and **Start from Scratch** clears the workspace to begin from a clean slate (either writing a new story or adding roles manually).

### 2. Quick Win & Gap Interview
- Capture any win—big or small—in plain language anytime without worrying about bullet formatting.
- Threadline extracts **XYZ form** (*What you did*, *How you did it*, *What changed*), assigns an honest ownership verb (`led`, `owned`, `contributed`, `supported`), links canonical skills with proof weights (`2x` direct / `1x` supporting), and **adds** it directly to your existing graph.
- When a metric or outcome is missing, it asks **one short follow-up question** instead of guessing a number.
- Clicking **Run Gap Interview** on any missing job requirement opens Quick Win focused on uncovering honest evidence for that specific skill.

### 3. Target Job Extraction & Matching
- Paste any job description to build a **Job Graph** mapped onto the same 34-skill taxonomy.
- Keeps **Required** skills, **Preferred** skills, core responsibilities (preserving the job's own phrasing), and company **mission / industry / values** (for cover letters). Ignores benefits and compensation boilerplate.
- Displays exact coverage counts (*Required Skills Proven*, *Preferred Skills Proven*, *Unproven Gaps*) and every matching accomplishment ranked by weighted coverage.

### 4. Resume Studio & Acceptance Gate
- **Narrative Arc selection:** Threadline proposes 3 distinct career-progression arcs drawn from your cross-role skill threads (or write your own 1-sentence arc).
- **Grounded 1-page ATS resume + optional cover letter** written strictly from graph-selected evidence.
- **Click `[Trace]` on any bullet** to jump directly back to its source accomplishment node in the Career Graph.
- **Automated 5-point acceptance checks** before export:
  1. **Parses cleanly** — single-column plain-text extraction keeps sections, roles, dates, and bullets in order.
  2. **Covers what's provable** — every required skill with graph proof appears using the job's terminology.
  3. **Traceable & honest** — every bullet links to a real accomplishment ID with no invented numbers.
  4. **One narrative arc** — summary states the arc and every role advances it.
  5. **One page** — checked against word count (`<= 560` words) and line count (`<= 54` lines).
- Export options: **Print / Save 1-Page PDF**, **Copy ATS Text**, **Download `.txt`**, and an **ATS Plain-Text Parse** preview tab.

### 5. Try Immediately or Sync to the Cloud
- **Interactive Sample Mode:** Opens pre-loaded with a realistic sample profile (*Alex Rivera*) and target job (*Staff TPM at Northstar Cloud*) so you can explore the full workflow right away—with a **Reset Demo** button to restore it anytime.
- **Cloud Persistence:** Sign in with **Google** to save your Career Graph, overall story, target jobs, and generated resumes to **Cloud Firestore**, scoped strictly to your account via `firestore.rules`.

---

## How to Use Threadline (Step-by-Step)

1. **Explore or start your own graph**
   - Browse the pre-loaded sample graph on **Career Graph**, or sign in with Google to save your own workspace.
   - Click **New Career Story** to write/paste your background in plain words, or **Start from Scratch** to clear the graph and build node by node.
2. **Refine your Overall Story & XYZ nodes**
   - Use **Edit Header** for your name, headline, location, and email.
   - Use **Edit Overall Story** (or **Draft from Graph**) to set your overarching career narrative.
   - Click any Role or Accomplishment node in the graph to edit its *What (X)*, *How (Z)*, and *Outcome (Y)* fields.
3. **Add a Target Job**
   - Open **Target Job**, click **Paste New Job Description**, and paste a posting.
   - Review the **Required / Preferred** coverage counts and exact evidence paths pulled from your graph.
4. **Close honest gaps**
   - On any unproven requirement marked **Gap**, click **Run Gap Interview** and describe relevant experience in plain words.
   - Your new XYZ accomplishment is added to the graph and immediately updates your job match counts.
5. **Choose an arc & generate your resume**
   - Open **Resume Studio** and click **Propose Arcs from Graph**.
   - Select an arc (or type your own), optionally toggle the grounded **Cover Letter**, and click **Generate Tailored Resume**.
   - Verify the 5 acceptance checks, click **`[Trace]`** on any bullet to audit its source, check **ATS Plain-Text Parse**, and export as PDF or `.txt`.
6. **Keep compounding wins**
   - Whenever you ship something or solve a tough problem, open **Quick Win** and log it in two sentences. Your graph gets stronger for every future application.

---

## Core Concepts & Data Model

### Canonical 34-Skill Taxonomy
Both the Career Graph and Job Graph map exclusively onto 34 fixed canonical skills (`src/shared/skills.ts`) across 6 categories:
- **Leadership & Alignment** (6)
- **Product & Program** (6)
- **Engineering & Systems** (7)
- **Data & Analytics** (5)
- **Operations & Delivery** (5)
- **Customer & Domain** (5)

Using shared canonical IDs ensures different phrasing (e.g., *"aligned execs on roadmap"* vs. *"stakeholder management"*) connects to the same skill node.

### Graph Traversal & Scoring
In `src/shared/graphEngine.ts`, matching walks:
- **Required skill match:** weight `3` × accomplishment proof weight (`2` direct, `1` supporting)
- **Preferred skill match:** weight `1` × accomplishment proof weight (`2` direct, `1` supporting)
- **Story threads:** skills appearing across 2+ roles or 2+ accomplishments, ranked by role span and total weight.

### Honesty Rules
- Never invent metrics, percentages, team sizes, dates, or employers.
- Preserve ownership verbs honestly from your own phrasing (`led` / `owned` / `contributed` / `supported`).
- Record missing outcomes in `missingMetrics` and ask a follow-up instead of guessing.
- Report unproven job requirements transparently as **Gaps**.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide Icons |
| Graph Visualization | Custom layered SVG (`CareerGraphView.tsx`) ordered to minimize edge crossings |
| Backend | Express 4 (`server.ts`) serving API routes and Vite middleware in dev |
| AI Extraction & Writing | `@google/genai` SDK (server-side only, structured JSON schemas with retry/fallback) |
| Validation | Zod (`src/shared/types.ts`) |
| Auth & Database | Firebase Authentication (Google Sign-In) & Cloud Firestore |
| Security | Hardened `firestore.rules` linted with `@firebase/eslint-plugin-security-rules` |

---

## Getting Started (Local Development)

### Prerequisites
- **Node.js** 22+
- A **Gemini API key**
- A **Firebase project** with Google Authentication and Cloud Firestore configured (config stored in `firebase-applet-config.json`)

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

| Variable | Description |
| --- | --- |
| `GEMINI_API_KEY` | Required for all server-side AI extraction, story drafting, arc selection, and resume generation calls. |
| `APP_URL` | Base URL where the app is hosted (optional for local dev). |
| `PORT` | Server port (defaults to `3000`). |

> Never commit `.env` or expose `GEMINI_API_KEY` to client-side code. All Gemini calls run strictly through Express routes in `server.ts`.

### 3. Run in development
```bash
npm run dev
```
The full-stack server starts on `http://localhost:3000` with Vite middleware attached.

### 4. Type-check, build, and lint Firestore rules
```bash
npm run lint                      # TypeScript check (tsc --noEmit)
npm run build                     # Production client build to dist/
npx eslint firestore.rules        # Security rules static analysis
```

### 5. Run production build
```bash
npm run build
NODE_ENV=production npm start
```

---

## API Reference

All AI endpoints live in `server.ts` and communicate with `src/server/gemini.ts`. They include automatic retry and fallback handling for transient upstream `503` / `429` responses.

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/career/extract` | `POST` | Extracts profile, roles, XYZ accomplishments, and education from plain text or a pasted resume. |
| `/api/career/quick-win` | `POST` | Extracts one or more new XYZ accomplishments from a short win, links to an existing role (or proposes a new one), and optionally runs in Gap Interview context. |
| `/api/career/story` | `POST` | Synthesizes a 2–3 sentence overall career story (`summaryBio`) from the user's current Career Graph. |
| `/api/job/extract` | `POST` | Extracts a job description into required/preferred canonical skill requirements plus company mission, industry, and values. |
| `/api/resume/arcs` | `POST` | Proposes 3 candidate-specific narrative arcs from cross-role story threads and top-ranked evidence. |
| `/api/resume/generate` | `POST` | Generates a 1-page ATS resume (and optional cover letter) and runs the 5 automated acceptance checks. |

---

## Project Structure

```text
.
├── server.ts                         # Express server, API routes, and Vite dev middleware
├── firebase-blueprint.json           # Intermediate schema blueprint for Firestore collections
├── firestore.rules                   # Hardened owner-scoped Firestore security rules
├── security_spec.md                  # Security invariants & adversarial test payloads
├── eslint.config.mjs                 # ESLint config for Firestore security rules
├── index.html                        # HTML entry point & fonts
├── package.json                      # Scripts and dependencies
├── src/
│   ├── main.tsx                      # React entry point wrapped in ErrorBoundary
│   ├── App.tsx                       # App shell, tabs, Firebase auth/sync, and modals
│   ├── index.css                     # Tailwind CSS setup and print styles for 1-page PDF
│   ├── components/
│   │   ├── CareerGraphView.tsx       # Interactive layered SVG graph + node inspector + manual add
│   │   ├── CareerIngestModal.tsx     # Plain-language / resume extraction modal
│   │   ├── OverallStoryCard.tsx      # Inline Overall Career Story viewer/editor & graph drafter
│   │   ├── QuickWinPanel.tsx         # Quick Win logger & Gap Interview flow
│   │   ├── TargetJobPanel.tsx        # JD extractor, coverage metrics, and evidence path list
│   │   ├── ResumeStudioPanel.tsx     # Narrative arc picker, 5-point gate, ATS view & cover letter
│   │   ├── StartScratchModal.tsx     # Clear-graph modal to start fresh manually or with a story
│   │   └── ErrorBoundary.tsx         # Graceful error boundary
│   ├── lib/
│   │   ├── firebase.ts               # Firebase init, Google auth helpers & structured error handler
│   │   └── careerStore.ts            # Firestore CRUD & atomic batch persistence
│   ├── server/
│   │   └── gemini.ts                 # Server-side @google/genai extraction, story & resume prompts
│   └── shared/
│       ├── skills.ts                 # Fixed 34-skill canonical taxonomy
│       ├── types.ts                  # Shared TypeScript interfaces & Zod schemas
│       ├── graphEngine.ts            # Path matcher, story threads, ATS formatter & acceptance checks
│       └── sampleData.ts             # Pre-loaded sample Career Graph & Target Job
└── public/assets/aistudio/
    └── architecture-decisions_*.md   # Architecture decision log and product hypothesis
```

---

## Firestore Data Model & Security

All persisted data is strictly scoped under `/users/{userId}`:

- `/users/{userId}` — Profile & overall career story (`summaryBio`)
- `/users/{userId}/roles/{roleId}` — Roles held
- `/users/{userId}/accomplishments/{accId}` — XYZ accomplishments (verified to reference an existing role)
- `/users/{userId}/education/{eduId}` — Education credentials
- `/users/{userId}/jobs/{jobId}` — Target job graphs
- `/users/{userId}/resumes/{resumeId}` — Generated resumes & cover letters (verified to reference an existing job)

Rules enforce verified-email ownership, strict field allowlists, ID/size bounds, and server-side timestamps (`request.time`). See `security_spec.md` and `firestore.rules` before deploying broadly or sharing publicly.

---

## Roadmap

- Blind evaluation comparing graph-built resumes vs. plain-text resumes (recruiter rating + ATS keyword match).
- AI-proposed new canonical skills (reviewed before joining the taxonomy).
- Standalone cover letter studio sharing the target Organization context.
- Richer multi-job comparison and saved version history per application.

---

## Architecture Log

For the full rationale behind Threadline's product hypothesis, XYZ accomplishment structure, narrative-arc step, and acceptance criteria, see the architecture decisions document in `public/assets/aistudio/`.
