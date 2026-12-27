const { test } = require("node:test")
const assert = require("node:assert/strict")
const { randomUUID } = require("node:crypto")
const { setTimeout: wait } = require("node:timers/promises")
const { startTestApp, savedPlan } = require("./support")
const { HttpError } = require("../src/middlewares/errors")
const Job = require("../src/models/generation.model")
const Report = require("../src/models/interviewReport.model")
const ai = require("../src/services/ai.service")

test("durable AI requests, ownership, idempotency and recovery", { timeout: 120000 }, async t => {
    // Exercise both hosted generation routes without a browser confirmation header.
    const previous = process.env.RENDER
    process.env.RENDER = "true"
    t.after(() => {
        if (previous === undefined) delete process.env.RENDER
        else process.env.RENDER = previous
    })
    const url = await startTestApp(t)
    const root = url + "/api/interview/"
    const app = require("../src/app")
    app.locals.initializing = true
    const cold = await fetch(root)
    assert.equal(cold.status, 503)
    assert.equal((await cold.json()).retryable, true)
    app.locals.initializing = false
    assert.equal((await fetch(url + "/api/health")).headers.get("x-generation-protocol"), "jobs-v1")

    async function register(username) {
        const res = await fetch(url + "/api/auth/register", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password: randomUUID(), email: username + "@example.test" })
        })
        assert.equal(res.status, 201)
        return { Cookie: res.headers.get("set-cookie").split(";")[0], "X-Account-Id": (await res.json()).user.id }
    }

    const headers = await register("owner")
    const other = await register("other")
    const post = (key, jobDescription = savedPlan.jobDescription) => {
        const body = new FormData()
        body.set("selfDescription", savedPlan.selfDescription)
        body.set("jobDescription", jobDescription)
        return fetch(root, { method: "POST", headers: { ...headers, "Idempotency-Key": key }, body })
    }
    const read = (key, h = headers) => fetch(root + "jobs/" + key, { headers: h })
    async function poll(key) {
        for (let n = 0; n < 100; n++) {
            const res = await read(key)
            assert.equal(res.status, 200)
            const job = await res.json()
            assert.equal(job.key, key)
            assert.equal(job.input, undefined)
            if (["failed", "done"].includes(job.state)) return job
            await wait(50)
        }
        assert.fail("Job did not finish")
    }

    const key = randomUUID()
    const gate = Promise.withResolvers()
    const model = t.mock.method(ai, "generateInterviewReport", async () => {
        await gate.promise
        return savedPlan
    })
    assert.equal((await post("invalid")).status, 400)
    const [a, b] = await Promise.all([post(key), post(key)])
    assert.equal(a.status, 202)
    assert.equal(b.status, 202)
    assert.equal((await post(key, "Different role")).status, 409)
    assert.equal((await read(key, other)).status, 404)
    assert.equal((await read(key, { ...other, Cookie: headers.Cookie })).status, 409)
    assert.equal(await Job.countDocuments(), 1)
    gate.resolve()
    const result = await poll(key)
    assert.equal(result.state, "done")
    assert.equal((await (await post(key)).json()).reportId, result.reportId)
    assert.equal((await Job.findOne({ key }).lean()).input, undefined)
    // Simulate a restart after the report write but before the job acknowledgement.
    await Job.updateOne({ key }, { state: "running", availableAt: new Date(0) })
    assert.deepEqual(await poll(key), result)
    assert.equal(model.mock.callCount(), 1)
    assert.equal(await Report.countDocuments(), 1)

    const pdfKey = randomUUID()
    const exportResponse = await fetch(root + "resume/pdf/" + result.reportId, {
        method: "POST", headers: { ...headers, "Idempotency-Key": pdfKey }
    })
    assert.equal(exportResponse.status, 202)
    assert.equal((await poll(pdfKey)).reportId, result.reportId)
    assert.equal((await read(pdfKey + "/pdf", other)).status, 404)
    const stored = await Job.findOne({ key: pdfKey }).lean()
    assert.equal(stored.prepared.mode, "standard")
    assert.equal(stored.input, undefined)
    assert.equal(stored.prepared.buffer, undefined)

    model.mock.mockImplementation(async () => { throw new HttpError(429, "Gemini quota reached.") })
    const rejected = randomUUID()
    await post(rejected)
    assert.equal((await poll(rejected)).failure.status, 429)
    assert.equal((await (await post(rejected)).json()).state, "failed")
    assert.equal(model.mock.callCount(), 2)
    assert.equal((await Job.findOne({ key: rejected }).lean()).input, undefined)
    assert.equal(await Report.countDocuments(), 1)

    let timeouts = 0
    model.mock.mockImplementation(async () => {
        timeouts++
        throw new HttpError(504, "Gemini took too long to respond.")
    })
    const slow = randomUUID()
    assert.equal((await post(slow)).status, 202)
    for (let n = 0; n < 100; n++) {
        if (await Job.exists({ key: slow, attempts: 1, state: "queued" })) break
        await wait(50)
    }
    const retry = await Job.updateOne({ key: slow, attempts: 1, state: "queued" }, { availableAt: new Date(0) })
    assert.equal(retry.matchedCount, 1)
    assert.equal((await poll(slow)).failure.status, 504)
    assert.equal(timeouts, 2)
    assert.equal(await Report.countDocuments(), 1)
})
