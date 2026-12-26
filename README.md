# Interview Planner

**[Open the live app ↗](https://interview-planner-m13b.onrender.com/)** · [API health](https://interview-planner-m13b.onrender.com/api/health)

The free Render service sleeps when idle. Allow about a minute for the first visit. Use de-identified, non-confidential text only.

A MERN interview preparation studio for turning a de-identified technical profile and a job description into a focused week of practice.

## How it works

1. **Build a plan.** Upload a text-based PDF or DOCX, or enter a short skills summary. Add the target job description. Gemini returns five technical questions, five behavioral questions, a skills review and a seven-day schedule.
2. **Check the evidence.** The server verifies an excerpt from each input before saving the report. The match score is an estimate for practice.
3. **Practice and revisit.** Search the plan archive, rehearse questions, reveal answer guidance and work through the daily roadmap.
4. **Export a résumé.** Gemini selects source line numbers and section headings. The server checks the ranges and uses the original lines to build the PDF. Standard export skips the model and preserves the profile order.

## Architecture

| Layer | Implementation |
|---|---|
| Client | React, Vite, React Router, Context, Sass |
| API | Node.js, Express, Zod, Multer |
| Storage | MongoDB, Mongoose, account-scoped queries |
| Authentication | bcrypt, HTTP-only JWT cookies, expiring logout records |
| Documents | PDF and DOCX text extraction, Puppeteer locally, PDFKit on Render |

Express serves the compiled React app and the API from one origin in production. Credentials stay on the server. The browser preview and download share a single PDF.

## Run locally

Use Node 22.16+ and npm. Run these commands from the repository root.

```sh
npm ci --prefix Backend
npm ci --prefix Frontend
node Backend/scripts/setup.js
```

The setup script creates an ignored `Backend/.env` with a fresh session secret. Set `GOOGLE_GENAI_API_KEY` there to enable AI. Set `MONGO_URI` for Atlas or use the local database launcher below. Start each service in a separate terminal. Skip the first command with Atlas.

```sh
npm --prefix Backend run db
npm --prefix Backend start
npm --prefix Frontend run dev
```

Open [the local app](http://localhost:5173). Check [API readiness](http://localhost:3000/api/health) to confirm the database is connected. AI key presence does not guarantee quota.

## Verification

```sh
npm --prefix Frontend run lint
npm --prefix Frontend run build
npm --prefix Backend test
npm --prefix Backend run test:browser
```

These tests use isolated databases. The opt-in live tests require de-identified inputs and consume Gemini quota.

The hosted smoke test verified a new PDF upload, five technical and five behavioral questions, seven days of practice, saved report retrieval and a tailored PDF. It checked that the exported text came from the uploaded profile and that no standard fallback was used.

## Deployment and privacy

Use a single Render Node web service. Set `NODE_VERSION` to a supported Node 22 release, `PUPPETEER_SKIP_DOWNLOAD=true`, a private Atlas `MONGO_URI`, a fresh random `JWT_SECRET` and a server-only `GOOGLE_GENAI_API_KEY`. Set `GEMINI_MODEL` and `GEMINI_RESUME_MODEL` to a model available for your project. Run `npm --prefix Backend run render-build` to build, then `npm --prefix Backend start`. Restrict Atlas network access to the service's outbound IP ranges.

The public demo is intended for professional use by adults in eligible free-tier regions. Use only de-identified, non-confidential excerpts. The app stores inputs and plans in MongoDB. Google may review inputs submitted for generation and tailoring. Read the [Gemini API terms](https://ai.google.dev/gemini-api/terms) before use. Always review exported text for accuracy.

## Credits

Based on [ankurdotio/interview-ai-yt](https://github.com/ankurdotio/interview-ai-yt). This version extends the original project with a redesigned responsive workspace, practice and archive views, verified source excerpts, source-based PDF export, document handling and automated tests. Font licenses are in `Frontend/public/fonts`.

