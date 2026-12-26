const PDFDocument = require("pdfkit")
const { resolve } = require("node:path")

// Keep the free instance within its memory budget. Use the same verified
// source lines as the preview, without starting a browser for every request.
module.exports = function hostedPdf(blocks) {
    return new Promise((resolvePdf, reject) => {
        const doc = new PDFDocument({ size: "A4", margins: { top: 55, bottom: 55, left: 46, right: 46 } })
        const chunks = []
        doc.on("error", reject)
        doc.on("data", chunk => chunks.push(chunk))
        doc.on("end", () => resolvePdf(Buffer.concat(chunks)))
        for (const weight of [400, 700]) {
            doc.registerFont(String(weight), resolve(__dirname, "../../../Frontend/public/fonts/manrope-" + weight + ".ttf"))
        }
        for (const [kind, text] of blocks) {
            if (!text) continue
            const section = kind === "h2"
            if (section && doc.y > doc.page.height - doc.page.margins.bottom - 54) doc.addPage()
            if (section) doc.moveDown(0.35)
            doc.font(section || kind === "h1" ? "700" : "400")
                .fontSize(({ h1: 21, h2: 13, contact: 10, p: 11 })[kind])
                .fillColor(section ? "#18536a" : "#192434")
                .text(text, { lineGap: 2, features: { liga: false } })
                .moveDown(0.36)
        }
        doc.end()
    })
}
