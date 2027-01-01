import express from "express";
import authMiddleware from "../middleware/authMiddleware.js";
import { getMe, login, register } from "../controllers/authController.js";
import {
  deleteRecord,
  getMantras,
  getRecords,
  selectMantra,
  upsertRecord,
} from "../controllers/japController.js";

const router = express.Router();

// Public Auth Routes
router.post("/auth/register", register);
router.post("/auth/login", login);

// Protected User Profile Route
router.get("/auth/me", authMiddleware, getMe);

// Protected Naam Jap Mantra & Daily Record Routes
router.get("/jap/mantras", authMiddleware, getMantras);
router.patch("/jap/mantras/select", authMiddleware, selectMantra);
router.get("/jap/records", authMiddleware, getRecords);
router.put("/jap/records/:date", authMiddleware, upsertRecord);
router.delete("/jap/records/:date", authMiddleware, deleteRecord);

export default router;
