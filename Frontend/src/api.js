import axios from "axios"

export const api = axios.create({
    withCredentials: true, timeout: 30000, transitional: { clarifyTimeoutError: true }
})

export const pause = ms => new Promise(resolve => setTimeout(resolve, ms))

api.interceptors.response.use(response => response, async error => {
    const response = error.response
    const config = error.config
    const temporary = !response || response.data?.retryable === true ||
        ([502, 503, 504].includes(response.status) && !response.data?.message)
    // Read-only requests can be replayed. Generation POSTs must first
    // reconcile their submission ID, and account creation is never replayed.
    if (temporary && config?.method === "get" && !config.signal?.aborted) {
        const retries = config.retries ?? 3
        const attempt = config.attempt ?? 0
        if (attempt < retries) {
            await pause(Math.min(8000, 1500 * 2 ** attempt))
            return api.request({ ...config, attempt: attempt + 1 })
        }
    }
    if (response?.status === 401 && config?.url?.startsWith("/api/interview")) {
        window.dispatchEvent(new Event("session-expired"))
    }
    let data = response?.data
    if (data instanceof Blob && data.type.includes("application/json")) {
        data = await new Response(data).json().catch(() => null)
    }
    const fallback = !navigator.onLine ? "You’re offline. Reconnect and try again."
        : error.code === "ETIMEDOUT" ? "The server is taking too long to respond."
        : response ? "The server is restarting or temporarily unavailable."
        : "The connection was interrupted. Check your network and try again."
    const issue = new Error(data?.message || fallback, { cause: error })
    if (response?.status === 422 && data?.review) issue.review = data.review
    issue.temporary = temporary
    issue.status = response?.status
    throw issue
})
