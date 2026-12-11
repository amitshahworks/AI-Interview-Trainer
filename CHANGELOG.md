# Changelog

All notable changes to InterviewLab (AI Interview Trainer)
are documented in this file.

## [2.0.0] - 2026-12-11

### Added
- Resume-based and job description-based personalized interviews.
- Adaptive interview questions and configurable interview lengths.
- Competency-based interview feedback.
- Browser-based voice interviews with speech recognition
  and question playback.
- Sandboxed JavaScript coding practice environment.
- 31 original coding challenges across difficulty levels.
- Advanced dashboard analytics and interview history filters.
- Personalized Career Coach learning plans.
- Interview session recovery after page refresh.
- Redesigned responsive user interface and dark mode.
- Automated frontend and backend regression tests.
- GitHub Actions continuous integration.

### Improved
- Authentication and authorization.
- Input validation and API security.
- Database indexing and query efficiency.
- Demo session isolation and automatic demo login.
- Interview summaries and certificates.
- Mobile responsiveness and accessibility.
- Production deployment configuration.

### Security
- Secure bcrypt password hashing.
- JWT authentication validation.
- API rate limiting and security headers.
- Restricted resume uploads for demo accounts.
- Isolated browser-based JavaScript execution.
- Improved handling of sensitive configuration.

### Deployment
- Frontend hosted on Vercel.
- Backend hosted on Render.
- Database hosted on MongoDB Atlas.
- Integrated with the developer portfolio.
- No additional paid infrastructure required.

### Known Limitations
- Production uses explicitly labelled simulation mode.
- Live Gemini integration has not been production-verified.
- Voice functionality depends on browser support and permissions.
- Coding execution currently supports JavaScript only.
- Access to historical records of pre-existing personal
  accounts has not been independently verified.
- Free hosting may introduce cold-start delays.

## [1.0.0]

Initial AI Interview Trainer application with standard
interviews, authentication, feedback, dashboard,
interview history, and demo access.
