const { readFileSync, writeFileSync } = require("node:fs")
const { resolve } = require("node:path")
const { randomBytes } = require("node:crypto")

const target = resolve(__dirname, "../.env")
const template = readFileSync(resolve(__dirname, "../../.env.example"), "utf8")
try {
    writeFileSync(target, template.replace("JWT_SECRET=", "JWT_SECRET=" + randomBytes(48).toString("hex")), {
        flag: "wx", mode: 0o600
    })
    console.log("Created Backend/.env with a local session secret. Configure Gemini there to enable generation.")
} catch (error) {
    if (error.code !== "EEXIST") throw error
    console.log("Preserved existing Backend/.env. Review .env.example for any missing settings.")
}
