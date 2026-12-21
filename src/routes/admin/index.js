import express from "express";
import { adminAuthMiddleware } from "../../middleware/authMiddleware.js";
import upload from "../../middleware/upload.js";
import {
  changeAdminPassword,
  getAdminProfile,
  loginAdmin,
  logoutAdmin,
  updateAdminProfile,
} from "../../controllers/admin/authController.js";
import { getDashboardOverview } from "../../controllers/admin/dashboardController.js";
import {
  createUser,
  deleteUser,
  getUserById,
  getUsers,
  toggleUserStatus,
  updateUser,
} from "../../controllers/admin/userController.js";
import {
  createMantra,
  deleteMantra,
  getMantras,
  updateMantra,
} from "../../controllers/admin/mantraController.js";
import {
  deleteJapRecord,
  deleteSession,
  getJapRecords,
  getSessions,
  updateJapRecord,
} from "../../controllers/admin/japController.js";
import {
  deleteNote,
  getAchievements,
  getGoals,
  getNotes,
  getReminders,
  updateGoal,
  updateReminder,
} from "../../controllers/admin/engagementController.js";

const router = express.Router();

// Public Admin Auth Route
router.post("/auth/login", loginAdmin);

// All routes below require authenticated Admin JWT
router.use(adminAuthMiddleware);

// Admin Profile & Auth
router.get("/auth/me", getAdminProfile);
router.put("/auth/profile", upload.single("profileImage"), updateAdminProfile);
router.put("/auth/change-password", changeAdminPassword);
router.post("/auth/logout", logoutAdmin);

// Dashboard
router.get("/dashboard", getDashboardOverview);

// Users
router.get("/users", getUsers);
router.get("/users/:id", getUserById);
router.post("/users", createUser);
router.put("/users/:id", updateUser);
router.patch("/users/:id/status", toggleUserStatus);
router.delete("/users/:id", deleteUser);

// Mantras
router.get("/mantras", getMantras);
router.post("/mantras", createMantra);
router.put("/mantras/:id", updateMantra);
router.delete("/mantras/:id", deleteMantra);

// Daily Jap Records
router.get("/jap-records", getJapRecords);
router.put("/jap-records/:id", updateJapRecord);
router.delete("/jap-records/:id", deleteJapRecord);

// Jap Sessions
router.get("/sessions", getSessions);
router.delete("/sessions/:id", deleteSession);

// Goals, Notes, Reminders, Achievements
router.get("/goals", getGoals);
router.put("/goals/:id", updateGoal);
router.get("/notes", getNotes);
router.delete("/notes/:id", deleteNote);
router.get("/reminders", getReminders);
router.put("/reminders/:id", updateReminder);
router.get("/achievements", getAchievements);

export default router;
