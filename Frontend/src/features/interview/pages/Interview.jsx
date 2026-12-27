import { Link, useSearchParams } from "react-router"
import { useInterview } from "../hooks/useInterview"
import { Loading } from "../../../Layout"
import Practice from "./Practice"
import Resume from "./Resume"
import "../style/interview.scss"

function Overview({ report, sections }) {
    const score=report.matchScore
    return <>
        <div className="overview">
            <article className="paper stack alignment">
                <span className="label">Estimated role alignment</span>
                <strong>{score}%</strong>
                <div><div className="scale"><div style={{width:score+"%"}}/></div>
                    <div className="row label"><span>0</span><span>50</span><span>100</span></div></div>
                <h2>{score>=80?"Strong match":score>=60?"Partial match":"More preparation recommended"}</h2>
                <p>Gemini compares your profile with the job requirements. This estimate can’t predict your hiring outcome.</p>
            </article>
            <div className="two">
                {sections.map(({id,title,description,color},i)=><Link className={"paper stack "+color} to={"?section="+id} key={id}>
                    <span className="row label">0{i+2} / {i<2?"Practice":i===2?"Assessment":"Journal"} <span>↗</span></span>
                    <h2>{title}</h2><p>{description}</p>
                </Link>)}
            </div>
        </div>
        {report.profileEvidence && report.jobEvidence && <section className="source-excerpts stack">
            <h2>Source evidence</h2>
            <div className="two">
                <div className="note"><h3 className="label accent">01. From your profile</h3><blockquote>“{report.profileEvidence}”</blockquote></div>
                <div className="note"><h3 className="label accent">02. From the job listing</h3><blockquote>“{report.jobEvidence}”</blockquote></div>
            </div>
        </section>}
    </>
}

function Skills({ gaps }) {
    return <section className="stack">
        <div className="row"><h2 className="display">What to <em>work on.</em></h2>
            <Link to="?section=roadmap" className="button primary-button">Open roadmap →</Link></div>
        <p>These requirements may need more evidence in your profile. Prepare examples for skills you already have.</p>
        {!gaps.length && <p className="note sage">No gaps identified. Use the roadmap to practice explaining your strengths.</p>}
        <div className="priorities">{["high","medium","low"].map((severity,i)=>{
            const group=gaps.filter(g=>g.severity===severity)
            const color=["coral","butter","sage"][i]
            return group.length ? <article className="paper stack" key={severity}>
                <h3 className="row label">0{i+1}. {severity} priority <span className={"chip "+color}>{group.length} {severity}</span></h3>
                <ul>{group.map((g,i)=><li className={color} key={i}>{g.skill}</li>)}</ul>
            </article> : null
        })}</div>
    </section>
}

function RoadMapDay({ day, index }) {
    return <article className="paper gap-row" id={"day-"+day.day} tabIndex="-1">
        <div className={["sage","","","lavender","coral","butter","sage"][index]}>
            <em>Day {String(day.day).padStart(2,"0")}</em>
        </div>
        <section><h3>{day.focus}</h3>
            <ol>{day.tasks.map((task,i)=><li key={i}>{task}</li>)}</ol>
        </section>
    </article>
}

function Roadmap({ days }) {
    return <section className="stack roadmap">
        <nav className="days sage" aria-label="Jump to day"><span>Use this schedule as a pacing guide.</span>{days.map(day=>
            <a key={day.day} href={"#day-"+day.day} className="label" aria-label={"Day "+day.day}>{String(day.day).padStart(2,"0")}</a>)}</nav>
        {days.map((day,i)=><RoadMapDay key={day.day} day={day} index={i}/>)}
    </section>
}

export default function Interview() {
    const { report, busy, loadError, error, loading, getResumePdf, progress } = useInterview()
    const [params] = useSearchParams()
    if (loadError) return <main className="loading-screen">
        <h1>Report <em>unavailable.</em></h1>
        <p role="alert">{loadError}</p><Link className="button" to="/plans">Back to plans</Link>
        <button className="text-button" onClick={()=>window.location.reload()}>Retry</button>
    </main>
    if (loading || !report) return <Loading>Loading your interview plan…</Loading>
    const {technicalQuestions,behavioralQuestions,skillGaps,preparationPlan}=report
    const sections=[
        {id:"technical",label:"Technical",title:technicalQuestions.length+" technical question"+(technicalQuestions.length===1?"":"s"),color:"butter",description:"Practice your answers and reveal interviewer intent."},
        {id:"behavioral",label:"Behavioral",title:behavioralQuestions.length+" behavioral question"+(behavioralQuestions.length===1?"":"s"),color:"lavender",description:"Structure your examples using the STAR method."},
        {id:"skills",label:"Skill gaps",title:skillGaps.length+(skillGaps.length===1?" skill":" skills")+" to review",color:"coral",description:"Prioritize the areas worth revisiting."},
        {id:"roadmap",label:"Roadmap",title:preparationPlan.length+"-day roadmap",color:"sage",description:"Plan each day around a focus and practical tasks."}
    ]
    const tabs=[{id:"overview",label:"Overview"},...sections,{id:"resume",label:"Résumé PDF"}]
    const active=tabs.find(tab=>tab.id===params.get("section"))?.id || "overview"
    const overview=active==="overview"
    const journal=active==="roadmap"
    const counts=[null,technicalQuestions.length,behavioralQuestions.length,skillGaps.length]
    const navigation=<nav className="interview-nav" aria-label="Interview sections">
        {tabs.map((item,i)=><Link className="label" to={"?section="+item.id} key={item.id}
            aria-current={item.id===active?"page":undefined}>0{i+1}. {item.label}{counts[i]!=null && " ("+counts[i]+")"}</Link>)}
    </nav>
    return <main className="wrap page stack interview-page">
        <div className="row label breadcrumb">
            <Link className="back-link" to={overview?"/":"?section=overview"}>← {overview?"Back to workspace":"Back to report"}</Link>
            {overview ? <span><span className="chip butter">Interview dossier</span> Created {new Date(report.createdAt).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}</span>
                : <span>{journal && <span className="chip sage">Preparation journal</span>} {report.title}</span>}
        </div>
        {(overview || journal) && <div className="row report-title">
            <h1>{overview ? report.title : <>{preparationPlan.length===7?"Seven-day":preparationPlan.length+"-day"} <em>Preparation Plan.</em></>}</h1>
            <Link className="button primary-button" to="?section=resume">Prepare résumé PDF ↓</Link>
        </div>}
        {(overview || journal) && navigation}
        {overview && <Overview report={report} sections={sections}/>}
        {active==="technical" && <Practice key="technical" items={technicalQuestions}/>}
        {active==="behavioral" && <Practice key="behavioral" behavioral items={behavioralQuestions}/>}
        {active==="skills" && <Skills gaps={skillGaps}/>}
        {active==="roadmap" && <Roadmap days={preparationPlan}/>}
        {active==="resume" && <Resume key={report._id} report={report} getResumePdf={getResumePdf} busy={busy} error={error} progress={progress}/>}
        {!overview && !journal && navigation}
    </main>
}
