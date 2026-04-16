import mongoose from "mongoose";

export async function connectDB(uri: string) {
  try {
    if (!uri) {
      throw new Error("MONGO_URI is not set");
    }

    await mongoose.connect(uri);
    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB connection error:", err);
    process.exit(1);
  }
}
