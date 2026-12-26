# Interview Planner

**[Try the live app](https://interview-planner-m13b.onrender.com/)** · [Run locally](#run-locally) · [See the tests](Backend/test) · [API health](https://interview-planner-m13b.onrender.com/api/health)

If I put *“built a REST API with Express and MongoDB”* on my résumé, I want to be ready for the follow-up. How did I make sure one user couldn’t read another user’s reports? Why did I choose that database index?

That’s the kind of practice I wanted from Interview Planner. Give it a résumé and a job description, and it turns the two into ten interview questions, a list of skills to review and a seven-day practice plan.

[![Interview Planner homepage with the preparation desk and the three steps for creating a plan](docs/interview-planner.png)](https://interview-planner-m13b.onrender.com/)

## Try it with one project

You can get a feel for the app without uploading a résumé. Sign in, create a plan and describe one project in a few sentences. Include a technical decision you made and a problem you had to solve. Then paste the responsibilities from a job you’re interested in.

- **Practice out loud.** Start with the five technical questions or the five behavioral questions. I kept the guidance hidden so you can give your own answer before seeing what the interviewer is looking for.
- **Decide what to study.** Check the excerpts from your profile and the job listing, then use the seven-day roadmap to work through the gaps. The match score is an estimate.
- **Come back to it.** Open a saved plan from **My Plans** to practice the same questions again. Creating a new plan runs a fresh analysis.

> The free Render instance can take about a minute to wake up. The demo is for adults using it professionally in [eligible regions](https://ai.google.dev/gemini-api/docs/available-regions) outside the EEA, UK and Switzerland. Remove names, contact details and any personal or confidential information from both inputs. MongoDB stores the submitted text and reports. Google may review content sent to Gemini. [Privacy details](https://interview-planner-m13b.onrender.com/privacy) · [Gemini terms](https://ai.google.dev/gemini-api/terms)

## How I handled résumé tailoring

I wanted to be able to defend every line in the PDF during an interview. If a job asks for Redis and my résumé only mentions MongoDB, Redis belongs on my study list. It shouldn’t turn up as experience on my résumé.

So I gave Gemini a narrower job. It gets numbered lines from the profile and picks which ones to include, how to group them and in what order. The server checks those selections for overlaps and invalid ranges, then builds the PDF from the original text. You can follow that logic in [`selectedResume`](Backend/src/services/evidence.js).

If the selection fails validation or Gemini runs out of quota, the app labels the export **Standard** and keeps the original text in order. You can also choose Standard yourself to skip the AI request. Both versions use the same PDF for preview and download.

## How the app fits together

| Area | Implementation |
| --- | --- |
| [Frontend](Frontend/src/features/interview/pages) | React, Vite, React Router, Context and Sass. Flashcards and list view share the same saved questions. |
| [API](Backend/src/controllers/interview.controller.js) | Express on Node.js. Report lookups include both the report ID and the signed-in user’s ID. |
| [Data](Backend/src/models) | MongoDB Atlas and Mongoose. A compound index supports fetching each user’s newest plans first. |
| [AI](Backend/src/services/ai.service.js) | Gemini returns structured data. Zod checks the report shape, and the server verifies that the quoted excerpts occur in the supplied text. |
| [Documents](Backend/src/services/resume.service.js) | The server extracts text from PDF and DOCX files in memory. I used Puppeteer locally and [PDFKit on Render](Backend/src/services/hostedPdf.js) to avoid launching Chrome for each download on the free instance. |

## Run locally

I used Node.js 22.16 and npm. From a terminal, run these commands.

```sh
git clone https://github.com/pratyushsri1909/interview-planner.git
cd interview-planner
npm ci --prefix Backend
npm ci --prefix Frontend
node Backend/scripts/setup.js
```

The setup script creates `Backend/.env` with a random session secret and leaves an existing file alone. Add your `GOOGLE_GENAI_API_KEY` there for plan generation and tailoring. The [example environment file](.env.example) lists the model and database settings.

Run each command in a separate terminal from the project root. If you’re using Atlas, set `MONGO_URI` to your own connection string with the database name and skip the first command.

```sh
npm --prefix Backend run db
npm --prefix Backend start
npm --prefix Frontend run dev
```

Open [localhost:5173](http://localhost:5173). The [local health endpoint](http://localhost:3000/api/health) reports the database connection and whether a Gemini key is configured.

## How I tested it

For the live test, I used this project as the résumé. I uploaded a PDF describing the React interface, Express API and MongoDB queries, then paired it with a full-stack job description. I reopened the saved plan, checked all ten questions and seven days, and verified that the tailored PDF used text from the uploaded profile. I also checked the export mode so a standard fallback couldn’t pass the test by accident.

The following checks run locally without spending Gemini quota. Build the frontend before running the browser suite.

```sh
npm --prefix Frontend run lint
npm --prefix Frontend run build
npm --prefix Backend test
npm --prefix Backend run test:browser
```

<details>
<summary>How I deployed it on Render</summary>

I use one Node web service for the React build and the Express API. The browser calls relative `/api` routes, so the session cookie stays on the same origin.

| Setting | Value |
| --- | --- |
| Build command | `npm --prefix Backend run render-build` |
| Start command | `npm --prefix Backend start` |
| Runtime | `NODE_VERSION=22`, `NODE_ENV=production`, `PUPPETEER_SKIP_DOWNLOAD=true` |
| Server secrets | `MONGO_URI`, a fresh `JWT_SECRET` and `GOOGLE_GENAI_API_KEY` |
| Model settings | `GEMINI_MODEL` and `GEMINI_RESUME_MODEL` |

Allow the service’s outbound IP ranges in Atlas. Keep the credentials out of the React build and Git history.

</details>
