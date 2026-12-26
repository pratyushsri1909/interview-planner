import { useAuth } from "../hooks/useAuth"
import { Navigate, useLocation } from "react-router"

export default function Protected({ children }) {
    const { user, expired } = useAuth()
    const { pathname, search } = useLocation()
    if (!user) return <Navigate to="/login" state={{ returnTo: pathname + search, expired }} replace />
    return children
}
