import { useEffect, useRef, useState } from "react"
import { Link, useNavigate } from "react-router"
import { useInterview } from "../hooks/useInterview"
import "../style/home.scss"
import FreeTierNotice from "../components/FreeTierNotice"
import { useAuth } from "../../auth/hooks/useAuth"
import { pendingKey } from "../services/jobs"

const fieldNames = { resume: "Résumé", selfDescription: "Self-description", jobDescription: "Job description" }

function Analysis({ progress, reviewing }) {
    useEffect(() => { window.scrollTo(0, 0) }, [])
    if (reviewing) return <main className="wrap page stack" role="status">
        <h1>Checking <em>your</em> text.</h1>
        <p>{progress}</p><div className="loader"/>
        <p>This check runs on the app server. Nothing is sent to Gemini or saved in My Plans.</p>
    </main>
    return <main className="wrap page split welcome analysis" role="status">
        <div className="stack">
            <span className="chip butter">Google Gemini · Analysis in progress</span>
            <h1>Preparing <em>your</em> interview plan.</h1>
            <p>Stay here until your request is accepted. After that, you can come back through My Plans, even if you close this tab.</p>
            <div className="loader"/>
            <span className="label accent">{progress}</span>
            <p className="muted">Your report includes an estimated match, practice questions, skills to review and a seven-day preparation roadmap.</p>
        </div>
        <div className="paper desk"><div className="row label"><span className="accent">Studio synthesis</span>Your experience + target role</div>
            <div className="documents" aria-hidden="true"><span>Profile</span><span>Job brief</span><span>Interview report</span></div>
        </div>
    </main>
}

export default function Home() {
    const { busy, error, setError, generateReport, progress } = useInterview({ history:false })
    const { user } = useAuth()
    const [restore] = useState(() => Boolean(pendingKey(user.id)))
    const [jobDescription,setJobDescription] = useState("")
    const [selfDescription,setSelfDescription] = useState("")
    const [resumeFile,setResumeFile] = useState(null)
    const [resumeText,setResumeText] = useState("")
    const [review,setReview] = useState(null)
    const [reviewing,setReviewing] = useState(false)
    const [fileError,setFileError] = useState("")
    const [validate,setValidate] = useState(false)
    const [confirmed,setConfirmed] = useState(false)
    const active = useRef(false)
    useEffect(() => {
        active.current = true
        return () => { active.current = false }
    }, [])
    const jobField = useRef(null)
    const profileField = useRef(null)
    const navigate = useNavigate()
    useEffect(() => {
        if (!restore) return
        const timer = setTimeout(async () => {
            const data = await generateReport()
            if (data && active.current) navigate("/interview/" + data._id, { replace: true })
        }, 0)
        return () => clearTimeout(timer)
    }, [restore, generateReport, navigate])
    const hasProfile = Boolean(resumeFile || resumeText.trim() || selfDescription.trim())
    const hasJob = Boolean(jobDescription.trim())

    function selectFile(file) {
        setError("")
        setFileError("")
        setConfirmed(false)
        setReview(null)
        setResumeText("")
        if (file && (!/\.(pdf|docx)$/i.test(file.name) || !file.size || file.size > 5 * 1024 * 1024)) {
            setResumeFile(null)
            return setFileError("Choose a non-empty PDF or DOCX up to 5 MB. The file was not attached.")
        }
        setResumeFile(file)
    }

    async function submitProfile(reviewOnly) {
        setReviewing(reviewOnly)
        const data = await generateReport({ jobDescription, selfDescription, resumeFile, resumeText }, reviewOnly)
        if (!active.current) return
        if (data?.review) {
            const { cleaned, removed } = data.review
            setReview({ removed, hasResume: Boolean(resumeFile || resumeText || review?.hasResume) })
            setResumeFile(null)
            setResumeText(cleaned.resume)
            setSelfDescription(cleaned.selfDescription)
            setJobDescription(cleaned.jobDescription)
            setConfirmed(false)
            setFileError("")
            setValidate(!reviewOnly)
        } else if (data?._id) navigate("/interview/" + data._id)
    }

    async function handleGenerateReport(e) {
        e.preventDefault()
        if (busy) return
        setValidate(true)
        if (!hasJob) return jobField.current.focus()
        if (!hasProfile) return profileField.current.focus()
        if (import.meta.env.PUBLIC_DEMO && !confirmed) {
            e.currentTarget.querySelector('input[type="checkbox"][required]')?.reportValidity()
            return
        }
        await submitProfile(false)
    }

    const feedback = useRef(null)
    useEffect(() => { if (error || review) feedback.current?.focus() }, [error, review])
    if (busy) return <Analysis progress={progress} reviewing={reviewing}/>
    if (pendingKey(user.id)) return <main className="wrap page stack new-plan">
        <div className="paper stack">
            <h1>Check your <em>existing</em> request.</h1>
            {error && <p role="alert" ref={feedback} tabIndex="-1">{error}</p>}
            <p>Reconnect to check progress without submitting your profile again.</p>
            <div className="actions">
                <button className="button primary-button" onClick={async () => {
                    const data = await generateReport()
                    if (data && active.current) navigate("/interview/" + data._id)
                }}>Reconnect</button>
                <Link className="inline" to="/plans">Check saved plans ↗</Link>
            </div>
        </div>
    </main>
    return <main className="wrap page stack new-plan">
        <div className="row brief-head">
            <div><span className="kicker">02. New interview dossier</span>
                <h1>Prepare <em>your</em> brief.</h1></div>
            <div className="actions label" role="status">
                <span className={"chip "+(hasProfile?"sage":validate?"coral":"butter")}>{hasProfile?"✓ Profile provided":"1. Add your profile"}</span>
                <span className={"chip "+(hasJob?"sage":validate?"coral":"butter")}>{hasJob?"✓ Job description provided":"2. Add the job description"}</span>
            </div>
        </div>
        <form className="stack" noValidate onSubmit={handleGenerateReport}>
            {review && !error && <div className="note butter stack contact-review" role="status" ref={feedback} tabIndex="-1">
                <h2>Review before sending</h2>
                {Object.keys(review.removed).length ? <>
                    <p>We removed these possible contact details from the editable copy below.</p>
                    <ul>{Object.entries(review.removed).map(([key,types]) =>
                        <li key={key}><strong>{fieldNames[key]}</strong> · {types.join(", ")}</li>)}</ul>
                </> : <p>No common contact details detected.</p>}
                <p>Nothing has been sent to Gemini. Check for names, private details and any missing experience, then generate your plan. Your original file is unchanged.</p>
            </div>}
            {validate && (!hasJob || !hasProfile) && <div className="validation-summary" role="alert">
                <strong>We need two inputs to create a plan.</strong>
                <p>Include a target job description and either a résumé or a self-description.</p>
            </div>}
            {error && <div role="alert" className="paper recovery stack" ref={feedback} tabIndex="-1">
                <span className="label accent">{reviewing?"Text review":"Analysis interrupted"}</span>
                <h2>{reviewing?"We couldn’t check your text.":"We couldn’t finish your plan."}</h2>
                <p>{error}</p>
                <p>{hasProfile && hasJob ? "Your inputs are still on this page. You can review them below or retry." : "Check your saved plans or enter your details again below."}</p>
                <div className="actions">
                    {reviewing ? <button type="button" className="button primary-button" onClick={()=>submitProfile(true)}>Retry text review</button>
                        : hasProfile && hasJob && <button type="submit" className="button primary-button">Retry analysis</button>}
                    <button type="button" className="button" onClick={()=>{setError("");profileField.current.focus()}}>Edit inputs</button>
                    <Link className="inline" to="/plans" target="_blank">Check saved plans ↗</Link>
                </div>
            </div>}
            <div className="two brief">
                <section className="paper stack">
                    <div className="row"><h2><em>01.</em> Your experience</h2><span className="chip">Résumé or profile</span></div>
                    {review?.hasResume ? <div className="stack">
                        <div className="row label"><label htmlFor="resumeText">Editable résumé text</label><span>{resumeText.length} / 50000</span></div>
                        <textarea id="resumeText" maxLength={50000} value={resumeText}
                            onChange={e=>{setResumeText(e.target.value);setError("");setConfirmed(false)}}/>
                        <button className="text-button" type="button" onClick={()=>selectFile(null)}>Discard résumé text and choose another file</button>
                    </div> : <>
                    <p>Upload a résumé or describe your experience. Remove names and confidential information. You can check for contact details before sending anything to Gemini.</p>
                    <div className="upload-section">
                        <label className="dropzone" onDragOver={e=>e.preventDefault()} onDrop={e=>{
                            e.preventDefault()
                            if (e.dataTransfer.files.length!==1) {
                                selectFile(null)
                                return setFileError("Drop one resume at a time. No resume is selected.")
                            }
                            selectFile(e.dataTransfer.files[0])
                        }}>
                            <input type="file" name="resume" id="resume" accept=".pdf,.docx" aria-label="Upload resume" onChange={e=>{
                                if (e.target.files[0]) selectFile(e.target.files[0])
                                e.target.value=""
                            }}/>
                            <svg width="34" height="40" viewBox="0 0 24 28" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                                <path d="M3 2H14L21 9V26H3Z M14 2V9H21 M12 22V12 M8 16L12 12L16 16"/>
                            </svg>
                            <strong>Click to upload or drag &amp; drop</strong>
                            <small>PDF or DOCX up to 5 MB · PDF limit of 20 pages</small>
                            <span className="button">{resumeFile?"Replace file":"Select résumé file"} ↑</span>
                        </label>
                        {resumeFile && <div className="row sage attachment">
                            <span>✓ {resumeFile.name} ({Math.ceil(resumeFile.size/1024)} KB)</span>
                            <button type="button" className="text-button" onClick={()=>selectFile(null)}>Remove resume</button>
                        </div>}
                        {fileError && <p role="alert">{fileError} You can use the text field below.</p>}
                    </div>
                    </>}
                    <div className="row label"><label htmlFor="selfDescription">Self-description or extra context</label><span>{selfDescription.length} / 5000</span></div>
                    <textarea ref={profileField} id="selfDescription" maxLength={5000} value={selfDescription}
                        aria-invalid={validate&&!hasProfile} placeholder="Describe your experience, key skills and projects."
                        onChange={e=>{setSelfDescription(e.target.value);setError("")}} />
                    {validate&&!hasProfile && <p role="alert">Add a resume or self-description.</p>}
                </section>
                <section className="paper stack">
                    <div className="row"><h2><em>02.</em> Target job description</h2><span className="chip butter">Required</span></div>
                    <p>Your résumé describes your background. The job description tells us which role to prepare for.</p>
                    <div className="row label"><label htmlFor="jobDescription">Job description · Required</label><span>{jobDescription.length} / 5000</span></div>
                    <textarea ref={jobField} id="jobDescription" required maxLength={5000} value={jobDescription}
                        aria-invalid={validate&&!hasJob} placeholder="Paste the job title, responsibilities and required skills from the listing."
                        onChange={e=>{setJobDescription(e.target.value);setError("")}}/>
                    {validate&&!hasJob && <p role="alert">Enter your target job description. It’s required even with a résumé.</p>}
                    <p className="note muted">Google Gemini receives your profile text and job description. Use only non-personal, non-confidential text. Both inputs are saved with your report. <Link className="inline" to="/privacy" target="_blank">Privacy &amp; data ↗</Link></p>
                    <button type="button" className="button review-btn" disabled={!hasProfile && !hasJob}
                        onClick={()=>submitProfile(true)}>{review?"Check text again":"Review and remove contact details"}</button>
                    <FreeTierNotice checked={confirmed} onChange={setConfirmed}/>
                    <div className="row"><span className="label">Saved to My Plans</span>
                        <button className="button primary-button generate-btn" type="submit">{error && !reviewing?"Try again":"Generate my interview plan"} ↗</button></div>
                </section>
            </div>
        </form>
    </main>
}
