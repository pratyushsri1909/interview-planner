import Workspace from "./features/interview/pages/Workspace"
import { createBrowserRouter } from "react-router"
import Login from "./features/auth/pages/Login"
import Register from "./features/auth/pages/Register"
import Protected from "./features/auth/components/Protected"
import Home from "./features/interview/pages/Home"
import Interview from "./features/interview/pages/Interview"
import { Start, Privacy, NotFound } from "./PublicPages"
import { Layout } from "./Layout"

export const router = createBrowserRouter([{
    element: <Layout />,
    children: [
        { path: "/", element: <Start /> },
        { path: "/login", element: <Login /> },
        { path: "/register", element: <Register /> },
        { path: "/privacy", element: <Privacy /> },
        { path: "/new", element: <Protected><Home /></Protected> },
        { path: "/plans", element: <Protected><Workspace archive /></Protected> },
        { path: "/interview/:interviewId", element: <Protected><Interview /></Protected> },
        { path: "*", element: <NotFound /> }
    ]
}])
