import AuthForm from "../AuthForm"
import {useState} from 'react'
import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../hooks/useAuth'

const Register = () => {

    const { state } = useLocation()
    const [error, setError] = useState(state?.expired ? "Your session expired. Sign in to continue." : "")
    const [busy, setBusy] = useState(false)
    const [ username, setUsername ] = useState("")
    const [ email, setEmail ] = useState("")
    const [ password, setPassword ] = useState("")

    const { loading, user, handleRegister } = useAuth()

    const handleSubmit = async (e) => {
        e.preventDefault()
        setBusy(true)
        setError("")
        try {
            await handleRegister({ username, email, password })
        } catch (err) {
            setError(err.message)
        } finally {
            setBusy(false)
        }
    }

    if (loading) return null
    if (user) return <Navigate to={state?.returnTo?.startsWith("/") && !state.returnTo.startsWith("//") ? state.returnTo : "/"} replace />
    return <AuthForm busy={busy} error={error} handleSubmit={handleSubmit}
        setEmail={setEmail} setPassword={setPassword} register setUsername={setUsername} />
}

export default Register
