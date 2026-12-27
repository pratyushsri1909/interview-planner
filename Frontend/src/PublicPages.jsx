import Workspace from "./features/interview/pages/Workspace"
import { Link } from "react-router"
import { useAuth } from "./features/auth/hooks/useAuth"
import "./style/public.scss"

const steps = [
    ["Bring your experience.", "Upload a PDF or DOCX résumé, or describe your background and projects in your own words.", "Your profile", "PDF / DOCX or text"],
    ["Define your next role.", "Paste the job description so Gemini can compare the role’s requirements with your experience.", "Target role", "Up to 5,000 chars"],
    ["Prepare with purpose.", "Get questions, skills to review and a seven-day roadmap. Create a tailored résumé when you’re ready.", "Interview report", "Saved to My Plans"]
]
const questions = [
    ["Do I need a résumé file?", "No. Write a self-description or upload a PDF or DOCX up to 5 MB. PDFs must contain readable text and be no longer than 20 pages."],
    ["Why do I need a job description?", "Your résumé describes your experience. The job description tells us which role to prepare for. Paste the responsibilities and required skills from the listing."],
    ["How is the match score calculated?", "Gemini compares the qualifications you share with the job requirements. The score is an estimate, not a hiring prediction."],
    ["Can the tailored résumé add new experience?", "Gemini selects and orders lines from your profile. The app checks those selections and formats the original text. Review the result for missing details or misplaced lines."],
    ["Can I return to a saved plan?", "Yes. Sign in and open My Plans to see your reports. Download any PDFs you want to keep."]
]

export function Start() {
    const { user } = useAuth()
    return user ? <Workspace /> : <Landing />
}

function Landing() {
    return <main className="wrap landing">
        <section className="hero">
            <div className="stack">
                <span className="kicker">Career Studio · AI preparation</span>
                <h1>Your next<br/><em>opportunity</em><br/>starts here.</h1>
                <p className="lead">Turn your résumé and a job description into a personalized interview preparation plan.</p>
                <div className="actions">
                    <Link to="/register" className="button primary-button">Start preparing ↗</Link>
                    <a href="#how-it-works" className="button">See how it works</a>
                </div>
            </div>
            <figure>
                <img src="/desk.png" alt="Open notebook on a sunlit desk" fetchPriority="high"/>
                <figcaption className="row label">Fig. 01 — Preparation desk <span className="accent">Résumé + role brief</span></figcaption>
            </figure>
        </section>
        <section id="how-it-works">
            <span className="kicker">Section 01</span><h2>How it works</h2>
            <div className="three">{steps.map(([title,body,name,hint],i) => <article className="step" key={title}>
                <em>0{i+1}.</em><h3>{title}</h3><p>{body}</p>
                <div className="row label">{name}<span>{hint}</span></div>
            </article>)}</div>
        </section>
        <section id="features">
            <span className="kicker">Section 02</span><h2>Inside every dossier</h2>
            <div className="feature">
                <div><span className="label">01 / Résumé tailoring</span><h3>A résumé tailored to the role, grounded in your real work.</h3>
                    <p>Review a job-specific PDF built from your profile, or export a standard copy of your saved text.</p></div>
                <div className="two paper">
                    <div className="note coral"><span className="label">Your experience</span>Start with the skills and projects you’ve shared.</div>
                    <div className="note sage"><span className="label">Tailored PDF</span>Review the selected details in a print-ready format.</div>
                </div>
            </div>
            <div className="feature">
                <div><span className="label">02 / Interview practice</span><h3>Ten questions with a reason behind each one.</h3>
                    <p>Practice five technical and five behavioral questions. Reveal what the interviewer is assessing and how to structure your answer.</p></div>
                <div className="two">
                    <div className="note butter paper"><span className="label">Example · Technical</span>How would you improve a slow React component?</div>
                    <div className="note lavender paper"><span className="label">Example · Behavioral</span>How would you resolve competing priorities on a deadline?</div>
                </div>
            </div>
            <div className="feature">
                <div><span className="label">03 / Skills and roadmap</span><h3>Know what to review, day by day.</h3>
                    <p>See which requirements need more evidence, then work through a week of focused preparation.</p></div>
                <div className="paper stack"><div className="actions label"><span className="chip coral">High priority</span>
                    <span className="chip butter">Medium</span><span className="chip sage">Low</span></div>
                    <div className="week label">{[1,2,3,4,5,6,7].map(n=><span key={n}>Day {n}</span>)}</div></div>
            </div>
        </section>
        <section className="preview paper">
            <div className="row"><span className="chip coral">Section 03 · Illustrative preview</span>
                <span className="label accent">Interview dossier</span></div>
            <h2>Web developer</h2>
            <div className="sample">
                <div className="note lavender"><span className="label">Technical question</span><h3>How would you decide when to cache data in a web app?</h3>
                    <details><summary>Reveal guidance</summary>Discuss how often the data changes, when to refresh it and how you’d measure the benefit.</details></div>
                <div className="note coral"><span className="label">Skills to review</span>A missing skill on your résumé is a prompt to prepare an example. You may already have the experience.</div>
                <div className="note sage"><span className="label">Roadmap · Example day</span>Sketch a request flow, explain your trade-offs aloud and review one relevant project.</div>
            </div>
        </section>
        <section className="feature"><div><span className="kicker">Section 04</span><h2>Privacy &amp; AI processing</h2></div>
            <p>Gemini receives your profile and job description for analysis and résumé tailoring. Your account stores the submitted text and interview report.
                {" "}<Link className="inline" to="/privacy">Read about your data →</Link></p></section>
        <section id="faq"><span className="kicker">Section 05</span><h2>Frequently asked questions</h2>
            {questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>
        <section className="closing"><h2>Make your next<br/>interview count.</h2>
            <Link className="button orange" to="/register">Get started ↗</Link></section>
    </main>
}

const disclosures = [
    ["Account information","We store your username, email and a password hash so you can sign in and access your reports."],
    ["Résumés and self-descriptions","We extract text from a PDF or DOCX in memory. Your saved report includes the extracted text and any self-description you provide. The original upload is not stored in the report."],
    ["Target job descriptions","The job description is stored with each plan. Leave out confidential information and unnecessary identifiers from all inputs."],
    ["Processing with Google Gemini","Creating a plan or tailoring a PDF sends profile and job text to Gemini. Google may use unpaid service inputs and outputs to improve its products, including through human review. Remove all personal, sensitive and confidential information first. Automated contact checks can miss identifying details."],
    ["Saved interview plans","The app saves reports, questions, answers, estimates and source text in MongoDB under your account. Signing out does not delete saved plans."],
    ["Reviewing contact details","The app server can remove likely emails, phone numbers and LinkedIn or GitHub links from an editable copy. The review itself does not save your inputs or call Gemini. Check the copy for names, private details and unintended changes. Only the text you submit for generation goes into a plan."],
    ["Interrupted requests","This browser keeps a request ID so you can reconnect. While processing a plan, MongoDB holds a temporary copy of the input text. The app clears that copy on completion or failure. Unfinished requests expire after an hour. Completed request records, including any selected résumé line numbers, expire after a day. Saved plans remain in your account."],
    ["Résumé PDFs","PDFs are generated on demand. A standard PDF formats saved résumé text, or your self-description if there is no résumé. It doesn’t require AI tailoring. Keep a downloaded copy and review it before sharing."],
    ["Session cookies","A session cookie keeps you signed in for up to one day. Log out on shared devices."],
    ["Sharing","The app does not publish your plans or send your application to employers. You choose where to send downloaded files."],
    ["Reviewing your data","Sign in and open My Plans to review saved reports. For questions about retention or removal, contact the operator of this installation."]
]

export function Privacy() {
    return <main className="wrap page privacy">
        <div className="row"><span className="kicker">Plain-English transparency</span><Link className="label" to="/">← Back</Link></div>
        <h1>Privacy &amp; <em>data handling.</em></h1>
        <div className="row intro"><p className="lead">How Interview Planner uses your résumé, self-description and job listing to prepare your interview plan.</p>
            <span className="chip">{disclosures.length} sections</span></div>
        <div className="reading">
            <nav className="paper" aria-label="Document index"><strong className="label">Document index</strong>
                {disclosures.map(([title], i)=><a key={title} href={"#item-"+i}>{String(i+1).padStart(2,"0")}. {title}</a>)}</nav>
            <div>{disclosures.map(([title, body],i)=><section id={"item-"+i} key={title} className={i===3?"butter":""}>
                <em>{String(i+1).padStart(2,"0")}</em><div><h2>{title}</h2><p>{body}</p>
                {i===3 && <>
                    {import.meta.env.PUBLIC_DEMO && <p>This free demo is for professional use by adults aged 18 or older in an <a className="inline" href="https://ai.google.dev/gemini-api/docs/available-regions">eligible region</a> outside the EEA, UK and Switzerland.</p>}
                    <a className="inline" href="https://ai.google.dev/gemini-api/terms">Gemini API terms ↗</a>
                </>}</div>
            </section>)}</div>
        </div>
    </main>
}

export function NotFound() {
    const { user } = useAuth()
    return <main className="loading-screen missing"><div className="paper stack">
        <div className="row"><span className="chip coral">Error 404 · Page not found</span><em aria-hidden="true">404</em></div>
        <h1>This page missed its <em>interview.</em></h1>
        <p>The link you followed may be outdated or the page may have moved. {user && "Your saved plans are still in your workspace."}</p>
        <div className="actions"><Link to="/" className="button primary-button">{user ? "Go to workspace" : "Home"}</Link>
            <Link className="button" to={user ? "/plans" : "/login"}>{user ? "My plans" : "Sign in"}</Link></div>
    </div></main>
}
