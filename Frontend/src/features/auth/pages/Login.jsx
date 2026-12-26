import AuthForm from "../AuthForm"
import {useState} from 'react'
import { Navigate, useLocation } from 'react-router'

import { useAuth } from '../hooks/useAuth'

const Login = () => {

    const { loading, user, handleLogin } = useAuth()
    const { state } = useLocation()
    const [error, setError] = useState(state?.expired ? "Your session expired. Sign in to continue." : "")
    const [busy, setBusy] = useState(false)

    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")

    const handleSubmit = async (e) => {
        e.preventDefault()
        setBusy(true)
        setError("")
        try {
            await handleLogin({ email, password })
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    if (loading) return null
    if (user) return <Navigate to={state?.returnTo?.startsWith("/") && !state.returnTo.startsWith("//") ? state.returnTo : "/"} replace />
    return <AuthForm busy={busy} error={error} handleSubmit={handleSubmit}
        setEmail={setEmail} setPassword={setPassword} />
}

export default Login
