# AI Interview Trainer

A full-stack web app that helps users practice for technical and HR interviews. The AI asks questions one at a time, evaluates each answer, and gives an overall performance summary at the end.

## Features
- JWT authentication (register/login/logout)
- Dashboard with total interviews, average score, improvement graph, and recent activity
- Interview setup (choose role, experience level, interview type)
- AI-driven interview session - one question at a time, typed or spoken answers
- Per-answer feedback (communication, confidence, technical accuracy, grammar, score)
- End-of-interview summary (strengths, weaknesses, topics to learn, next steps)
- Interview history - view past sessions, see full Q&A breakdown, delete sessions
- Profile page with name + photo update
- Dark mode toggle
- Dummy leaderboard
- Printable certificate of completion

## Tech Stack
- **Frontend:** React (Vite), React Router, Tailwind CSS, Axios, react-hot-toast, lucide-react
- **Backend:** Node.js, Express.js
- **Database:** MongoDB + Mongoose
- **Auth:** JWT
- **AI:** OpenAI API (falls back to a local question bank + simple scoring if no API key is set, so the app still works without one)
- **Voice input:** Browser's built-in SpeechRecognition API (no extra service needed)

## Folder Structure
```
client/
  src/
    components/   -> shared UI pieces (Navbar, Loader, ProgressBar, etc.)
    pages/        -> one file per route/page
    hooks/        -> custom hooks (e.g. useSpeechToText)
    context/      -> AuthContext, ThemeContext
    services/     -> axios instance (api.js)
server/
  controllers/    -> route logic
  models/         -> Mongoose schemas (User, Interview, Question, Answer, Feedback)
  routes/         -> Express route definitions
  middleware/     -> JWT auth middleware
  config/         -> database connection
  utils/          -> AI helper + fallback question bank
```

## Setup

Use a local MongoDB instance and copy the example files before starting:

```
cp server/.env.example server/.env
cp client/.env.example client/.env
```

Set `JWT_SECRET` in `server/.env` to a private random value of at least 32 characters. Keep `OPENAI_API_KEY` empty to stay within the strict ₹0 budget; the app uses local simulated question and feedback logic without making AI API calls. Do not put secrets in `client/.env`.

### Backend
```
cd server
npm install
npm run dev
```
The backend listens on `http://localhost:5001`.

### Frontend
```
cd client
npm install
npm run dev
```

Visit `http://localhost:5173`, register a local account, and start a simulated practice interview.

### Local checks
Run the checks from each package directory:

```
npm run lint
npm test
npm run build   # client only
npm audit
```

The backend integration tests use in-memory model doubles and do not require a MongoDB service or external AI credentials. GitHub Actions runs lint, tests, builds, and dependency audits on pushes and pull requests; it does not deploy.

## API Routes
```
POST   /api/auth/register
POST   /api/auth/login
POST   /api/auth/demo
GET    /api/auth/config
GET    /api/user/profile
PUT    /api/user/profile

POST   /api/interview/start
POST   /api/interview/answer
GET    /api/interview/history
GET    /api/interview/:id/session
GET    /api/interview/:id
DELETE /api/interview/:id

GET    /api/dashboard
```

## Future Improvements
- Real cross-user leaderboard (currently a demo with sample data)
- Whisper API integration for more accurate speech-to-text
- Skill badges based on performance trends
- Export interview history as PDF
