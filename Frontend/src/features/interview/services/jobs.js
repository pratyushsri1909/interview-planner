import { api, pause } from "../../../api"

// Persist an opaque key only. Files, profile text and job descriptions stay
// out of browser storage. Each account and each report has a separate slot.
const memory = new Map()
const inFlight = new Map()
const slot = (user, target) => "planner:v1:" + user + ":" + target

export function pendingKey(user, target = "plan") {
    const name = slot(user, target)
    try { return localStorage.getItem(name) || memory.get(name) }
    catch { return memory.get(name) }
}

function remember(name, key) {
    memory.set(name, key)
    try { localStorage.setItem(name, key) } catch { /* Private browsing */ }
}

function forget(name, key) {
    if (memory.get(name) === key) memory.delete(name)
    try {
        if (localStorage.getItem(name) === key) localStorage.removeItem(name)
    } catch { /* Private browsing */ }
}

export async function waitForServer(progress) {
    progress("Connecting to the server…")
    for (let attempt = 0; attempt < 7; attempt++) {
        try {
            const { data, headers } = await api.get("/api/health", { timeout: 12000, retries: 0 })
            if (data.ready && headers["x-generation-protocol"] === "jobs-v1") return
        } catch (err) {
            if (!err.temporary) throw err
        }
        progress(navigator.onLine ? "The free server is waking up. Retrying automatically…" : "Offline. Waiting to reconnect…")
        await pause(Math.min(8000, 1500 * 2 ** attempt))
    }
    throw new Error("Couldn’t reach a ready server. Please reconnect and try again.")
}

export function runJob(options, submit, result = job => job) {
    const name = slot(options.user, options.target)
    if (inFlight.has(name)) return inFlight.get(name)
    const task = processJob(name, options, submit, result).finally(() => inFlight.delete(name))
    inFlight.set(name, task)
    return task
}

async function processJob(name, { user, target, progress, resumeOnly }, submit, result) {
    await waitForServer(progress)
    const prior = pendingKey(user, target)
    if (prior && !resumeOnly) throw new Error("Check your pending request before sending new inputs.")
    if (resumeOnly && !prior) throw new Error("No pending request. Check My Plans.")
    const key = prior || crypto.randomUUID()
    const headers = { "X-Account-Id": user }
    const read = { headers, retries: 0, timeout: 15000 }
    const write = { headers: { ...headers, "Idempotency-Key": key }, timeout: 90000 }
    const path = "/api/interview/jobs/" + key
    let reconcile = Boolean(prior)
    let accepted = false
    let sends = 0
    let failures = 0
    const deadline = Date.now() + 6 * 60000
    remember(name, key)

    while (Date.now() < deadline) {
        try {
            let job
            if (reconcile) {
                try { job = (await api.get(path, read)).data }
                catch (err) {
                    if (err.status !== 404 || accepted || resumeOnly || !sends) throw err
                }
            }
            if (!job) {
                if (sends >= 3) {
                    forget(name, key)
                    throw new Error("The server did not receive the upload. Check My Plans before trying again.")
                }
                progress(target === "plan" ? "Sending your profile and job description…" : "Requesting your tailored résumé…")
                sends++
                reconcile = true
                job = (await submit(write)).data
            }
            if (job.key !== key || !["queued", "running", "done", "failed"].includes(job.state)) {
                throw new Error("The service has updated. Reload this page to continue.")
            }
            accepted = true
            if (job.state === "failed") {
                forget(name, key)
                throw new Error(job.failure.message + " Reference " + key.slice(0, 8))
            }
            if (job.state === "done") {
                progress(target === "plan" ? "Opening your plan…" : "Preparing the PDF preview…")
                const value = await result(job, read)
                forget(name, key)
                return value
            }
            progress(job.state === "queued" ? "Request accepted. Waiting for processing…"
                : target === "plan" ? "Request accepted. Comparing your profile with the role…" : "Request accepted. Selecting relevant lines from your profile…")
            failures = 0
            await pause(2000)
        } catch (err) {
            if (!err.temporary) {
                if (err.status && err.status !== 401 && !(accepted && err.status === 429)) forget(name, key)
                throw err
            }
            if (++failures > 7) break
            progress(navigator.onLine ? "Reconnecting to the same request…" : "Offline. Waiting to reconnect…")
            await pause(Math.min(10000, 1200 * 2 ** failures))
        }
    }
    throw new Error("Can’t confirm completion yet. Reconnect to check this request without creating a duplicate. Reference " + key.slice(0, 8))
}
