const multer = require("multer")


const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024,
        fieldSize: 200000, files: 1, fields: 3, parts: 5
    }
})


const parse = upload.single("resume")
module.exports = (req, res, next) => {
    parse(req, res, error => {
        if (error && !(error instanceof multer.MulterError)) {
            return res.status(400).json({ message: "Could not read the upload. Try again." })
        }
        next(error)
    })
}
