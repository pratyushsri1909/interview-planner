// A best-effort check for obvious contact details. Names and confidential
// information still need human review. Do not log matched text.
const rules = [
    ["email", /(?:mailto:)?[\p{L}\d._%+'-]{0,128}[ \t]{0,3}@[ \t]{0,3}[^\s@<>|,;]+?\.[^\s@<>|,;]+/giu],
    ["LinkedIn link", /(?:https?:\/\/)?(?:[\w-]+\.)?linkedin\.com\/(?:in|pub)\/[^\s|,;<>]+/gi],
    ["GitHub link", /(?:https?:\/\/)?(?:www\.)?github\.com\/[^\s|,;<>]+/gi],
    ["phone-like number", /(?<!\d)(?:\+?[ \t]?)?\(?(?:\d[ \t().-]{0,3}){9,14}\d\)?(?!\d)/g]
]

function cleanField(original) {
    const removed = []
    let value = original.normalize("NFKC").replace(/[\u200b\u2060\ufeff]/g, "")
    for (const [type, pattern] of rules) {
        value = value.replace(pattern, () => {
            if (!removed.includes(type)) removed.push(type)
            return "\u0000"
        })
    }
    if (!removed.length) return { value: original, removed }
    value = value.split(/\r?\n/).map(line => {
        if (!line.includes("\u0000")) return line
        const text = line.replace(/\b(?:e-?mail|mobile|phone|tel|call|linkedin|github|contact)\b[ \t:.-]*\u0000/gi, "\u0000")
            .replace(/\u0000/g, " ").trim()
            .replace(/^[\s|•,;]+/, "")
            .replace(/[ \t]+/g, " ").trim()
        let end = text.length
        while (end && /[\s|•,;]/.test(text[end - 1])) end--
        return text.slice(0, end)
    }).join("\n").trim()
    return { value, removed }
}

function reviewContacts(fields) {
    const cleaned = {}
    const removed = {}
    for (const [name, input] of Object.entries(fields)) {
        const result = cleanField(input || "")
        cleaned[name] = result.value
        if (result.removed.length) removed[name] = result.removed
    }
    return { cleaned, removed }
}

module.exports = { reviewContacts, cleanField }
