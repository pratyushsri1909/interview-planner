const express = require("express")
const cookieParser = require("cookie-parser")
const cors = require("cors")
const path = require("node:path")
const mongoose = require("mongoose")
const multer = require("multer")
const { randomUUID } = require("node:crypto")
const { rateLimit } = require("express-rate-limit")
const { HttpError } = require("./middlewares/errors")
const authRouter = require("./routes/auth.routes")
const interviewRouter = require("./routes/interview.routes")
const { validKey } = require("./services/generation.service")

const app = express()
const origin = process.env.CLIENT_ORIGIN || "http://localhost:5173"
app.disable("x-powered-by")
if (process.env.RENDER === "true") app.set("trust proxy", 1)
app.use((req, res, next) => {
    res.set("X-Content-Type-Options", "nosniff")
    res.set("Referrer-Policy", "same-origin")
    res.set("X-Frame-Options", "DENY")
    next()
})
app.use("/api", (req, res, next) => {
    const trace = randomUUID()
    const start = Date.now()
    res.set("X-Request-Id", trace)
    res.once("close", () => {
        if (!res.writableFinished || res.statusCode >= 500 || (req.method === "POST" && req.originalUrl.startsWith("/api/interview"))) {
            const key = req.get("Idempotency-Key")
            const job = validKey(key) ? key : "-"
            console.info("api", trace, req.method, req.route?.path || "unmatched",
                res.writableFinished ? res.statusCode : "disconnected", "elapsedMs", Date.now() - start, "job", job)
        }
    })
    res.set("Cache-Control", "no-store")
    if (req.get("Origin") && req.get("Origin") !== origin) {
        return res.status(403).json({ message: "Unexpected request origin." })
    }
    next()
}, cors({ origin, credentials: true }), express.json({ limit: "64kb" }), cookieParser())

const isReady = () => mongoose.connection.readyState === 1 && app.locals.initializing !== true
app.get("/api/health", (req, res) => {
    res.set("X-Generation-Protocol", "jobs-v1")
    const ready = isReady()
    res.status(ready ? 200 : 503).json({ ready, aiConfigured: Boolean(process.env.GOOGLE_GENAI_API_KEY?.trim()) })
})
app.use("/api", (req, res, next) => {
    if (isReady()) return next()
    res.set("Retry-After", "3").status(503).json({ message: "Database connection is starting. Please wait a moment.", retryable: true })
})

app.use(["/api/auth/login", "/api/auth/register"], rateLimit({
    windowMs: 15 * 60 * 1000, limit: 25, skipSuccessfulRequests: true,
    message: { message: "Too many attempts. Try again in 15 minutes." }
}))
app.use("/api/auth", authRouter)
app.use("/api/interview", interviewRouter)
app.use("/api", (req, res) => res.status(404).json({ message: "Unknown API route." }))

if (process.env.NODE_ENV === "production") {
    const dist = path.resolve(__dirname, "../../Frontend/dist")
    app.use(express.static(dist))
    app.get("/{*path}", (req, res) => res.sendFile("index.html", { root: dist }))
}

app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    if (err instanceof HttpError) return res.status(err.status).json({ message: err.message })
    if (err.name?.startsWith("MongoNetwork") || err.name === "MongooseServerSelectionError") {
        return res.status(503).json({ message: "Database connection interrupted. Please retry.", retryable: true })
    }
    if (err.code === 11000) return res.status(409).json({ message: "Username or email already registered." })
    if (err instanceof multer.MulterError) {
        const large = ["LIMIT_FILE_SIZE", "LIMIT_FIELD_VALUE"].includes(err.code)
        return res.status(large ? 413 : 400).json({ message: large
            ? "Upload a file up to 5 MB. Keep résumé text within 50,000 characters and other fields within 5,000 each."
            : "Upload one resume in the resume field." })
    }
    if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON." })
    if (err.type === "entity.too.large") return res.status(413).json({ message: "Request too large." })
    console.error("Request failed", req.method, err.name, err.code)
    res.status(500).json({ message: "Something went wrong. Please try again." })
})

module.exports = app
