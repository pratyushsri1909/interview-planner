import { useState } from "react"
import { Link } from "react-router"
import "./auth.form.scss"

export default function AuthForm({ register, busy, error, handleSubmit, setEmail, setPassword, setUsername }) {
    const [visible,setVisible] = useState(false)
    return <main className="auth-layout">
        <section>
            <div>
                <h1>{register ? <>Your next <em>chapter</em> begins here.</> : <>Return to <em>your</em> dossier.</>}</h1>
                <p>{register ? "Create a personal studio to prepare for interviews, review skill gaps and tailor résumés." : "Access your saved interview plans, daily study roadmaps and tailored résumé tools."}</p>
            </div>
            <figure>
                <img src={register ? "/studio.png" : "/journal.png"} alt="" />
                <figcaption className="label">{register?"Fig. 03 — New dossier":"Fig. 02 — Studio archive"}</figcaption>
            </figure>
            <span className="label">{register?"Email & password authentication":"Personal career preparation studio"}</span>
        </section>
        <div className="form-container stack">
            <span className="kicker">{register ? "Create account" : "Account sign in"}</span>
            <h2>{register ? <>Set up your <em>studio.</em></> : <>Welcome <em>back.</em></>}</h2>
            <p>{register ? "Create your account to build and save personalized interview plans." : "Sign in to revisit your plans and continue preparing."}</p>
            <form className="stack" onSubmit={handleSubmit}>
                {register && <div><label htmlFor="username">Username</label>
                    <input onChange={e => setUsername(e.target.value)} required minLength={2} maxLength={50} autoComplete="username" id="username" name="username" placeholder="Choose a username"/>
                    <small>Use 2–50 characters.</small></div>}
                <div><label htmlFor="email">Email address</label>
                    <input onChange={e => setEmail(e.target.value)} required maxLength={254} autoComplete="email" type="email" id="email" name="email" placeholder="you@example.com"/></div>
                <div><label htmlFor="password">Password</label>
                    <div className="password">
                        <input onChange={e => setPassword(e.target.value)} required minLength={register ? 8 : undefined}
                            autoComplete={register ? "new-password" : "current-password"} type={visible?"text":"password"} id="password" name="password" placeholder="Enter password"/>
                        <button type="button" className="label" aria-label={visible?"Hide password":"Show password"} onClick={()=>setVisible(!visible)}>
                            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                                <path d="M2 12Q12 -2 22 12Q12 26 2 12Z"/><circle cx="12" cy="12" r="3"/>
                                {visible && <path d="M3 3L21 21"/>}
                            </svg>
                        </button>
                    </div>
                    {register && <small>At least 8 characters, up to 72 bytes.</small>}</div>
                {error && <p role="alert">{error}</p>}
                <button disabled={busy} type="submit" className={"button primary-button"+(register?" orange":"")}>{busy ? "Please wait…" : register ? "Create account" : "Sign in"}</button>
            </form>
            <div className="row">{register ? "Already have an account?" : "New to Interview Planner?"}
                <Link className="inline label" to={register ? "/login" : "/register"}>{register ? "Sign in" : "Create account"}</Link></div>
        </div>
    </main>
}
