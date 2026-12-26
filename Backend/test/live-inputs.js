const { readFileSync } = require("node:fs")
const { delimiter, basename, resolve } = require("node:path")
const assert = require("node:assert/strict")
const { extractResume } = require("../src/services/resume.service")

// No bundled sample or default search path. Only send files explicitly named by the operator.
function liveInputs() {
    assert.ok(process.env.GOOGLE_GENAI_API_KEY?.trim(), "Configure GOOGLE_GENAI_API_KEY first.")
    assert.ok(process.env.LIVE_JOB_FILE && process.env.LIVE_RESUME_FILES,
        "Set LIVE_JOB_FILE and LIVE_RESUME_FILES to approved, de-identified test inputs. See SETUP.md.")
    const jobPath = resolve(process.env.LIVE_JOB_FILE)
    assert.match(jobPath, /\.txt$/i)
    const jobDescription = readFileSync(jobPath, "utf8").replace(/\r\n?/g, "\n").trim()
    assert.ok(jobDescription && jobDescription.length <= 5000)
    const files = process.env.LIVE_RESUME_FILES.split(delimiter).map(file => resolve(file))
    assert.ok(files.length >= 1 && files.length <= 4, "Use one to four files per run.")
    for (const file of files) assert.match(file, /\.(docx|pdf)$/i)
    return { files, jobDescription }
}

async function readProfile(file) {
    const buffer = readFileSync(file)
    assert.ok(buffer.length && buffer.length <= 5 * 1024 * 1024)
    const originalname = basename(file)
    const source = await extractResume({ originalname, buffer })
    return { buffer, originalname, source }
}

function compact(value) {
    return value.normalize("NFKC").toLowerCase().replace(/\s+/g, "")
}

function verifyReport(report, source, jobDescription) {
    assert.ok(report.resume === source && !report.selfDescription, "Saved profile differs from upload")
    assert.ok(report.jobDescription === jobDescription, "Saved job differs from submission")
    assert.ok(report.profileEvidence && compact(source).includes(compact(report.profileEvidence)))
    assert.ok(report.jobEvidence && compact(jobDescription).includes(compact(report.jobEvidence)))
    assert.equal(report.technicalQuestions.length, 5)
    assert.equal(report.behavioralQuestions.length, 5)
    assert.deepEqual(Array.from(report.preparationPlan, day => day.day), [1, 2, 3, 4, 5, 6, 7])
}

async function verifyPdf(buffer, source) {
    assert.equal(buffer.subarray(0, 5).toString(), "%PDF-")
    const text = await extractResume({ originalname: "tailored.pdf", buffer })
    const normalized = compact(source)
    const lines = text.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
    const headings = new Set(["Résumé", "Profile", "Skills", "Experience", "Projects", "Education",
        "Certifications", "Languages", "Publications", "Achievements", "Awards", "Volunteering", "Additional Information"])
    let verified = 0
    for (const line of lines) {
        if (headings.has(line)) continue
        for (const part of line.split(" · ")) {
            assert.ok(normalized.includes(compact(part)), "PDF contains text absent from this profile")
            verified += compact(part).length
        }
    }
    assert.ok(verified >= Math.min(50, normalized.length), "Insufficient profile content")
    return text
}

module.exports = { liveInputs, readProfile, verifyReport, verifyPdf }
