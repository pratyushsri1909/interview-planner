const mongoose = require("mongoose")

// Only parsed plan inputs are kept while a job is active. PDF jobs retain
// an existing report ID and the selected line numbers, never a PDF file.
const generationSchema = new mongoose.Schema({
    user: { type: mongoose.Schema.Types.ObjectId, required: true },
    scope: { type: String, required: true },
    key: { type: String, required: true },
    kind: { type: String, enum: ["plan", "resume"], required: true },
    fingerprint: { type: String, required: true },
    input: mongoose.Schema.Types.Mixed,
    report: mongoose.Schema.Types.ObjectId,
    prepared: mongoose.Schema.Types.Mixed,
    state: { type: String, enum: ["queued", "running", "done", "failed"], default: "queued" },
    availableAt: { type: Date, default: Date.now },
    attempts: { type: Number, default: 0 },
    failure: { status: Number, message: String },
    expiresAt: { type: Date, required: true }
}, { timestamps: true })

generationSchema.index({ scope: 1, user: 1, key: 1 }, { unique: true })
generationSchema.index({ scope: 1, state: 1, availableAt: 1 })
generationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 })
module.exports = mongoose.model("Generation", generationSchema)
