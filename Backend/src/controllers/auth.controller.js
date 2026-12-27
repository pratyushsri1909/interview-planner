const userModel = require("../models/user.model")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const { randomUUID } = require("node:crypto")
const { z } = require("zod")
const tokenBlacklistModel = require("../models/blacklist.model")

const loginFields = z.object({
    email: z.string().trim().email().max(254),
    password: z.string().min(1).max(1024)
})
const registration = loginFields.extend({
    username: z.string().trim().min(2).max(50),
    password: z.string().min(8).refine(value => Buffer.byteLength(value) <= 72)
})
const cookieOptions = { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" }

function publicUser({ _id, username, email }) {
    return { id: _id, username, email }
}

function startSession(res, user, status, message) {
    const token = jwt.sign(
        { id: user._id, username: user.username },
        process.env.JWT_SECRET,
        { expiresIn: "1d", jwtid: randomUUID() }
    )
    res.cookie("token", token, { ...cookieOptions, maxAge: 86400000 })
    res.status(status).json({ message, user: publicUser(user) })
}

async function registerUserController(req, res) {
    const fields = registration.safeParse(req.body)
    if (!fields.success) {
        if (typeof req.body?.password === "string" && Buffer.byteLength(req.body.password) > 72) {
            return res.status(400).json({ message: "That password is too long. Please choose a shorter one." })
        }
        return res.status(400).json({ message: "Use a 2–50 character username, a valid email and a password of at least 8 characters." })
    }
    const { username, password } = fields.data
    const email = fields.data.email.toLowerCase()
    const exists = await userModel.exists({ $or: [{ username }, { email }] })
        .collation({ locale: "en", strength: 2 })
    if (exists) return res.status(409).json({ message: "Username or email already registered." })

    const user = await userModel.create({ username, email, password: await bcrypt.hash(password, 10) })
    startSession(res, user, 201, "User registered successfully.")
}

async function loginUserController(req, res) {
    const fields = loginFields.safeParse(req.body)
    if (!fields.success) return res.status(400).json({ message: "Enter a valid email and password." })
    const { email, password } = fields.data
    // Prefer exact matches for accounts created before email normalization.
    const user = await userModel.findOne({ email }) ||
        await userModel.findOne({ email }).collation({ locale: "en", strength: 2 })
    if (!user || !await bcrypt.compare(password, user.password)) {
        return res.status(401).json({ message: "Invalid email or password." })
    }
    startSession(res, user, 200, "User logged in successfully.")
}

async function logoutUserController(req, res) {
    const token = req.cookies.token
    if (token) {
        try {
            jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] })
            await tokenBlacklistModel.create({ token })
        } catch (error) {
            if (!(error instanceof jwt.JsonWebTokenError)) throw error
        }
    }
    res.clearCookie("token", cookieOptions)
    res.json({ message: "User logged out successfully." })
}

async function getMeController(req, res) {
    res.json({ message: "User details fetched successfully.", user: publicUser(req.user) })
}

module.exports = { registerUserController, loginUserController, logoutUserController, getMeController }
