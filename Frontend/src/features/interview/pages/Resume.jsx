import { useEffect, useRef, useState } from "react"
import FreeTierNotice from "../components/FreeTierNotice"
import { useAuth } from "../../auth/hooks/useAuth"
import { pendingKey } from "../services/jobs"

function Reader({ content }) {
    return <article className="resume-reader" aria-label="Résumé text preview">
        {content.lines ? content.lines.map((line,i)=><p key={i}>{line}</p>) : <>
            <h3>{content.heading}</h3>
            {content.contact && <p>{content.contact}</p>}
            {content.sections.map((section,i)=><section key={i}>
                <h4 className="label accent">{String(i+1).padStart(2,"0")}. {section.title}</h4>
                {section.lines.map((line,n)=><p key={n}>{line}</p>)}
            </section>)}
        </>}
    </article>
}

function Preview({ url, file, report, fallback }) {
    const [started,setStarted] = useState(false)
    const status = useRef(null)
    useEffect(()=>{ status.current?.focus() }, [])
    const mode = file.standard ? "Standard" : "Tailored"
    const filename = (file.standard?"standard_":"")+"resume_"+report._id+".pdf"
    return <div className="stack paper preview-frame">
        <div className="row label"><span className={"chip "+(fallback?"butter":"sage")}>{mode} PDF preview</span>
            <a href={url} className="inline" target="_blank" rel="noreferrer">Open preview ↗</a></div>
        <div role="status" tabIndex="-1" ref={status} className={"note "+(fallback?"butter":"sage")}>
            {fallback && (file.reason === "quota" ? "Gemini quota reached. Try tailoring again later. " :
                file.reason === "timeout" ? "Gemini took too long to respond. Try tailoring again later. " : "AI tailoring was unavailable. ")}
            {file.standard ? "Your standard PDF uses your saved "+(report.resume?"résumé text":"self-description")+"." : "Tailored PDF ready for review."}
            {started && <strong> Download started.</strong>}
        </div>
        {url && <>
            <div className="actions">
                <a href={url} className="button primary-button download" download={filename} onClick={()=>setStarted(true)}>Download {mode} PDF ↓</a>
            </div>
            <Reader content={file.preview}/>
            <details>
                <summary>Check PDF formatting</summary>
                <iframe title={mode+" résumé PDF preview"} src={url}/>
            </details>
        </>}
    </div>
}

export default function Resume({ report, busy, error, getResumePdf, progress }) {
    const { user } = useAuth()
    const pending = Boolean(pendingKey(user.id, report._id))
    const [result,setResult] = useState(null)
    const [standardOnly,setStandardOnly] = useState(false)
    const [confirmed,setConfirmed] = useState(false)
    const needsConfirmation = import.meta.env.PUBLIC_DEMO && !confirmed

    const preview = useRef(null)
    useEffect(() => {
        preview.current = { url: null }
        return () => {
            if (preview.current.url) URL.revokeObjectURL(preview.current.url)
            preview.current = null
        }
    }, [])

    async function prepare(standard) {
        if (!standard && !pending && needsConfirmation) return
        setStandardOnly(standard)
        const file = await getResumePdf(standard, pending && !standard)
        if (file && preview.current) {
            if (preview.current.url) URL.revokeObjectURL(preview.current.url)
            preview.current.url = URL.createObjectURL(file.pdf)
            setResult({ file, fallback: file.standard && !standard, url: preview.current.url + "#toolbar=0&view=FitH" })
        }
    }

    return <section className="stack">
        <div className="row section-title">
            <h2 className="display">{result?.file.standard?"Standard":"Job-tailored"} <em>Résumé Edition.</em></h2>
            <button className="button primary-button tailor" disabled={busy || (!pending && needsConfirmation)} onClick={()=>prepare(false)}>{pending?"Resume export":result?"Regenerate tailored PDF":"Generate tailored PDF"}</button>
        </div>
        {!pending && <FreeTierNotice checked={confirmed} onChange={setConfirmed}/>}
        <div className="export-grid">
            <div className="stack">
                {busy && <div className="paper stack" role="status">
                    <h3>{standardOnly?"Formatting your PDF…":"Tailoring your résumé…"}</h3><div className="loader"/>
                    <p>{progress}</p>
                </div>}
                {error && <div role="alert" className="stack">
                    <h3>Couldn’t generate the PDF.</h3>
                    <p>{error} Your interview plan remains saved. {result && "The preview below is your previous export."}</p>
                    <button className="button" onClick={()=>prepare(standardOnly)}>Try again</button>
                </div>}
                {result ? <Preview key={result.url} url={result.url} file={result.file} report={report} fallback={result.fallback}/> :
                    !busy && !error && <div className="paper stack">
                        <span className="kicker">Résumé PDF</span>
                        <h2>Ready to tailor your résumé?</h2>
                        <p>Gemini selects and orders text from your saved profile using the job description. Review the generated PDF for accuracy, missing context and formatting.</p>
                    </div>}
            </div>
            <aside className="stack">
                <div className="paper stack">
                    <h3 className="label accent">What tailoring includes</h3>
                    <p>Gemini picks relevant lines from your saved profile and arranges them by section for this job.</p>
                    <p>Only tailor a plan with de-identified inputs. If your saved plan contains personal or confidential details, use the standard PDF below.</p>
                </div>
                <div className="note butter stack"><h3 className="label">Standard edition</h3>
                    <p>Format your saved {report.resume?"résumé text":"self-description"} in its original order without sending a new request to Gemini.</p>
                    <button className="button standard" disabled={busy} onClick={()=>prepare(true)}>Prepare standard PDF</button>
                </div>
                <small>Download any version you want to keep. PDFs aren’t stored with your plan.</small>
            </aside>
        </div>
    </section>
}
