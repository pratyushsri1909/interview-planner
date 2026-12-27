const { test } = require("node:test")
const assert = require("node:assert/strict")
const { randomUUID } = require("node:crypto")
const { setTimeout: wait } = require("node:timers/promises")
const { startTestApp, savedPlan } = require("./support")
const Job = require("../src/models/generation.model")
const Report = require("../src/models/interviewReport.model")
const ai = require("../src/services/ai.service")
const { cleanField } = require("../src/services/contact.service")
const hostedPdf = require("../src/services/hostedPdf")

test("contact cleanup preserves work history and identifies common contact formats", () => {
    const skills = "GitHub Actions\nJavaScript, React & Node.js\nJan 2021 - Dec 2024"
    const { value, removed } = cleanField(skills + "\n" +
        "Email: dev+work@example.test | +91 98765 43210 | https://www.linkedin.com/in/sample | github.com/sample")
    assert.equal(value, skills)
    assert.deepEqual(removed, ["email", "LinkedIn link", "GitHub link", "phone-like number"])
    assert.equal(cleanField("Call: +1 (555) 555-0123").value, "")
    assert.equal(cleanField("Projects\nabc＠example.test").value, "Projects")
    assert.equal(cleanField(skills).value, skills)
    assert.throws(() => ai.checkInputs(["dev@example.test"]), { status: 400 })
})

test("PDF review happens before queueing, saving and Gemini, and only approved text is used", async t => {
    const base = await startTestApp(t)
    const url = base + "/api/interview/"
    const account = await fetch(base + "/api/auth/register", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "review", password: randomUUID(), email: "review@example.test" })
    })
    const cookie = account.headers.get("set-cookie").split(";")[0]
    const user = (await account.json()).user.id
    const model = t.mock.method(ai, "generateInterviewReport", async input => ({ ...savedPlan, ...input }))
    const file = await hostedPdf([["p","dev@example.test"], ["p","+91 98765 43210"],
        ["p","https://github.com/sample"], ["p","Built React and Express features."]])
    const fields = new FormData()
    fields.append("resume", new Blob([file]), "profile.pdf")
    fields.append("selfDescription", "I write JavaScript tests\nlinkedin.com/in/example")
    fields.append("jobDescription", "Maintain browser tests\nContact: hiring@example.test")
    const post = (body, path = "") => fetch(url + path, {
        method: "POST", body, headers: { cookie, "X-Contact-Review":"1", "Idempotency-Key":randomUUID() }
    })
    const blocked = await post(fields)
    assert.equal(blocked.status, 422)
    const { review } = await blocked.json()
    assert.deepEqual(review.cleaned, {
        resume: "Built React and Express features.",
        selfDescription: "I write JavaScript tests",
        jobDescription: "Maintain browser tests"
    })
    assert.deepEqual(Object.keys(review.removed), ["resume", "selfDescription", "jobDescription"])
    const manual = await post(fields, "review")
    assert.equal(manual.status, 200)
    assert.deepEqual(await manual.json(), review)
    assert.equal(manual.headers.get("cache-control"), "no-store")
    assert.equal((await fetch(url+"review", { method:"POST", body:fields })).status, 401)
    const edited = new FormData()
    edited.set("jobDescription", review.cleaned.jobDescription)
    edited.set("selfDescription", review.cleaned.selfDescription)
    edited.set("resumeText", "a".repeat(50001))
    assert.equal((await post(edited)).status, 400)
    edited.set("resumeText", "mail@example.test")
    assert.equal((await post(edited)).status, 422)
    assert.equal(await Job.countDocuments({user}), 0)
    assert.equal(await Report.countDocuments({user}), 0)
    assert.equal(model.mock.callCount(), 0)
    const resume = review.cleaned.resume + "\nAdditional reviewed text."
    edited.set("resumeText", resume)
    const submit = await post(edited)
    assert.equal(submit.status, 202)
    const { key } = await submit.json()
    for (let n=0; n<100 && !await Job.exists({key, state:"done"}); n++) await wait(50)
    assert.equal(model.mock.callCount(), 1)
    assert.deepEqual(model.mock.calls[0].arguments[0], { ...review.cleaned, resume })
    const report = await Report.findOne({user}).lean()
    assert.equal(report.resume, resume)
    assert.equal(report.selfDescription, review.cleaned.selfDescription)
    assert.equal(report.jobDescription, review.cleaned.jobDescription)
})
