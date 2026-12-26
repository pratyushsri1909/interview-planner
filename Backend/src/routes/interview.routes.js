const express = require("express")
const authMiddleware = require("../middlewares/auth.middleware")
const interviewController = require("../controllers/interview.controller")
const upload = require("../middlewares/file.middleware")
const { rateLimit } = require("express-rate-limit")

const interviewRouter = express.Router()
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
interviewRouter.post("/", authMiddleware.authUser, requireDemoConfirmation, generationLimit, upload, interviewController.generateInterViewReportController)

/**
 * @route GET /api/interview/report/:interviewId
 * @description get interview report by interviewId.
 * @access private
 */
interviewRouter.get("/report/:interviewId", authMiddleware.authUser, interviewController.getInterviewReportByIdController)


/**
 * @route GET /api/interview/
 * @description get all interview reports of logged in user.
 * @access private
 */
interviewRouter.get("/", authMiddleware.authUser, interviewController.getAllInterviewReportsController)


/**
 * @route POST /api/interview/resume/pdf/:interviewReportId
 * @description generate resume pdf on the basis of user self description, resume content and job description.
 * @access private
 */
interviewRouter.post("/resume/pdf/:interviewReportId", authMiddleware.authUser, (req, res, next) => {
    if (req.query.mode === "standard") return next()
    requireDemoConfirmation(req, res, next)
}, generationLimit, interviewController.generateResumePdfController)



module.exports = interviewRouter
