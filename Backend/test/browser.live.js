// Opt-in only. Requires a frontend build and uses real Gemini quota.
const { test } = require("node:test")
const assert = require("node:assert/strict")
const { randomUUID } = require("node:crypto")
const { mkdtemp, readFile, rm } = require("node:fs/promises")
const { tmpdir } = require("node:os")
const { join, basename } = require("node:path")
const { setTimeout: wait } = require("node:timers/promises")
const puppeteer = require("puppeteer")
const { startTestApp } = require("./support")
const { liveInputs, readProfile, verifyReport, verifyPdf } = require("./live-inputs")
const Report = require("../src/models/interviewReport.model")
require("dotenv").config({ quiet: true })

test("live resume to interview plan to downloaded PDF in Chrome", { timeout: 420000 }, async t => {
    const { files, jobDescription } = liveInputs()
    assert.equal(files.length, 1, "Select a single approved resume for the browser run.")
    const { source } = await readProfile(files[0])
    const url = await startTestApp(t, { live: true, browser: true })
    const downloadPath = await mkdtemp(join(tmpdir(), "planner-download-"))
    const browser = await puppeteer.launch()
    try {
        const page = await browser.newPage()
        const errors = []
        page.on("pageerror", error => errors.push(error.message))
        await page.browserContext().setDownloadBehavior({ policy: "allow", downloadPath })
        const submit = async (button, endpoint, expected) => {
            const [response] = await Promise.all([
                page.waitForResponse(r => r.url() === url + endpoint && r.request().method() === "POST", { timeout: 145000 }),
                page.click(button)
            ])
            if (response.status() !== expected) {
                const error = await response.json()
                assert.fail(endpoint + " HTTP " + response.status() + " " + error.message)
            }
            return response
        }

        await page.goto(url + "/register")
        await page.waitForSelector("#username")
        await page.type("#username", "live-browser")
        await page.type("#email", "live-browser@example.test")
        await page.type("#password", randomUUID())
        await page.click("form button[type=submit]")
        await page.waitForSelector(".empty-plans")
        await page.click(".empty-plans .primary-button")
        await page.waitForSelector("#jobDescription")
        await page.focus("#jobDescription")
        await page.keyboard.sendCharacter(jobDescription)
        await (await page.$("#resume")).uploadFile(files[0])
        await page.waitForFunction(name => document.body.innerText.includes(name), {}, basename(files[0]))
        await submit(".generate-btn", "/api/interview/", 202)
        await page.waitForSelector(".overview", { timeout: 240000 })
        const report = await Report.findOne()
        verifyReport(report, source, jobDescription)
        await page.waitForSelector(".source-excerpts")
        const evidence = await page.$eval(".source-excerpts", node => node.textContent)
        assert.ok(evidence.includes(report.profileEvidence) && evidence.includes(report.jobEvidence))
        assert.equal(page.url(), url + "/interview/" + report.id)
        await page.click('.interview-nav a[href$="?section=technical"]')
        await page.waitForSelector(".modes")
        await page.click(".modes button:last-child")
        await page.waitForSelector(".q-card__header")
        assert.equal(await page.$$eval(".q-card__header", cards => cards.length), report.technicalQuestions.length)
        t.diagnostic(`Created and opened plan with ${report.technicalQuestions.length} technical questions, ${report.behavioralQuestions.length} behavioral questions and ${report.preparationPlan.length} days.`)
        await page.click(".back-link")
        await page.waitForSelector(".overview")
        await page.click(".back-link")
        await page.waitForSelector(".report-item a")
        await page.click(".report-item a")
        await page.waitForSelector(".report-title .primary-button")
        await page.click(".report-title .primary-button")
        await page.waitForSelector(".tailor")
        const [pdf] = await Promise.all([
            page.waitForResponse(r => r.url().includes("/api/interview/jobs/") && r.url().endsWith("/pdf?preview=1"), { timeout: 240000 }),
            submit(".tailor", "/api/interview/resume/pdf/" + report.id+"?preview=1", 202)
        ])
        assert.equal(pdf.status(), 200)
        const response = await pdf.json()
        assert.equal(pdf.headers()["x-resume-mode"], "tailored")
        await page.waitForSelector(".download")
        const preview = await page.$eval(".resume-reader", node => node.textContent)
        for (const section of response.preview.sections) {
            for (const line of section.lines) assert.ok(preview.includes(line))
        }
        await page.click(".download")
        const originalname = "resume_" + report.id + ".pdf"
        let buffer
        for (let attempt = 0; attempt < 100; attempt++) {
            try {
                buffer = await readFile(join(downloadPath, originalname))
                break
            } catch (error) {
                if (error.code !== "ENOENT") throw error
                await wait(150)
            }
        }
        assert.ok(buffer, "Chrome did not save the PDF")
        assert.deepEqual(buffer, Buffer.from(response.pdf, "base64"))
        assert.equal(buffer.subarray(0, 5).toString(), "%PDF-")
        const text = await verifyPdf(buffer, source)
        assert.deepEqual(errors, [])
        t.diagnostic(`Chrome saved ${buffer.length} PDF bytes with ${text.length} extracted characters checked against the uploaded profile.`)
    } finally {
        await browser.close()
        await rm(downloadPath, { recursive: true, force: true })
    }
})
