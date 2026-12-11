# InterviewLab — AI Interview Trainer

![Release](https://img.shields.io/badge/release-v2.0.0-blue)
![Node.js](https://img.shields.io/badge/Node.js-22+-green)
![AI Mode](https://img.shields.io/badge/AI-simulation-orange)

## Live application

- **Frontend:** https://ai-interview-trainer-pro.vercel.app
- **Live Demo:** https://ai-interview-trainer-pro.vercel.app/login?demo=true
- **Backend Health:** https://ai-interview-trainer-mjd4.onrender.com/api/health
- **Portfolio:** https://www.amitdev.me/#projects
- **Changelog:** [CHANGELOG.md](./CHANGELOG.md)

## Release v2.0.0

InterviewLab v2.0.0 introduces personalized interviews,
browser-native voice interaction, sandboxed JavaScript
coding practice, advanced analytics, Career Coach,
session recovery, and a redesigned responsive interface.

Production operates in explicitly labelled simulation mode.
Live AI provider integration is configurable but has not
been production-verified.

The application uses free-tier hosting without additional
paid infrastructure. Cold-start delays may occur.


A React, Express, and MongoDB app for practicing role-based interviews. It supports configurable sessions, optional resume/job-description personalization, adaptive question progression, structured written-answer feedback, and a final learning summary.

## Features

- JWT authentication and isolated public demo sessions
- Interview setup for role, experience, interview type, difficulty, focus topics, and 5/10/15/20 questions
- Optional resume context from PDF, DOCX, TXT, or pasted text
- Optional job description extraction and resume/JD skill-overlap summary
- Gemini-backed structured AI responses, optional OpenAI fallback, and deterministic local simulation
- Adaptive question generation with duplicate-question prevention and refresh recovery
- Structured evaluation of written answers, including STAR components for Behavioral/Mixed interviews
- Optional browser-native voice narration and explicitly started speech-to-text dictation
- Coding practice with a JavaScript editor, original problems, and bounded visible test cases
- Persisted interview analytics with date/type filters, competency trends, evaluation-source disclosure, and side-by-side history comparison
- A deterministic-by-default Career Coach with saved seven-day tasks, a thirty-day roadmap, and role-focused practice recommendations
- Interview history, Q&A breakdown, summary, printable certificate, and browser-generated PDF reports
- Responsive light/dark interface with keyboard-visible focus states
- Public demo stays simulated and cannot upload personal resume/JD context

The portfolio demo URL `/login?demo=true` starts a fresh, isolated demo session automatically.

## Tech stack

- **Frontend:** React, Vite, React Router, Tailwind CSS, Axios, Vitest
- **Backend:** Node.js, Express, Multer, worker threads
- **Database:** MongoDB and Mongoose
- **AI:** Official Google Gen AI JavaScript SDK (`@google/genai`); optional existing OpenAI client; local simulation fallback
- **Resume parsers:** `pdf-parse` and Mammoth

## Local setup

Use Node.js `>=22.13.0` and a local MongoDB instance. Copy the examples:

```sh
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set a private `JWT_SECRET` of at least 32 characters in `server/.env`. The example defaults to `AI_PROVIDER=simulation`; it makes no provider API calls and requires no API key. Never put provider keys in `client/.env` or frontend code.

### Backend

```sh
cd server
npm ci
npm run dev
```

The backend defaults to `http://localhost:5001`.

### Frontend

```sh
cd client
npm ci
npm run dev
```

Open `http://localhost:5173`.

## AI provider configuration

`AI_PROVIDER` is explicit opt-in:

- `simulation` (default): local deterministic questions and heuristic feedback; no provider request.
- `gemini`: use Gemini when `GEMINI_API_KEY` is configured. If an `OPENAI_API_KEY` is also explicitly configured, OpenAI may be used as the secondary provider after Gemini fails.
- `openai`: use the optional OpenAI provider. It does not silently activate when `AI_PROVIDER` is unset.

`GEMINI_MODEL` and `OPENAI_MODEL` select model IDs. The Gemini example uses `gemini-4-hydrogen`; check the current [Google Gen AI SDK documentation](https://ai.google.dev/gemini-api/docs) and your account's model availability before changing it. The model remains configurable and is not included in the frontend bundle. Provider calls request JSON-schema output, disable interaction storage/automatic continuation, use bounded timeouts, retry only transient errors, and validate every response before use. Authentication/configuration failures are not retried. Invalid responses and quota exhaustion fall back to simulation.

Available server variables are in [server/.env.example](./server/.env.example). Defaults and bounds:

| Variable | Default | Purpose |
| --- | ---: | --- |
| `AI_REQUEST_TIMEOUT_MS` | 12000 | Per-request timeout (1000–30000 ms) |
| `AI_MAX_RETRIES` | 1 | Additional transient-error retries (0–3) |
| `AI_USER_REQUESTS_PER_HOUR` | 60 | Provider calls per user per hour |
| `AI_GLOBAL_REQUESTS_PER_HOUR` | 300 | Provider calls across this server process per hour |
| `AI_MAX_CONCURRENT_REQUESTS` | 3 | Simultaneous provider calls per server process |
| `AI_MAX_INPUT_CHARS` | 14000 | Maximum approximate prompt size in characters |
| `AI_MAX_OUTPUT_CHARS` | 10000 | Maximum accepted structured response size |
| `AI_MAX_OUTPUT_TOKENS` | 1200 | Upper bound on generated output |
| `MAX_RESUME_SIZE_BYTES` | 2097152 | Maximum upload size (2 MiB) |
| `MAX_EXTRACTED_TEXT_LENGTH` | 20000 | Maximum extracted or pasted resume text |
| `MAX_JOB_DESCRIPTION_LENGTH` | 12000 | Maximum job description text |

The rate and concurrency counters are in memory and apply per Node process. If the service is deployed with multiple replicas, each replica has its own counters; use a shared rate-limit store before relying on these values as a deployment-wide quota. Provider free-tier availability and quotas are set by the provider and can change. No paid provider is enabled by default.

## Resume privacy and parsing

PDF, DOCX, and TXT files are size/type/signature checked and parsed locally in a resource-limited worker with a timeout; PDF extraction processes at most the first 30 pages. No uploaded original file is written to disk or MongoDB; macros and embedded scripts are not executed. Pasted resume and job-description text is parsed locally without an AI call. The user can review and edit extracted structured fields before the interview starts.

Only minimal reviewed fields are retained on that interview record: recognized skills and programming languages, experience years, and project count. Project descriptions, education, certifications, achievements, the original file, and full source text are not persisted; deleting the interview removes retained context. Provider prompts receive a bounded subset of normalized skill/competency labels and counts rather than raw resume/JD text. Treat uploaded content and interview answers as untrusted; prompt instructions explicitly isolate them as data. Extraction is deterministic taxonomy/section parsing, not a claim of perfect resume understanding.

The public demo never calls live providers and cannot process uploaded/pasted resume or job-description context. AI provider credentials and model errors are never returned to the browser or written to request logs.

The Career Coach builds local recommendations from saved interview feedback by default. An optional enhanced plan requires an explicitly configured AI provider and a separate user confirmation; public demo sessions are denied that route. Only a bounded summary of persisted scores and topic labels is sent, not raw answers or resume files. Provider usage can incur charges, so only enable it when the configured account's free access is confirmed. No live AI calls are needed for local development.

## Evaluation limitations

AI evaluations assess the submitted written answer. Local simulation estimates written response length/structure only. Neither mode measures vocal confidence, predicts hiring outcomes, or determines real-world job fit. Resume/JD alignment is a simple overlap of extracted skill labels, not a hiring probability.

Dashboard averages, comparisons, and coaching skill gaps exclude coding practice, whose browser-visible results are user-modifiable and not authoritative. Analytics label AI-generated and heuristic/simulated evaluations separately. Downloadable interview reports use the browser's print dialog; choose “Save as PDF”. Reports contain the selected interview's configuration, Q&A, persisted feedback, and provider/simulation disclosure, but not stored resume context.

## Voice interview and coding practice

Voice interviews use the browser's Web Speech APIs when available. Speech recognition support varies by browser and may use a browser-vendor service or require an internet connection. Microphone access starts only after the user activates it; narration is opt-in, can be paused or stopped, and answers are never submitted automatically. The application stores edited transcript text as the interview answer, not raw microphone recordings. Unsupported browsers retain the text interview workflow.

Coding practice currently supports **JavaScript only**. Visible practice tests execute in a sandboxed browser frame and dedicated worker with a restrictive content policy, a 1.5-second execution bound, and bounded source/output. No submitted source is executed on the Express server. Execution is disabled when the browser cannot provide the required isolation, in which case code-review-only mode is available. The visible cases and client-reported results are user-modifiable; they are practice feedback, not hidden tests, tamper-proof scores, or certification. AI code review (when explicitly configured) reviews source without executing it; local simulation is labeled heuristic and is not AI analysis. Python, Java, and C++ execution are not supported.

## API routes

```text
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/demo
GET    /api/auth/config
GET    /api/user/profile
PUT    /api/user/profile

POST   /api/interview/context/parse       # authenticated, local text extraction
POST   /api/interview/context/resume      # authenticated multipart resume parsing
POST   /api/interview/start
POST   /api/interview/answer
GET    /api/interview/history
GET    /api/interview/:id/session
GET    /api/interview/:id
DELETE /api/interview/:id

GET    /api/dashboard
GET    /api/dashboard?from=YYYY-MM-DD&to=YYYY-MM-DD&type=Technical

GET    /api/career-coach
POST   /api/career-coach/refresh
POST   /api/career-coach/enhance          # explicit opt-in; disabled for demo sessions
PUT    /api/career-coach/tasks/:taskId
```

Interview history accepts the same optional `from`, `to`, and `type` filters. Select two completed, scored non-coding sessions to compare their recorded scores, evaluation source, strengths, and learning priorities.

## Quality checks

Run from the relevant package directory:

```sh
npm run lint
npm test
npm run build   # client only
npm audit
```

Automated tests use mocked providers and local/simulated behavior; no paid AI calls are made. For local API/browser verification, use a separate MongoDB database name such as `ai-interview-trainer-phase2-test`, never a production URI. GitHub Actions runs lint, tests, builds, and dependency audits; it does not deploy.
