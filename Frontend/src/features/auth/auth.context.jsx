import { useEffect, useState } from "react"
import { AuthContext } from "./hooks/useAuth"
import { getMe } from "./services/auth.api"

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)
    const [expired, setExpired] = useState(false)
    const [sessionError, setSessionError] = useState("")

    useEffect(() => {
        let active = true
        const expire = () => { setExpired(true); setUser(null) }
        window.addEventListener("session-expired", expire)
        getMe()
            .then(account => { if (active) setUser(account) })
            .catch(error => { if (active) setSessionError(error.message) })
            .finally(() => { if (active) setLoading(false) })
        return () => {
            active = false
            window.removeEventListener("session-expired", expire)
        }
    }, [])

    if (sessionError) return (
        <main className="loading-screen">
            <p role="alert">{sessionError}</p>
            <button className="button primary-button" onClick={() => window.location.reload()}>Retry</button>
        </main>
    )

    return (
        <AuthContext.Provider value={{ user, setUser, loading, expired, setExpired }}>
            {children}
        </AuthContext.Provider>
    )
}
