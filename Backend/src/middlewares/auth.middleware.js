const jwt = require("jsonwebtoken")
const tokenBlacklistModel = require("../models/blacklist.model")
const userModel = require("../models/user.model")

async function authUser(req, res, next) {
    const token = req.cookies.token
    const unauthorized = () => res.status(401).json({ message: "Please sign in again." })
    if (!token) return unauthorized()

    let decoded
    try {
        decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] })
    } catch {
        return unauthorized()
    }
    if (await tokenBlacklistModel.exists({ token })) return unauthorized()
    req.user = await userModel.findById(decoded.id).select("username email")
    if (!req.user) return unauthorized()
    next()
}

module.exports = { authUser }
