import mongoose from "mongoose";
import * as models from "../models/index.js";

const ensureCollections = async () => {
  const modelList = Object.values(models);

  await Promise.all(
    modelList.map(async (model) => {
      await model.createCollection();
      await model.init();
    })
  );

  // console.log(
  //   `MongoDB collections ready (${modelList.length}): ${modelList
  //     .map((m) => m.collection.collectionName)
  //     .join(", ")}`
  // );

  console.log("MongoDB Connected")
};

const connectDB = async () => {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    console.warn("MONGO_URI is not set in .env; skipping MongoDB connection.");
    return null;
  }

  try {
    const conn = await mongoose.connect(mongoUri);
    console.log(`MongoDB connected: ${conn.connection.host}`);
    await ensureCollections();
    return conn;
  } catch (error) {
    console.error("MongoDB connection error:", error.message);
    process.exit(1);
  }
};

export { ensureCollections };
export default connectDB;
