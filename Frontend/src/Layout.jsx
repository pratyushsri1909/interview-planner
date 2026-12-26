import { useEffect, useRef, useState } from "react"
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router"
import { useAuth } from "./features/auth/hooks/useAuth"

export function Loading({ children }) {
    return <main role="status" className="loading-screen"><p className="label">{children}</p><div className="loader" /></main>
}

function Header({ user, path }) {
    const { handleLogout } = useAuth()
    const navigate = useNavigate()
    const [menu, setMenu] = useState(false)
    const [error, setError] = useState("")
    const [busy, setBusy] = useState(false)
    const toggle = useRef()
    const authPage = ["/login", "/register"].includes(path)

    async function logout() {
        setBusy(true)
        try {
            await handleLogout()
            navigate("/login", { replace: true })
        } catch (e) {
            setBusy(false)
            setError(e.message)
        }
    }

    return <header className={authPage?"masthead auth-header":"masthead"} onKeyDown={e => {
        if (e.key === "Escape" && menu) { setMenu(false); toggle.current.focus() }
    }}>
        <div className="wrap mast">
            <Link to="/" className="brand"><img width="28" height="28" src="/mark.svg" alt="" />Interview Planner</Link>
            {authPage ? <span className="label accent">{path === "/login" ? "Studio access" : "New membership"}</span> : <>
                <button ref={toggle} className="menu-toggle" aria-expanded={menu} aria-controls="main-nav"
                    aria-label={menu?"Close menu":"Open menu"} onClick={() => setMenu(!menu)}>{menu ? "×" : "☰"}</button>
                <nav id="main-nav" aria-label="Main" className={menu ? "expanded" : ""}
                    onClick={e => { if (e.target.closest("a")) setMenu(false) }}>
                    {user ? <>
                        <div className="links">
                            <NavLink to="/">01. Workspace</NavLink>
                            <NavLink to="/new">02. New Plan</NavLink>
                            <NavLink className={path.startsWith("/interview/")?"active":undefined} to="/plans">03. My Plans</NavLink>
                        </div>
                        <div className="actions account-bar">
                            <span className="name"><b>{user.username.slice(0,2)}</b><span>{user.username}</span></span>
                            <button className="text-button" disabled={busy} onClick={logout}>Log out</button>
                        </div>
                    </> : <>
                        <div className="links">
                            <Link to="/#features">Features</Link><Link to="/#how-it-works">How it works</Link>
                            <Link to="/#faq">FAQ</Link>
                        </div>
                        <div className="actions"><Link to="/login">Sign in</Link>
                            <Link className="button primary-button" to="/register">Get started</Link></div>
                    </>}
                </nav>
            </>}
        </div>
        {error && <p className="wrap" role="alert">{error}</p>}
    </header>
}

export function Layout() {
    const { user, loading } = useAuth()
    const { pathname, hash, search } = useLocation()
    useEffect(() => {
        const target = hash && document.getElementById(hash.slice(1))
        if (target) target.scrollIntoView()
        else window.scrollTo(0, 0)
    }, [pathname, hash, search, loading])
    if (loading) return <Loading>Checking your session…</Loading>
    return <>
        <a className="skip" href="#main">Skip to content</a>
        <Header user={user} path={pathname} key={pathname+search}/>
        <div id="main" tabIndex="-1"><Outlet /></div>
        <footer className="wrap row label">
            <Link to="/">Interview Planner</Link>
            <div className="actions">
                <Link to="/privacy">Privacy &amp; Data</Link>
                {user ? <Link to="/plans">My Plans</Link> : <Link to="/login">Sign in</Link>}
            </div>
        </footer>
    </>
}
