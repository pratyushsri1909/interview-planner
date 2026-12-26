const { z } = require("zod")
const { HttpError } = require("../middlewares/errors")

function sourceExcerpt(quote, sources) {
    const normalize = value => value.normalize("NFKC").replace(/\s+/g, " ").trim()
    const excerpt = normalize(quote).replace(/^["“](.*)["”]$/u, "$1")
    for (const source of sources.filter(Boolean)) {
        const original = normalize(source)
        if (!original || excerpt.length < Math.min(8, original.length)) continue
        // Display the source spelling even if the model changed capitalization.
        const index = original.toLowerCase().indexOf(excerpt.toLowerCase())
        if (index >= 0) {
            const match = original.slice(index, index + excerpt.length)
            if (match.toLowerCase() === excerpt.toLowerCase()) return match
        }
    }
    throw new HttpError(502, "The plan could not be verified against your inputs. Please retry.")
}

// Only the order and grouping come from Gemini. All candidate text comes from the supplied profile.
const lineNumber = z.number().int().positive()
const selectionSchema = z.object({
    nameLine: z.number().int().nonnegative().describe("Line number for the candidate name, or 0 if absent"),
    contactLines: z.array(lineNumber).max(8),
    sections: z.array(z.object({
        title: z.enum(["Profile", "Skills", "Experience", "Projects", "Education", "Certifications", "Languages", "Publications", "Achievements", "Awards", "Volunteering", "Additional Information"]),
        paragraphs: z.array(z.object({
            first: lineNumber.describe("First source line, inclusive"),
            last: lineNumber.describe("Last source line, inclusive, equal to first for a single line")
        })).min(1).max(100)
    })).min(1).max(12)
})

class InvalidSelection extends Error {}

function selectedResume(lines, selection) {
    const { nameLine, contactLines, sections } = selectionSchema.parse(selection)
    const used = new Set()
    function read(first, last = first) {
        if (last < first || last > lines.length) throw new InvalidSelection("Invalid source range")
        for (let index = first; index <= last; index++) {
            if (used.has(index)) throw new InvalidSelection("Repeated source line")
            used.add(index)
        }
        return lines.slice(first - 1, last).join(" ")
    }
    return {
        heading: nameLine ? read(nameLine) : "Résumé",
        contact: contactLines.map(n => read(n)).join("\n"),
        sections: sections.map(({ title, paragraphs }) => ({
            title, lines: paragraphs.map(({ first, last }) => read(first, last))
        }))
    }
}

module.exports = { sourceExcerpt, selectionSchema, selectedResume, InvalidSelection }
