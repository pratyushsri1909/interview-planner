import { RouterProvider } from "react-router"
import { router } from "./app.routes.jsx"
import { AuthProvider } from "./features/auth/auth.context.jsx"
import { InterviewProvider } from "./features/interview/interview.context.jsx"

import { useAuth } from "./features/auth/hooks/useAuth"

function SessionRoutes() {
  const { user } = useAuth()
  return (
    <InterviewProvider key={user?.id || "guest"}>
      <RouterProvider router={router} />
    </InterviewProvider>
  )
}

function App() {
  return <AuthProvider><SessionRoutes /></AuthProvider>
}

export default App
