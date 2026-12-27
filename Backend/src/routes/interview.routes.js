const express = require("express")
const authMiddleware = require("../middlewares/auth.middleware")
const interviewController = require("../controllers/interview.controller")
const upload = require("../middlewares/file.middleware")
const { rateLimit } = require("express-rate-limit")

const interviewRouter = express.Router()
interviewRouter.use(authMiddleware.authUser, (req, res, next) => {
    if (req.get("X-Account-Id") && req.get("X-Account-Id") !== req.user.id) {
        return res.status(409).json({ message: "Your account changed. Reload the page and sign in again." })
    }
    next()
})
function requireDemoConfirmation(req, res, next) {
    if (process.env.RENDER === "true" && req.get("X-Demo-Eligibility") !== "confirmed") {
        return res.status(400).json({ message: "Confirm eligibility and remove personal information before using Gemini." })
    }
    next()
}
const generationLimit = rateLimit({
    windowMs: 60000, limit: 10, keyGenerator: req => req.user.id,
    message: { message: "Please wait one minute before generating another document." }
})



/**
 * @route POST /api/interview/
 * @description generate new interview report on the basis of user self description,resume pdf and job description.
 * @access private
 */
interviewRouter.post("/", requireDemoConfirmation, generationLimit, upload, interviewController.generateInterViewReportController)
interviewRouter.post("/review", generationLimit, upload, interviewController.reviewProfile)
interviewRouter.get("/jobs/:key", interviewController.generationStatus)
interviewRouter.get("/jobs/:key/pdf", generationLimit, interviewController.downloadGeneration)

/**
 * @route GET /api/interview/report/:interviewId
 * @description get interview report by interviewId.
 * @access private
 */
interviewRouter.get("/report/:interviewId", interviewController.getInterviewReportByIdController)


/**
 * @route GET /api/interview/
 * @description get all interview reports of logged in user.
 * @access private
 */
interviewRouter.get("/", interviewController.getAllInterviewReportsController)


/**
 * @route POST /api/interview/resume/pdf/:interviewReportId
 * @description generate resume pdf on the basis of user self description, resume content and job description.
 * @access private
 */
interviewRouter.post("/resume/pdf/:interviewReportId", (req, res, next) => {
    if (req.query.mode === "standard") return next()
    requireDemoConfirmation(req, res, next)
}, generationLimit, interviewController.generateResumePdfController)



module.exports = interviewRouter
