const path = require("node:path")
require("dotenv").config({ path: path.join(__dirname, ".env"), quiet: true })
if (process.env.RENDER === "true") {
    process.env.NODE_ENV = "production"
    process.env.CLIENT_ORIGIN ||= process.env.RENDER_EXTERNAL_URL
}
const connectToDB = require("./src/config/database")

async function start() {
    const port = Number(process.env.PORT || 3000)
    const origin = process.env.CLIENT_ORIGIN || "http://localhost:5173"
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error("Invalid PORT")
    if (!process.env.MONGO_URI) throw Error("Set MONGO_URI in Backend/.env")
    if ((process.env.JWT_SECRET || "").trim().length < 32) throw Error("Set a random JWT_SECRET of at least 32 characters")
    if (new URL(origin).origin !== origin || !/^https?:/.test(origin)) throw Error("Invalid CLIENT_ORIGIN")
    const production = process.env.NODE_ENV === "production"
    if (production && !origin.startsWith("https://")) throw Error("Production CLIENT_ORIGIN must use HTTPS")
    if (!process.env.GOOGLE_GENAI_API_KEY?.trim()) console.warn("Gemini is unconfigured. Generation will return 503.")

    const app = require("./src/app")
    app.locals.initializing = true
    app.listen(port, production ? "0.0.0.0" : "localhost", error => {
        if (error) {
            console.error("Unable to listen on port", port, error.code)
            process.exit(1)
        }
        console.log("Server is running on port", port)
    })
    // Serve the SPA during cold starts, while API routes wait for MongoDB and indexes.
    for (let attempt = 1; ; attempt++) {
        try {
            await connectToDB()
            break
        } catch (err) {
            if (attempt >= 3) throw err
            console.warn("Database startup delayed", attempt)
            await new Promise(resolve => setTimeout(resolve, attempt * 2000))
        }
    }
    app.locals.initializing = false
    require("./src/services/generation.service").startWorker()
}

start().catch(error => {
    console.error("Startup failed:", error.message)
    process.exit(1)
})
