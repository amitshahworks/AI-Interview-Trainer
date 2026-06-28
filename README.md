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

## Environment Variables (server/.env)
```
PORT=5000
MONGO_URI=mongodb://localhost:27017/ai-interview-trainer
JWT_SECRET=replace_this_with_a_long_random_secret
OPENAI_API_KEY=your_openai_api_key_here   # optional - app works without it using fallback logic
```

## Setup

### Backend
```
cd server
npm install
cp .env.example .env   # then fill in your own values
npm run dev
```

### Frontend
```
cd client
npm install
npm run dev
```

Visit `http://localhost:5173`, register an account, and start your first mock interview.

## API Routes
```
POST   /api/auth/register
POST   /api/auth/login
GET    /api/user/profile
PUT    /api/user/profile

POST   /api/interview/start
POST   /api/interview/answer
GET    /api/interview/history
GET    /api/interview/:id
DELETE /api/interview/:id

GET    /api/dashboard
```

## Future Improvements
- Real cross-user leaderboard (currently a demo with sample data)
- Whisper API integration for more accurate speech-to-text
- Skill badges based on performance trends
- Export interview history as PDF
