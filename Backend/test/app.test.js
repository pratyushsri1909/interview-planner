const { test, before } = require("node:test")
const assert = require("node:assert/strict")
const { randomUUID } = require("node:crypto")
const { readFileSync } = require("node:fs")
const path = require("node:path")
const { startTestApp, savedPlan } = require("./support")
const Report = require("../src/models/interviewReport.model")
const User = require("../src/models/user.model")
const { extractResume } = require("../src/services/resume.service")
const { interviewReportSchema, renderResumePdf, generateResumePdf, geminiResponseSchema } = require("../src/services/ai.service")
const { HttpError } = require("../src/middlewares/errors")
const { sourceExcerpt, selectedResume } = require("../src/services/evidence")

let url
before(async t => { url = await startTestApp(t) })

async function request(route, status, cookie, data, method = data ? "POST" : "GET") {
    const headers = {}
    if (cookie) headers.cookie = cookie
    const form = data instanceof FormData
    if (data && !form) headers["content-type"] = "application/json"
    const response = await fetch(url + "/api/" + route, {
        method, headers, body: form ? data : JSON.stringify(data)
    })
    const body = await response.json()
    assert.equal(response.status, status, route + " " + response.status + " " + body.message)
    const setCookie = response.headers.get("set-cookie")
    return { body, setCookie, cookie: setCookie?.split(";")[0] }
}

async function register(username) {
    const fields = { username, email: username + "@example.test", password: randomUUID() }
    const account = await request("auth/register", 201, null, fields)
    return { ...account, fields }
}

test("readiness, request origin and JSON errors", async () => {
    assert.deepEqual((await request("health", 200)).body, { ready: true, aiConfigured: false })
    const foreign = await fetch(url + "/api/auth/logout", { method: "POST", headers: { origin: "https://other.example" } })
    assert.equal(foreign.status, 403)
    const malformed = await fetch(url + "/api/auth/login", { method: "POST", headers: { "content-type": "application/json" }, body: "{" })
    assert.equal(malformed.status, 400)
    await request("auth/register", 400, null, { username: "a", password: "short" })
    await request("auth/login", 400, null, { email: {}, password: "x" })
    await request("interview/", 401)
})

test("registration keeps both password limits with plain-language feedback", async () => {
    const fields = { username: "limits", email: "limits@example.test" }
    const short = await request("auth/register", 400, null, { ...fields, password: "x".repeat(7) })
    assert.match(short.body.message, /at least 8 characters/i)
    const long = await request("auth/register", 400, null, { ...fields, password: "é".repeat(37) })
    assert.match(long.body.message, /too long/i)
    assert.doesNotMatch(short.body.message + long.body.message, /72 bytes/)
    await request("auth/register", 201, null, { ...fields, password: "x".repeat(8) })
})

test("registration, duplicate, login, session restoration and logout", async () => {
    const { fields, setCookie, cookie, body } = await register("Owner")
    assert.match(setCookie, /HttpOnly/)
    assert.match(setCookie, /SameSite=Lax/)
    assert.equal(body.user.email, "owner@example.test")
    assert.equal(body.user.password, undefined)
    const account = await User.findById(body.user.id)
    assert.notEqual(account.password, fields.password)
    assert.deepEqual((await request("auth/get-me", 200, cookie)).body.user, body.user)
    await request("auth/register", 409, null, { ...fields, username: "different" })
    await request("auth/login", 401, null, { ...fields, password: "incorrect" })
    const signedOut = await request("auth/logout", 200, cookie, {})
    assert.match(signedOut.setCookie, /^token=;/)
    await request("auth/get-me", 401, cookie)
    const fresh = await request("auth/login", 200, null, fields)
    await request("auth/get-me", 200, fresh.cookie)
})

test("history projection, ownership and missing records", async () => {
    const first = await register("first")
    const second = await register("second")
    const record = await Report.create({ ...savedPlan, user: first.body.user.id })
    const { body } = await request("interview/", 200, first.cookie)
    assert.equal(body.interviewReports.length, 1)
    assert.deepEqual(body.latestStats, { questions: 2, gaps: 1, days: 1 })
    assert.deepEqual(Object.keys(body.interviewReports[0]).sort(), ["_id", "createdAt", "matchScore", "title"])
    assert.deepEqual((await request("interview/", 200, second.cookie)).body.interviewReports, [])
    const detail = "interview/report/" + record.id
    const pdf = "interview/resume/pdf/" + record.id
    assert.equal((await request(detail, 200, first.cookie)).body.interviewReport.title, savedPlan.title)
    await request(detail, 404, second.cookie)
    await request(pdf, 404, second.cookie, {})
    await request(pdf+"?preview=1", 404, second.cookie, {})
    const standard = await fetch(url + "/api/" + pdf, { method: "POST", headers: { cookie: first.cookie } })
    assert.equal(standard.status, 200)
    assert.equal(standard.headers.get("x-resume-mode"), "standard")
    assert.equal(standard.headers.get("x-resume-fallback"), "unavailable")
    assert.match(standard.headers.get("content-disposition"), /standard_resume_/)
    const buffer = Buffer.from(await standard.arrayBuffer())
    assert.equal(await extractResume({ buffer, originalname: "standard.pdf" }), savedPlan.selfDescription)
    await request("interview/report/bad-id", 400, first.cookie)
    await request("interview/resume/pdf/bad-id", 400, first.cookie, {})
})

function upload(buffer, filename) {
    const form = new FormData()
    form.append("jobDescription", savedPlan.jobDescription)
    form.append("resume", new Blob([buffer]), filename)
    return form
}

test("invalid profiles and missing provider never persist a report", async () => {
    const { cookie, body } = await register("applicant")
    const submit = (status, data) => request("interview/", status, cookie, data)
    await submit(400, { jobDescription: " " })
    await submit(400, { jobDescription: "Engineer", selfDescription: " " })
    await submit(400, { jobDescription: "x".repeat(5001), selfDescription: "y" })
    await submit(400, upload("invalid", "resume.pdf"))
    await submit(400, upload("PK broken", "resume.docx"))
    await submit(413, upload(Buffer.alloc(5242881), "large.pdf"))
    await submit(503, { jobDescription: "Engineer", selfDescription: "I build software" })
    assert.equal(await Report.countDocuments({ user: body.user.id }), 0)
})

test("contact details are rejected before Gemini and before a report is saved", async () => {
    const { cookie, body } = await register("privacy")
    for (const data of [
        { selfDescription: "Reach me at person@example.test", jobDescription: "Web developer" },
        { selfDescription: "Web developer", jobDescription: "Call +1 555 555 0123" }
    ]) {
        const result = await request("interview/", 400, cookie, data)
        assert.match(result.body.message, /Remove contact details/)
    }
    await assert.rejects(generateResumePdf({ resume: "https://linkedin.com/in/example" },
        () => assert.fail("Unexpected provider call")), { status: 400 })
    assert.equal(await Report.countDocuments({ user: body.user.id }), 0)
})

test("DOCX text extraction and multipart submission", async () => {
    const { cookie } = await register("docx")
    const buffer = readFileSync(path.join(__dirname, "profile.docx"))
    assert.equal(await extractResume({ buffer, originalname: "profile.docx" }), "Test engineer\nReact & Node")
    await request("interview/", 503, cookie, upload(buffer, "profile.docx"))
})

test("Chrome PDF output, text round trip and multipart submission", async () => {
    const { cookie } = await register("pdf")
    const buffer = await renderResumePdf({
        heading: "Test engineer", contact: "",
        sections: [{ title: "Skills", lines: ["React & Node", "<b>Literal text</b>"] }]
    })
    assert.equal(buffer.subarray(0, 5).toString(), "%PDF-")
    const text = await extractResume({ buffer, originalname: "profile.pdf" })
    assert.match(text, /React & Node/)
    assert.match(text, /<b>Literal text<\/b>/)
    await request("interview/", 503, cookie, upload(buffer, "profile.pdf"))
})

test("multiline text at the browser character limit survives multipart encoding", async () => {
    const { cookie } = await register("multiline")
    const form = new FormData()
    form.append("jobDescription", "a\n".repeat(2499) + "ok")
    form.append("selfDescription", savedPlan.selfDescription)
    await request("interview/", 503, cookie, form)
    form.set("jobDescription", form.get("jobDescription") + "x")
    await request("interview/", 400, cookie, form)
})

test("evidence must occur in the correct input, allowing only layout normalization", () => {
    assert.equal(sourceExcerpt("JavaScript tests", ["I write JavaScript\ntests"]), "JavaScript tests")
    assert.equal(sourceExcerpt("“javascript tests”", ["I write JavaScript tests"]), "JavaScript tests")
    assert.throws(() => sourceExcerpt(savedPlan.jobDescription, [savedPlan.selfDescription]), { status: 502 })
    assert.throws(() => sourceExcerpt("I", [savedPlan.selfDescription]), { status: 502 })
})

test("PDF selection only uses the current candidate's lines and approved headings", () => {
    const source = ["First line", "continued here", "Another skill"]
    const select = (paragraphs, title = "Skills") => selectedResume(source, {
        nameLine: 0, contactLines: [], sections: [{ title, paragraphs }]
    })
    assert.deepEqual(select([{ first: 1, last: 2 }]).sections[0].lines, ["First line continued here"])
    for (const [first, last] of [[0, 1], [2, 1], [1, 4], [4, 4]]) {
        assert.throws(() => select([{ first, last }]))
    }
    assert.throws(() => select([{ first: 1, last: 1 }], "Unsupported credential"))
    assert.throws(() => select([{ first: 1, last: 2 }, { first: 2, last: 3 }]))
})

test("long project sections render more than 15 paragraphs without dropping the last line", async () => {
    const entries = Array.from({ length: 24 }, (_, i) => "Item " + (i + 1))
    const selection = { nameLine: 0, contactLines: [], sections: [{
        title: "Projects", paragraphs: entries.map((_, i) => ({ first: i + 1, last: i + 1 }))
    }] }
    const { mode, buffer, preview } = await generateResumePdf({ resume: entries.join("\n") }, async () => selection)
    assert.equal(mode, "tailored")
    assert.deepEqual(preview.sections[0].lines, entries)
    const text = await extractResume({ buffer, originalname: "long.pdf" })
    assert.ok(text.includes("Item 24"))
})

test("incomplete or overlapping selections produce only the current resume in standard mode", async () => {
    const input = { resume: "\u0083 Projects\nA & B\n<b>Literal</b>", selfDescription: "Private note", jobDescription: "Job text" }
    for (const generate of [
        async () => { throw new HttpError(502, "Gemini returned an incomplete result. Please retry.") },
        async () => ({ nameLine: 1, contactLines: [], sections: [{ title: "Projects", paragraphs: [{ first: 1, last: 3 }] }] })
    ]) {
        const { mode, buffer } = await generateResumePdf(input, generate)
        assert.equal(mode, "standard")
        const text = await extractResume({ buffer, originalname: "copy.pdf" })
        assert.equal(text.replace(/\s+/g, " "), "Projects A & B <b>Literal</b>")
    }
    await assert.rejects(generateResumePdf({ resume: " " }), { status: 400 })
    await assert.rejects(generateResumePdf(input, async () => { throw Error("unexpected") }), /unexpected/)
})

// Boundary data for isolated schema tests only. Never submitted to the application or Gemini.
function validShape() {
    const questions = item => Array.from({ length: 5 }, (_, i) => ({ ...item, question: item.question + i }))
    return {
        ...savedPlan,
        profileEvidence: savedPlan.selfDescription,
        jobEvidence: savedPlan.jobDescription,
        technicalQuestions: questions(savedPlan.technicalQuestions[0]),
        behavioralQuestions: questions(savedPlan.behavioralQuestions[0]),
        preparationPlan: Array.from({ length: 7 }, (_, i) => ({ ...savedPlan.preparationPlan[0], day: i + 1 }))
    }
}

test("Gemini schema avoids nested upper bounds while local validation enforces them", () => {
    const schema = geminiResponseSchema(interviewReportSchema)
    assert.doesNotMatch(JSON.stringify(schema), /"(maxItems|maxLength)":/)
    assert.ok(schema.required.includes("preparationPlan"))
    assert.deepEqual(schema.properties.skillGaps.items.properties.severity.enum, ["low", "medium", "high"])
    const tasks = Array(11).fill("Study")
    const report = validShape()
    report.preparationPlan[0].tasks = tasks
    assert.equal(interviewReportSchema.safeParse(report).success, false)
    assert.equal(interviewReportSchema.safeParse({ ...validShape(), title: "x".repeat(161) }).success, false)
})

test("report schema rejects invalid scores, empty sections and unordered days", () => {
    const report = validShape()
    assert.ok(interviewReportSchema.safeParse(report).success)
    for (const change of [{ matchScore: 130 }, { behavioralQuestions: [] }, { title: " " },
        { technicalQuestions: report.behavioralQuestions },
        { behavioralQuestions: report.behavioralQuestions.slice(1) },
        { preparationPlan: report.preparationPlan.slice(0, 6) },
        { preparationPlan: [...report.preparationPlan].reverse() }]) {
        assert.equal(interviewReportSchema.safeParse({ ...report, ...change }).success, false)
    }
})

test("explicit standard export never contacts Gemini", async () => {
    const { generateResumePdf } = require("../src/services/ai.service")
    const { mode, buffer } = await generateResumePdf({
        resume: "Original profile", selfDescription: "Extra context", jobDescription: "Role",
        standardOnly: true
    }, () => assert.fail("Unexpected Gemini call"))
    assert.equal(mode, "standard")
    assert.equal(await extractResume({ buffer, originalname: "standard.pdf" }), "Original profile")
})

test("quota fallback reports its cause without returning provider details", async () => {
    const result = await generateResumePdf(savedPlan, () => { throw new HttpError(429, "Quota") })
    assert.equal(result.mode, "standard")
    assert.equal(result.reason, "quota")
    assert.deepEqual(result.preview.lines, [savedPlan.selfDescription])
    assert.equal(await extractResume({ buffer: result.buffer, originalname: "standard.pdf" }), savedPlan.selfDescription)
})
