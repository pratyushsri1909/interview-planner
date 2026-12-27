const { createHash } = require("node:crypto")
const Job = require("../models/generation.model")
const Report = require("../models/interviewReport.model")
const ai = require("./ai.service")
const { HttpError } = require("../middlewares/errors")

const scope = process.env.RENDER_SERVICE_ID || (process.env.RENDER === "true" ? "render" : "local")
const hour = 3600000
const lease = 150000
let working = false
let requested = false

function log(job, event, status) {
    console.info("generation", job.key, job.kind, event, status, "attempt", job.attempts,
        "elapsedMs", Date.now() - job.createdAt.getTime())
}

const validKey = key => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(key || "")

function identity(user, key) {
    if (!validKey(key)) throw new HttpError(400, "Invalid submission ID.")
    return { scope, user, key }
}

async function submit(user, key, kind, input) {
    const query = identity(user, key)
    const fingerprint = createHash("sha256").update(JSON.stringify([kind, input])).digest("hex")
    const data = kind === "plan" ? { input } : { report: input.report }
    let job
    try {
        job = await Job.findOneAndUpdate(query, { $setOnInsert: {
            ...data, kind, fingerprint, expiresAt: new Date(Date.now() + hour)
        } }, { upsert: true, returnDocument: "after" }).lean()
    } catch (err) {
        if (err.code !== 11000) throw err
        job = await Job.findOne(query).lean()
    }
    if (!job || job.fingerprint !== fingerprint) throw new HttpError(409, "This submission ID is already in use. Start a new submission for changed inputs.")
    wake()
    return summary(job)
}

function summary(job) {
    const result = { key: job.key, kind: job.kind, state: job.state }
    if (job.state === "done") result.reportId = job.report || job._id
    if (job.state === "failed") result.failure = job.failure
    return result
}

async function status(user, key) {
    const job = await Job.findOne(identity(user, key)).select("-input -prepared").lean()
    if (!job) throw new HttpError(404, "Submission not found. Check My Plans before starting again.")
    if (job.state === "queued" || (job.state === "running" && job.availableAt <= new Date())) wake()
    return summary(job)
}

async function resumeResult(user, key) {
    const job = await Job.findOne({ ...identity(user, key), kind: "resume", state: "done" }).lean()
    if (!job) throw new HttpError(404, "No completed export was found.")
    const report = await Report.findOne({ _id: job.report, user }).lean()
    if (!report) throw new HttpError(404, "Interview report not found.")
    return ai.renderPreparedResume(report, job.prepared)
}

async function run(job) {
    // A new claim increments attempts. Stale workers cannot change the new claim.
    const claim = { _id: job._id, attempts: job.attempts, state: "running" }
    const finish = async fields => {
        await Job.updateOne(claim, {
            $set: { expiresAt: new Date(Date.now() + 24 * hour), ...fields },
            $unset: { input: 1 }
        })
    }
    log(job, "started", 202)
    try {
        // The job ID doubles as the report ID. A crash between these two writes
        // can be recovered without asking Gemini again or inserting a second plan.
        if (job.kind === "plan" && await Report.exists({ _id: job._id, user: job.user })) {
            await finish({ state: "done" })
            log(job, "recovered", 200)
            return
        }
        if (job.attempts > 2) throw new HttpError(503, "Processing was interrupted twice. Please start again.")
        let prepared
        if (job.kind === "plan") {
            const result = await ai.generateInterviewReport(job.input)
            if (!await Job.exists(claim)) return
            await Report.create({ ...job.input, ...result, _id: job._id, user: job.user })
        } else {
            const report = await Report.findOne({ _id: job.report, user: job.user }).lean()
            if (!report) throw new HttpError(404, "Interview report not found.")
            prepared = await ai.prepareResume(report)
        }
        await finish({ state: "done", prepared })
        log(job, prepared?.reason || "done", 200)
    } catch (err) {
        // An ambiguous MongoDB write must be reconciled by the next lease holder.
        if (err.name?.startsWith("Mongo") || err.name === "MongooseError") {
            log(job, "database-interrupted", 503)
            throw err
        }
        // One delayed recovery for an upstream timeout. Never resubmit a
        // rejected prompt, invalid configuration, or a quota response.
        if (err instanceof HttpError && err.status === 504 && job.attempts < 2) {
            await Job.updateOne(claim, { $set: { state: "queued", availableAt: new Date(Date.now() + 5000) } })
            log(job, "retry-scheduled", 504)
            return
        }
        const failure = err instanceof HttpError
            ? { status: err.status, message: err.message }
            : { status: 500, message: "Could not complete processing. Please retry." }
        await finish({ state: "failed", failure })
        log(job, "failed", failure.status)
    }
}

async function drain() {
    do {
        requested = false
        const now = new Date()
        const job = await Job.findOneAndUpdate({
            scope, state: { $in: ["queued", "running"] }, availableAt: { $lte: now }, expiresAt: { $gt: now }
        }, {
            $set: { state: "running", availableAt: new Date(Date.now() + lease) },
            $inc: { attempts: 1 }
        }, { sort: { availableAt: 1 }, returnDocument: "after" }).lean()
        if (job) {
            await run(job)
            requested = true
        }
    } while (requested)
}

// One in-process worker keeps memory bounded on the free instance. Atomic
// claims also cover overlapping Render deploys and interrupted workers.
function wake() {
    requested = true
    if (working) return
    working = true
    setImmediate(async () => {
        try { await drain() }
        catch (err) { console.warn("generation worker interrupted", err.name) }
        finally { working = false }
    })
}

function startWorker() {
    wake()
    const timer = setInterval(wake, 30000)
    timer.unref()
    return timer
}

module.exports = { submit, status, resumeResult, startWorker, validKey }
