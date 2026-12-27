const { z } = require("zod")
const { extractResume } = require("../services/resume.service")
const { HttpError } = require("../middlewares/errors")
const { generateInterviewReport, generateResumePdf, checkInputs } = require("../services/ai.service")
const jobs = require("../services/generation.service")
const { reviewContacts } = require("../services/contact.service")
const interviewReportModel = require("../models/interviewReport.model")

// Multipart encoders turn textarea newlines into CRLF. Count them as the browser does.
const field = z.string().transform(value => value.replace(/\r\n?/g, "\n").trim())
const profile = z.object({
    resumeText: field.pipe(z.string().max(50000)).default(""),
    jobDescription: field.pipe(z.string().max(5000)).default(""),
    selfDescription: field.pipe(z.string().max(5000)).default("")
}).strict()

async function ownedReport(id, user) {
    if (!/^[a-f0-9]{24}$/i.test(id)) throw new HttpError(400, "Invalid report ID.")
    const report = await interviewReportModel.findOne({ _id: id, user })
    if (!report) throw new HttpError(404, "Interview report not found.")
    return report
}

async function readProfile(req) {
    const parsed = profile.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, "Keep résumé text within 50,000 characters and other fields within 5,000 each.")
    const { resumeText, selfDescription, jobDescription } = parsed.data
    if (req.file && resumeText) throw new HttpError(400, "Choose a file or edited résumé text.")
    const resume = req.file ? await extractResume(req.file) : resumeText
    return { resume, selfDescription, jobDescription }
}

// Preview stays in memory and is available before the Gemini confirmation.
async function reviewProfile(req, res) {
    res.json(reviewContacts(await readProfile(req)))
}

async function generateInterViewReportController(req, res) {
    const input = await readProfile(req)
    const { resume, selfDescription, jobDescription } = input
    if (!jobDescription) throw new HttpError(400, "Enter a job description.")
    if (!resume && !selfDescription) throw new HttpError(400, "Add a resume or self-description.")
    if (req.get("X-Contact-Review") === "1") {
        const review = reviewContacts(input)
        if (Object.keys(review.removed).length) {
            return res.status(422).json({ message: "Review the cleaned text before sending it to Gemini.", review })
        }
    }
    if (req.get("Idempotency-Key")) {
        checkInputs([resume, selfDescription, jobDescription])
        const job = await jobs.submit(req.user.id, req.get("Idempotency-Key"), "plan", { resume, selfDescription, jobDescription })
        return res.status(202).json(job)
    }
    const interViewReportByAi = await generateInterviewReport({ resume, selfDescription, jobDescription })

    const interviewReport = await interviewReportModel.create({
        user: req.user.id,
        resume,
        selfDescription,
        jobDescription,
        ...interViewReportByAi
    })

    res.status(201).json({
        message: "Interview report generated successfully.",
        interviewReport
    })

}

/**
 * @description Controller to get interview report by interviewId.
 */
async function getInterviewReportByIdController(req, res) {

    const { interviewId } = req.params

    const interviewReport = await ownedReport(interviewId, req.user.id)

    res.status(200).json({
        message: "Interview report fetched successfully.",
        interviewReport
    })
}


/** 
 * @description Controller to get all interview reports of logged in user.
 */
async function getAllInterviewReportsController(req, res) {
    const interviewReports = await interviewReportModel.find({ user: req.user.id })
        .sort({ createdAt: -1, _id: -1 }).select("title createdAt matchScore").lean()
    const latest = interviewReports[0]
    const count = field => ({ $size: { $ifNull: ["$" + field, []] } })
    const latestStats = latest ? await interviewReportModel.findOne({ _id: latest._id, user: req.user.id }, {
        _id: 0,
        questions: { $add: [count("technicalQuestions"), count("behavioralQuestions")] },
        gaps: count("skillGaps"),
        days: count("preparationPlan")
    }).lean() : null

    res.status(200).json({
        message: "Interview reports fetched successfully.",
        interviewReports, latestStats
    })
}


/**
 * @description Controller to generate resume PDF based on user self description, resume and job description.
 */
async function generateResumePdfController(req, res) {
    const { interviewReportId } = req.params

    const interviewReport = await ownedReport(interviewReportId, req.user.id)

    const { resume, jobDescription, selfDescription } = interviewReport

    if (req.get("Idempotency-Key") && req.query.mode !== "standard") {
        checkInputs([resume, selfDescription, jobDescription])
        const job = await jobs.submit(req.user.id, req.get("Idempotency-Key"), "resume", { report: interviewReport.id })
        return res.status(202).json(job)
    }
    const result = await generateResumePdf({
        resume, jobDescription, selfDescription, standardOnly: req.query.mode === "standard"
    })
    sendPdf(req, res, result, interviewReportId)
}

async function generationStatus(req, res) {
    res.json(await jobs.status(req.user.id, req.params.key))
}

async function downloadGeneration(req, res) {
    sendPdf(req, res, await jobs.resumeResult(req.user.id, req.params.key), req.params.key)
}

function sendPdf(req, res, { buffer, mode, reason, preview }, interviewReportId) {
    if (reason) res.set("X-Resume-Fallback", reason)
    res.set("X-Resume-Mode", mode)
    // The reader view and the download share one selection and one PDF render.
    // Direct API callers still receive the PDF by default.
    if (req.query.preview === "1") return res.json({ preview, pdf: buffer.toString("base64") })

    res.set({
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename=${mode === "standard" ? "standard_" : ""}resume_${interviewReportId}.pdf`
    })

    res.send(buffer)
}

module.exports = { reviewProfile, generateInterViewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController, generationStatus, downloadGeneration }
