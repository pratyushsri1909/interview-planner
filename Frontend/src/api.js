import axios from "axios"

export const api = axios.create({ withCredentials: true, timeout: 135000 })

api.interceptors.response.use(response => response, async error => {
    const response = error.response
    if (response?.status === 401 && error.config.url.startsWith("/api/interview")) {
        window.dispatchEvent(new Event("session-expired"))
    }
    let data = response?.data
    if (data instanceof Blob && data.type.includes("application/json")) {
        data = await new Response(data).json().catch(() => null)
    }
    const fallback = error.code === "ECONNABORTED"
        ? "Request timed out. Check your saved plans before retrying."
        : "Could not reach the server. Please try again."
    throw new Error(data?.message || fallback, { cause: error })
})
