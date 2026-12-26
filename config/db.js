const mongoose = require("mongoose");

const connectDB = async () => {
    try {
        let mongoURI;

        if (process.env.NODE_ENV === "production") {
            mongoURI = process.env.ATLAS_MONGODB_URI;
        } else {
            mongoURI = process.env.LOCAL_MONGODB_URL;
        }

        if (!mongoURI) {
            throw new Error("MongoDB connection URL is missing in environment variables");
        }

        await mongoose.connect(mongoURI);

        if (process.env.NODE_ENV === "production") {
            console.log("MongoDB Atlas connected successfully");
        } else {
            console.log("MongoDB Local connected successfully");
        }

    } catch (error) {
        console.error("MongoDB connection failed:", error.message);
        process.exit(1);
    }
};

module.exports = connectDB;