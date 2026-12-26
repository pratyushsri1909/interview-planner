const { test } = require("node:test")
const assert = require("node:assert/strict")
const { generateResumePdf } = require("../src/services/ai.service")
const { extractResume } = require("../src/services/resume.service")

test("hosted PDF renderer preserves source text in standard and tailored mode", async t => {
    const previous = process.env.RENDER
    process.env.RENDER = "true"
    t.after(() => {
        if (previous === undefined) delete process.env.RENDER
        else process.env.RENDER = previous
    })
    const lines = Array.from({ length: 60 }, (_, i) => "React & Node.js — résumé " + (i + 1))
    for (const standardOnly of [true, false]) {
        const result = await generateResumePdf({ resume: lines.join("\n"), standardOnly }, async () => ({
            nameLine: 0, contactLines: [],
            sections: [{ title: "Projects", paragraphs: lines.map((_, i) => ({ first: i + 1, last: i + 1 })) }]
        }))
        assert.equal(result.mode, standardOnly ? "standard" : "tailored")
        const text = await extractResume({ originalname: "resume.pdf", buffer: result.buffer })
        for (const line of lines) assert.ok(text.includes(line), line)
    }
})
