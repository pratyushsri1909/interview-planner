const mongoose = require("mongoose")



async function connectToDB() {

    try {
        await mongoose.connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 15000 })
        await Promise.all(Object.values(mongoose.models).map(model => model.init()))

        console.log("Connected to Database")
    }
    catch (err) {
        throw Error(`MongoDB startup failed (${err.name}). Check MONGO_URI, connectivity and indexes.`)
    }
}

module.exports = connectToDB
