// Opt-in only. Real Gemini requests against user-selected files in a disposable database.
const { test } = require("node:test")
const assert = require("node:assert/strict")
const { randomUUID } = require("node:crypto")
const { writeFileSync, mkdtempSync, mkdirSync } = require("node:fs")
const { resolve, join } = require("node:path")
const { startTestApp } = require("./support")
const Report = require("../src/models/interviewReport.model")
const { interviewReportSchema } = require("../src/services/ai.service")
const { liveInputs, readProfile, verifyReport, verifyPdf } = require("./live-inputs")
require("dotenv").config({ quiet: true })

test("live resume isolation, generation, retrieval and export", { timeout: 1200000 }, async t => {
    const { files, jobDescription } = liveInputs()
    const profiles = await Promise.all(files.map(readProfile))
    const url = await startTestApp(t, { live: true })
    async function register() {
        const username = randomUUID()
        const res = await fetch(url + "/api/auth/register", {
            method: "POST", headers: { "content-type": "application/json" },
            body: JSON.stringify({ username, email: username + "@example.test", password: randomUUID() })
        })
        assert.equal(res.status, 201)
        return { cookie: res.headers.get("set-cookie").split(";")[0] }
    }
    const headers = await register()
    const other = await register()
    let output
    if (process.env.LIVE_SAVE_RESULTS === "1") {
        const folder = resolve(__dirname, "../../.local")
        mkdirSync(folder, { recursive: true })
        output = mkdtempSync(join(folder, "review-"))
        t.diagnostic("Private results saved under " + output)
    }
    const snapshots = new Map()
    for (const [i, profile] of profiles.entries()) {
        await t.test("submission " + (i + 1), async t => {
            const form = new FormData()
            form.append("jobDescription", jobDescription)
            form.append("resume", new Blob([profile.buffer]), profile.originalname)
            const previousCount = await Report.countDocuments()
            const generated = await fetch(url + "/api/interview/", { method: "POST", headers, body: form })
            const result = await generated.json()
            if (!generated.ok) assert.equal(await Report.countDocuments(), previousCount)
            assert.equal(generated.status, 201, result.message)
            const report = result.interviewReport
            interviewReportSchema.parse(report)
            verifyReport(report, profile.source, jobDescription)
            assert.ok(!snapshots.has(report._id), "Reused a report ID")
            assert.equal(await Report.countDocuments(), previousCount + 1)
            for (const previous of snapshots.values()) {
                if (previous.resume === profile.source) continue
                assert.ok(JSON.stringify(previous.technicalQuestions) !== JSON.stringify(report.technicalQuestions),
                    "Different profiles produced identical technical sections")
            }
            snapshots.set(report._id, report)
            if (output) {
                const { resume, jobDescription, user, ...analysis } = report
                writeFileSync(join(output, i + ".json"), JSON.stringify(analysis, null, 2))
            }
            const endpoint = url + "/api/interview/resume/pdf/" + report._id
            assert.equal((await fetch(endpoint, { headers: other, method: "POST" })).status, 404)
            if (profiles.slice(0, i).some(p => p.source === profile.source)) {
                t.diagnostic("Repeated input generated a distinct stored report. Skipping duplicate PDF call.")
                return
            }
            const pdf = await fetch(endpoint, { method: "POST", headers })
            if (!pdf.ok) assert.fail("HTTP " + pdf.status + " " + (await pdf.json()).message)
            assert.match(pdf.headers.get("content-type"), /application\/pdf/)
            assert.equal(pdf.headers.get("x-resume-mode"), "tailored")
            const buffer = Buffer.from(await pdf.arrayBuffer())
            if (output) writeFileSync(join(output, i + ".pdf"), buffer)
            const text = await verifyPdf(buffer, profile.source)
            t.diagnostic("Checked fresh profile and job evidence, questions, plan and " + text.length + " PDF characters.")
        })
    }

    const history = await fetch(url + "/api/interview/", { headers })
    assert.equal(history.status, 200)
    const list = (await history.json()).interviewReports
    assert.deepEqual(list.map(r => r._id), Array.from(snapshots.keys()).reverse())
    for (const [id, original] of snapshots) {
        const endpoint = url + "/api/interview/report/" + id
        assert.equal((await fetch(endpoint, { headers: other })).status, 404)
        const response = await fetch(endpoint, { headers })
        assert.equal(response.status, 200)
        assert.ok(require("node:util").isDeepStrictEqual((await response.json()).interviewReport, original),
            "Reloaded report differs from the original submission")
    }
    assert.equal(snapshots.size, files.length)
})
