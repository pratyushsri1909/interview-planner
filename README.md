# Interview Planner

**[Try the live app](https://interview-planner-m13b.onrender.com/)** · [Architecture](#how-the-app-fits-together) · [Run locally](#run-locally) · [See the tests](Backend/test) · [API health](https://interview-planner-m13b.onrender.com/api/health)

If I put *“built a REST API with Express and MongoDB”* on my résumé, I want to be ready for the follow-up. How did I make sure one user couldn’t read another user’s reports? Why did I choose that database index?

That’s the kind of practice I wanted from Interview Planner. Give it a résumé and a job description, and it turns the two into ten interview questions, a list of skills to review and a seven-day practice plan.

[![Interview Planner homepage with the preparation desk and the three steps for creating a plan](docs/interview-planner.png)](https://interview-planner-m13b.onrender.com/)

## Try it with one project

You can get a feel for the app without uploading a résumé. Sign in, create a plan and describe one project in a few sentences. Include a technical decision you made and a problem you had to solve. Then paste the responsibilities from a job you’re interested in.

If your PDF has a phone number or the job post includes a recruiter’s email, use **Review and remove contact details**. The app gives you an editable copy and flags which fields changed. You can check it for names, private details or missing text before generating your plan. This review runs on the app server without saving a report or calling Gemini. Your original file stays unchanged.

- **Practice out loud.** Start with the five technical questions or the five behavioral questions. I kept the guidance hidden so you can give your own answer before seeing what the interviewer is looking for.
- **Decide what to study.** Check the excerpts from your profile and the job listing, then use the seven-day roadmap to work through the gaps. The match score is an estimate.
- **Come back to it.** Open a saved plan from **My Plans** to practice the same questions again. Creating a new plan runs a fresh analysis.

> The free Render instance can take about a minute to wake up. The demo is for adults using it professionally in [eligible regions](https://ai.google.dev/gemini-api/docs/available-regions) outside the EEA, UK and Switzerland. Remove names, contact details and any personal or confidential information from both inputs. MongoDB stores the submitted text and reports. Google may review content sent to Gemini. [Privacy details](https://interview-planner-m13b.onrender.com/privacy) · [Gemini terms](https://ai.google.dev/gemini-api/terms)

## How the app fits together

I deployed the React build and the Express API together on Render. The browser uses one HTTPS origin for the app and its API calls. Express handles the Atlas connection and the Gemini requests.

```mermaid
flowchart LR
    UI("React app<br/>Practice and preview")
    subgraph Host["Render · One Node.js service"]
        API("Express API<br/>Auth and ownership")
        AI("AI service<br/>Zod and evidence")
        PDF("PDFKit<br/>In-memory export")
        API <--> AI
        API <--> PDF
    end
    DB[("MongoDB Atlas<br/>Users and reports<br/>Revoked tokens")]
    LLM("Google Gemini<br/>Plans and selections")

    UI <-->|HTTPS| API
    API <-->|Mongoose| DB
    AI <--> LLM

    classDef paper fill:#FFF2C2,stroke:#9C7316,color:#252117
    classDef mint fill:#DBF2DE,stroke:#367554,color:#193D2D
    classDef lilac fill:#ECE5FF,stroke:#785AAC,color:#39275D
    classDef peach fill:#FFE3D7,stroke:#BD512C,color:#5A2516
    class UI paper
    class API,DB mint
    class AI,LLM lilac
    class PDF peach
```

[React screens](Frontend/src/features/interview/pages) · [Express routes](Backend/src/routes/interview.routes.js) · [AI service](Backend/src/services/ai.service.js) · [Hosted PDF renderer](Backend/src/services/hostedPdf.js)

### From an upload to a saved plan

You can upload a text-based PDF or DOCX, type a profile, or use both. Before I save a plan, I check that the excerpt about your experience appears in your profile and the excerpt about the role appears in the job description.

```mermaid
sequenceDiagram
    participant UI as React
    participant API as Express
    participant AI as Gemini
    participant DB as Atlas

    UI->>API: Profile and job description
    API->>DB: Check session and account
    DB-->>API: Active user
    Note right of API: Extract and check text
    API->>DB: Queue once per user and request ID
    API-->>UI: 202 Accepted
    API->>AI: Send profile text and job brief
    AI-->>API: Structured interview plan
    Note right of API: Check fields and quotes
    alt Checks pass
        API->>DB: Save report with owner ID
        DB-->>API: Saved report
        UI->>API: Check request status
        API-->>UI: Open plan
    else Invalid plan or missing evidence
        UI->>API: Check request status
        API-->>UI: Show error without saving
    end
```

Reopening a plan takes a shorter path. The [report controller](Backend/src/controllers/interview.controller.js) looks up the report by its ID and the signed-in user’s ID. That read uses no Gemini quota.

### If a phone loses its connection

The browser checks that the API is ready before uploading. Once Express accepts a request, a [worker](Backend/src/services/generation.service.js) in the same free Render instance processes it from MongoDB. The browser keeps just the request ID for recovery. Reopen **New plan** to reconnect, or use **Resume export** on the same plan for a pending PDF. Both routes check who owns the request.

The worker uses the request record’s database ID for the saved plan, so recovering a completed write can’t create another copy. Unfinished requests expire after an hour. The worker clears temporary input text when it finishes and keeps status and PDF line selections for a day. A sleeping service has to wake before it can resume work.

### How I handled résumé tailoring

I wanted to be able to defend every line in the PDF during an interview. If a job asks for Redis and my résumé only mentions MongoDB, Redis belongs on my study list. It shouldn’t turn up as experience on my résumé.

So I gave Gemini a narrower job. It gets numbered lines from the profile and picks which ones to include, how to group them and in what order. The server checks those selections for overlaps and invalid ranges, then builds the PDF from the original text. You can follow that logic in [`selectedResume`](Backend/src/services/evidence.js).

If the selection fails validation or Gemini runs out of quota, the app labels the export **Standard** and keeps the original text in order. You can also choose Standard yourself to skip the AI request. Both versions use the same PDF for preview and download.

```mermaid
flowchart TD
    A("Load your saved report") --> B{"Export mode"}
    B -->|Tailored| C("Gemini picks line ranges")
    B -->|Standard| E("Keep the original order")
    C -->|Valid ranges| D("Group selected lines")
    C -->|Invalid or over quota| E
    D --> F("Tailored PDF")
    E --> G("Standard PDF")
    F --> H(["Preview and download"])
    G --> H

    classDef paper fill:#FFF2C2,stroke:#9C7316,color:#252117
    classDef mint fill:#DBF2DE,stroke:#367554,color:#193D2D
    classDef lilac fill:#ECE5FF,stroke:#785AAC,color:#39275D
    classDef peach fill:#FFE3D7,stroke:#BD512C,color:#5A2516
    class A,B paper
    class C lilac
    class D,F mint
    class E,G peach
    class H mint
```

I use Puppeteer locally and PDFKit on Render to avoid launching Chrome for each download on the free instance.

### How I store plans in MongoDB

One account can own many reports. I keep the questions, skill gaps and daily tasks inside the report, so opening a saved plan takes one report lookup.

```mermaid
erDiagram
    users ||..o{ interviewreports : owns
    users {
        ObjectId _id PK
        String username UK
        String email UK
        String password "bcrypt hash"
    }
    interviewreports {
        ObjectId _id PK
        ObjectId user FK
        String title
        Number matchScore
        Array technicalQuestions
        Array behavioralQuestions
        Array skillGaps
        Array preparationPlan
        Date createdAt
    }
    blacklisttokens {
        ObjectId _id PK
        String token "indexed"
        Date createdAt "24-hour TTL"
    }
```

The diagram shows selected fields from the [Mongoose models](Backend/src/models). The `user` field is a Mongoose reference. I indexed it together with `createdAt` so **My Plans** can fetch one account’s recent reports efficiently.

The separate `blacklisttokens` collection records revoked sessions. The [authentication middleware](Backend/src/middlewares/auth.middleware.js) checks it on protected requests. MongoDB’s TTL index clears old entries after 24 hours.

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
