import { useEffect, useRef, useState } from "react"
import { Link } from "react-router"

function Guidance({ item }) {
    return <div className="guidance stack">
        <div><h3>01. What the interviewer is assessing</h3><p>{item.intention}</p></div>
        <div><h3>02. How to approach your answer</h3><p>{item.answer}</p></div>
        <small>Use examples you can verify. If you haven’t done something, explain how you would approach it.</small>
    </div>
}

function QuestionCard({ item, index }) {
    const [open, setOpen] = useState(false)
    return <article className="paper">
        <button aria-expanded={open} className="q-card__header" onClick={()=>setOpen(!open)}>
            <em>Q{index+1}</em><span>{item.question}</span><span>{open?"−":"+"}</span>
        </button>
        {open && <Guidance item={item}/>}
    </article>
}

function Star() {
    return <aside className="note lavender stack star">
        <span className="label">Framework reference</span><h2>The <em>STAR</em> method</h2>
        <p><strong>S — Situation</strong><br/>Set the context for a specific example.</p>
        <p><strong>T — Task</strong><br/>What were you responsible for?</p>
        <p><strong>A — Action</strong><br/>Explain your decisions and actions.</p>
        <p><strong>R — Result</strong><br/>Describe the outcome and what you learned.</p>
    </aside>
}

export default function Practice({ items, behavioral }) {
    const [list,setList] = useState(false)
    const [index,setIndex] = useState(0)
    const [open,setOpen] = useState(false)
    const item = items[index]
    const flash = useRef(null)

    function change(next) {
        setOpen(false)
        setIndex(next)
        if (flash.current && flash.current.getBoundingClientRect().top < 65) {
            flash.current.scrollIntoView({block:"start"})
        }
    }

    useEffect(()=>{
        if (list || !items.length) return
        function onKey(e) {
            if (e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.target.closest("nav,header,input,textarea,select")) return
            if (e.key==="ArrowRight" && index<items.length-1) change(index+1)
            if (e.key==="ArrowLeft" && index>0) change(index-1)
        }
        window.addEventListener("keydown",onKey)
        return ()=>window.removeEventListener("keydown",onKey)
    },[list,index,items.length])

    if (!item) return <p>No questions are available in this report.</p>
    return <section className="stack practice">
        <div className="row section-title"><h2 className="display">{behavioral ? <>Behavioral <em>stories.</em></> : <>Technical <em>practice.</em></>}</h2>
            <div className="actions modes">
                <button className="button" aria-pressed={!list} onClick={()=>setList(false)}>Flashcards</button>
                <button className="button" aria-pressed={list} onClick={()=>{setList(true);setOpen(false)}}>List view</button>
            </div>
        </div>
        <div className={behavioral?"behavioral":"technical"}>
            {list ? <div className="stack">{items.map((q,i)=><QuestionCard item={q} index={i} key={i}/>)}</div> :
            <div className="stack">
                <div className="row label"><span aria-live="polite">Question {index+1} / {items.length}</span>{items.length>1 && <span className="key-hint">Use ← / → to navigate</span>}</div>
                <article className="paper flash" ref={flash}>
                    <div className="stack">
                        <div className="row prompt">
                            <span className={"chip "+(behavioral?"lavender":"butter")}>{behavioral?"Behavioral":"Technical"} prompt</span>
                            <em aria-hidden="true">{String(index+1).padStart(2,"0")}</em>
                        </div>
                        <h3 aria-live="polite">“{item.question}”</h3>
                        <button className="button primary-button reveal" aria-expanded={open} onClick={()=>setOpen(!open)}>
                            {open?"Hide guidance −":"Reveal guidance +"}</button>
                    </div>
                    {open && <Guidance item={item}/>}
                </article>
                <div className="row">
                    <button className="button prev" disabled={!index} onClick={()=>change(index-1)}>← Previous</button>
                    {index<items.length-1 ? <button className="button primary-button next" onClick={()=>change(index+1)}>Next →</button>
                        : <Link className="button primary-button" to={behavioral?"?section=skills":"?section=behavioral"}>{behavioral?"Skill gaps":"Behavioral"} →</Link>}
                </div>
            </div>}
            {behavioral && <Star/>}
        </div>
    </section>
}
