const { PDFParse } = require("pdf-parse")
const { fromBufferPromise } = require("yauzl")
const { SaxesParser } = require("saxes")
const { HttpError } = require("../middlewares/errors")

async function pdfText(buffer) {
    const parser = new PDFParse({ data: new Uint8Array(buffer) })
    try {
        const result = await parser.getText({ first: 21 })
        if (result.total > 20) throw new HttpError(400, "Choose a resume of up to 20 pages.")
        return result.pages.map(page => page.text).join("\n")
    } finally {
        await parser.destroy()
    }
}

// Read only Word's main document. Ignore attachments, links and embedded media.
async function docxText(buffer) {
    const archive = await fromBufferPromise(buffer)
    const limit = 4 * 1024 * 1024
    try {
        if (archive.entryCount > 2000) throw Error("Too many entries")
        for await (const entry of archive.eachEntry()) {
            if (entry.fileName !== "word/document.xml") continue
            if (entry.uncompressedSize > limit) throw Error("Document too large")
            const stream = await archive.openReadStreamPromise(entry)
            const parser = new SaxesParser({ xmlns: true })
            let inText = false
            let text = ""
            parser.on("doctype", () => { throw Error("Unsupported document type") })
            parser.on("opentag", tag => {
                inText = tag.local === "t"
                if (["tab", "br"].includes(tag.local)) text += " "
            })
            parser.on("text", value => { if (inText) text += value })
            parser.on("closetag", tag => {
                inText = false
                if (tag.local === "p") text += "\n"
            })
            let size = 0
            const decoder = new TextDecoder("utf-8", { fatal: true })
            for await (const chunk of stream) {
                size += chunk.length
                if (size > limit) throw Error("Document too large")
                parser.write(decoder.decode(chunk, { stream: true }))
            }
            parser.write(decoder.decode()).close()
            return text
        }
        throw Error("Missing Word document")
    } finally {
        archive.close()
    }
}

async function extractResume({ originalname, buffer }) {
    let text
    try {
        if (/\.pdf$/i.test(originalname) && buffer.subarray(0, 5).toString() === "%PDF-") {
            text = await pdfText(buffer)
        } else if (/\.docx$/i.test(originalname) && buffer.subarray(0, 2).toString() === "PK") {
            text = await docxText(buffer)
        } else {
            throw new HttpError(400, "Choose a valid PDF or DOCX resume.")
        }
    } catch (error) {
        if (error instanceof HttpError) throw error
        throw new HttpError(400, "Could not read this file. Use an unlocked PDF or DOCX, or enter a self-description.")
    }
    text = text.trim()
    if (!text) throw new HttpError(400, "No text found. Upload a text-based resume or enter a self-description.")
    if (text.length > 50000) throw new HttpError(400, "Resume text exceeds 50,000 characters.")
    return text
}

module.exports = { extractResume }
