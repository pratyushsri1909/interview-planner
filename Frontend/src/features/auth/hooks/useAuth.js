import { createContext, useContext } from "react"
import { login, register, logout } from "../services/auth.api"

export const AuthContext = createContext()

export const useAuth = () => {
    const { user, setUser, loading, expired, setExpired } = useContext(AuthContext)

    const handleLogin = async fields => setUser((await login(fields)).user)
    const handleRegister = async fields => setUser((await register(fields)).user)
    const handleLogout = async () => {
        await logout()
        setExpired(false)
        setUser(null)
    }
    return { user, loading, expired, handleRegister, handleLogin, handleLogout }
}
