const express = require("express")
const cookieParser = require("cookie-parser")
const cors = require("cors")
const path = require("node:path")
const mongoose = require("mongoose")
const multer = require("multer")
const { rateLimit } = require("express-rate-limit")
const { HttpError } = require("./middlewares/errors")
const authRouter = require("./routes/auth.routes")
const interviewRouter = require("./routes/interview.routes")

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
    res.set("Cache-Control", "no-store")
    if (req.get("Origin") && req.get("Origin") !== origin) {
        return res.status(403).json({ message: "Unexpected request origin." })
    }
    next()
}, cors({ origin, credentials: true }), express.json({ limit: "64kb" }), cookieParser())

app.get("/api/health", (req, res) => {
    const ready = mongoose.connection.readyState === 1
    res.status(ready ? 200 : 503).json({ ready, aiConfigured: Boolean(process.env.GOOGLE_GENAI_API_KEY?.trim()) })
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
    if (err.code === 11000) return res.status(409).json({ message: "Username or email already registered." })
    if (err instanceof multer.MulterError) {
        const large = ["LIMIT_FILE_SIZE", "LIMIT_FIELD_VALUE"].includes(err.code)
        return res.status(large ? 413 : 400).json({ message: large
            ? "Upload a file up to 5 MB and keep each text field within 5,000 characters."
            : "Upload one resume in the resume field." })
    }
    if (err.type === "entity.parse.failed") return res.status(400).json({ message: "Invalid JSON." })
    if (err.type === "entity.too.large") return res.status(413).json({ message: "Request too large." })
    console.error("Request failed", req.method, err.name, err.code)
    res.status(500).json({ message: "Something went wrong. Please try again." })
})

module.exports = app
