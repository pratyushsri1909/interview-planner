const { MongoMemoryServer } = require("mongodb-memory-server-core")
const { createServer } = require("node:http")
const { once } = require("node:events")
const { randomBytes } = require("node:crypto")
const mongoose = require("mongoose")
const connectToDB = require("../src/config/database")

async function startTestApp(t, { browser = false, live = false } = {}) {
    process.env.NODE_ENV = browser ? "production" : "test"
    process.env.JWT_SECRET = randomBytes(48).toString("hex")
    if (!live) delete process.env.GOOGLE_GENAI_API_KEY
    // Allow a cold Windows mongod startup while Chrome or other tests are running.
    const db = await MongoMemoryServer.create({
        binary: { version: process.env.MONGOMS_VERSION || "8.2.11" },
        instance: { launchTimeout: 60000 }
    })
    const server = createServer()
    t.after(async () => {
        server.close()
        server.closeAllConnections()
        await mongoose.disconnect()
        await db.stop()
    })
    process.env.MONGO_URI = db.getUri("interview_test")
    server.listen(0, "127.0.0.1")
    await once(server, "listening")
    const url = "http://127.0.0.1:" + server.address().port
    process.env.CLIENT_ORIGIN = url
    const app = require("../src/app")
    await connectToDB()
    server.on("request", app)
    return url
}

// A stored record for testing reads in an isolated database. Never used by the AI client.
const savedPlan = {
    title: "Test engineer",
    jobDescription: "Maintain browser tests",
    selfDescription: "I write JavaScript tests",
    matchScore: 68,
    technicalQuestions: [{ question: "What is a unit test?", intention: "Test design", answer: "Test one unit." }],
    behavioralQuestions: [{ question: "How do you collaborate?", intention: "Teamwork", answer: "Pair with a teammate." }],
    skillGaps: [{ skill: "Performance testing", severity: "medium" }],
    preparationPlan: [{ day: 1, focus: "Testing", tasks: ["Write a test"] }]
}

module.exports = { startTestApp, savedPlan }
