const { z } = require("zod")
const { extractResume } = require("../services/resume.service")
const { HttpError } = require("../middlewares/errors")
const { generateInterviewReport, generateResumePdf } = require("../services/ai.service")
const interviewReportModel = require("../models/interviewReport.model")

// Multipart encoders turn textarea newlines into CRLF. Count them as the browser does.
const field = z.string().transform(value => value.replace(/\r\n?/g, "\n").trim())
const profile = z.object({
    jobDescription: field.pipe(z.string().min(1).max(5000)),
    selfDescription: field.pipe(z.string().max(5000)).default("")
}).strict()

async function ownedReport(id, user) {
    if (!/^[a-f0-9]{24}$/i.test(id)) throw new HttpError(400, "Invalid report ID.")
    const report = await interviewReportModel.findOne({ _id: id, user })
    if (!report) throw new HttpError(404, "Interview report not found.")
    return report
}

async function generateInterViewReportController(req, res) {
    const parsed = profile.safeParse(req.body)
    if (!parsed.success) throw new HttpError(400, "Enter a job description and keep both fields within 5,000 characters.")
    const { selfDescription, jobDescription } = parsed.data
    if (!req.file && !selfDescription) throw new HttpError(400, "Add a resume or self-description.")
    const resume = req.file ? await extractResume(req.file) : ""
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

    const { buffer, mode, reason, preview } = await generateResumePdf({
        resume, jobDescription, selfDescription, standardOnly: req.query.mode === "standard"
    })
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

module.exports = { generateInterViewReportController, getInterviewReportByIdController, getAllInterviewReportsController, generateResumePdfController }
