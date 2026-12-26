const { mkdirSync } = require("node:fs")
const { resolve } = require("node:path")
const { MongoMemoryServer } = require("mongodb-memory-server-core")

async function start() {
    const dbPath = resolve(__dirname, "../../.local/mongodb")
    mkdirSync(dbPath, { recursive: true })
    const db = await MongoMemoryServer.create({
        // Keep existing local database files on their original server version.
        binary: { version: process.env.MONGOMS_VERSION || "8.2.11" },
        instance: {
            ip: "127.0.0.1", port: 27017, portGeneration: false, dbPath,
            storageEngine: "wiredTiger", launchTimeout: 60000
        },
        spawn: { windowsHide: true }
    })
    console.log("Local development MongoDB listening at", db.getUri("interview_ai"))
    for (const signal of ["SIGINT", "SIGTERM"]) {
        process.once(signal, () => db.stop({ doCleanup: false }))
    }
}

start().catch(error => {
    console.error("Could not start local MongoDB:", error.message)
    process.exitCode = 1
})
