import { useState } from "react"
import { Link } from "react-router"
import { useAuth } from "../../auth/hooks/useAuth"
import { useInterview } from "../hooks/useInterview"
import { pendingKey } from "../services/jobs"
import { Loading } from "../../../Layout"
import "../style/home.scss"

function FirstPlan({ username }) {
    return <main className="wrap page empty-plans">
        <section className="split welcome">
            <div className="stack">
                <span className="chip butter">Welcome, {username} · Studio desk</span>
                <h1>Let’s build <em>your first</em> interview plan.</h1>
                <p className="lead">Bring a target job description and a résumé or written self-description. We’ll compare your experience with the role to build your plan.</p>
                <div className="actions"><Link className="button primary-button" to="/new">Create your first interview plan ↗</Link>
                    <Link className="button" to="/privacy">Privacy &amp; data</Link></div>
            </div>
            <div className="paper desk">
                <div className="row label">Studio desk · Getting started <span>Fig. 04</span></div>
                <div className="documents" aria-hidden="true"><span>Résumé.pdf</span><span>Role brief</span><span>Study notebook</span></div>
                <p>Start with a job description and <strong>either</strong> a PDF or DOCX résumé <strong>or</strong> a self-description.</p>
            </div>
        </section>
        <h2>What every interview plan includes</h2>
        <div className="inclusions">
            <div className="note butter"><em>01.</em><h3>Match &amp; skill gaps</h3><p>See an estimated match and which skills to review first.</p></div>
            <div className="note lavender"><em>02.</em><h3>10 custom questions</h3><p>Practice technical and behavioral questions with guidance.</p></div>
            <div className="note sage"><em>03.</em><h3>7-day roadmap</h3><p>Follow a daily focus and tasks to help you prepare.</p></div>
            <div className="note"><em>04.</em><h3>Tailored résumé PDF</h3><p>Prepare a résumé for the role or export a standard copy.</p></div>
        </div>
    </main>
}

function formatDate(plan) {
    return new Date(plan.createdAt).toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" })
}

function Latest({ plan, total, name, stats }) {
    const url = "/interview/" + plan._id
    return <section className="split welcome">
        <div className="stack">
            <span className="kicker">Career Studio · {total} saved {total===1?"plan":"plans"}</span>
            <h1>Welcome back, <em>{name}.</em></h1>
            <p className="lead">Your latest interview plan for <strong>{plan.title}</strong> is ready to review.</p>
            <div className="actions"><Link to={url} className="button primary-button">Open latest plan ↗</Link>
                <Link className="button" to="/new">+ Create new plan</Link></div>
        </div>
        <div className="paper stack latest">
            <div className="row label"><span className="accent">Latest dossier · {formatDate(plan)}</span><span className="chip butter">{plan.matchScore}% match</span></div>
            <h2>{plan.title}</h2>
            {stats && <div className="three shortcuts">
                <Link to={url+"?section=technical"} className="lavender">Questions<strong>{stats.questions}</strong></Link>
                <Link to={url+"?section=skills"} className="coral">Skill gaps<strong>{stats.gaps}</strong></Link>
                <Link to={url+"?section=roadmap"} className="sage">Study days<strong>{stats.days}</strong></Link>
            </div>}
            <Link className="button primary-button mobile-plan" to={url}>Open latest plan ↗</Link>
            <div className="row label"><Link to={url+"?section=roadmap"}>View roadmap ↗</Link><Link className="accent" to={url+"?section=resume"}>Résumé PDF ↓</Link></div>
        </div>
    </section>
}

export default function Workspace({ archive=false }) {
    const { reports, latestStats, loading, loadError } = useInterview()
    const { user } = useAuth()
    const [query,setQuery] = useState("")
    const [sort,setSort] = useState("new")
    if (loading) return <Loading>Loading saved plans…</Loading>
    if (loadError) return <main className="loading-screen"><p role="alert">{loadError}</p>
        <button className="button" onClick={()=>window.location.reload()}>Retry</button></main>
    const pending = pendingKey(user.id)
    if (!reports.length && !archive && !pending) return <FirstPlan username={user.username}/>
    const shown = archive ? reports.filter(plan=>plan.title.toLowerCase().includes(query.trim().toLowerCase()))
        .sort((a,b)=>sort==="match" ? b.matchScore-a.matchScore : sort==="role" ? a.title.localeCompare(b.title)
            : sort==="old" ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt))
        : reports.slice(0,3)
    return <main className={"wrap page stack "+(archive?"archive":"workspace")}>
        {pending && <Link className="note butter inline" to="/new">Check your recent plan request ↗</Link>}
        {archive ? <>
            <span className="kicker">Saved archive · {reports.length} {reports.length===1?"plan":"plans"}</span>
            <div className="row"><h1>My interview <em>plans.</em></h1><Link className="button primary-button" to="/new">+ Create new plan</Link></div>
            {!!reports.length && <div className="actions filters">
                <input type="search" aria-label="Search plans by role" placeholder="Search interview plans by role" value={query} onChange={e=>setQuery(e.target.value)}/>
                <label className="label" htmlFor="sort">Sort by</label>
                <select id="sort" aria-label="Sort plans" value={sort} onChange={e=>setSort(e.target.value)}>
                    <option value="new">Newest first</option><option value="old">Oldest first</option>
                    <option value="match">Highest match</option><option value="role">Role A–Z</option>
                </select>
            </div>}
        </> : <>
            {reports.length > 0 && <Latest plan={reports[0]} total={reports.length} name={user.username} stats={latestStats}/>}
            <div className="row"><h2>Your interview archive</h2><Link className="label inline" to="/plans">View all ↗</Link></div>
        </>}
        {shown.length ? <ol className="plan-list">{shown.map((plan,i)=><li key={plan._id} className="report-item">
            <Link to={"/interview/"+plan._id}>
                <em>{String(i+1).padStart(2,"0")}</em>
                <div><h3>{plan.title}</h3><span className="label muted">{archive && "Created "}{formatDate(plan)}</span></div>
                {archive ? <span className="label"><em>{plan.matchScore}%</em> Est. match</span>
                    : <span className={"label score "+(plan.matchScore>=80?"sage":plan.matchScore>=60?"butter":"coral")}>{plan.matchScore}%</span>}
                <span className={archive?"button":"label"}>{archive?"Open plan":"Open"} ↗</span>
            </Link>
        </li>)}</ol> : <div className="paper stack" role="status">
            <h2>{reports.length ? "No roles match your search." : "No saved plans yet."}</h2>
            {reports.length ? <button className="button" onClick={()=>setQuery("")}>Clear search</button> : <Link to="/new">Create your first plan →</Link>}
        </div>}
    </main>
}
