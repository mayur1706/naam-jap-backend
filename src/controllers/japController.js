import mongoose from "mongoose";
import { DailyJapRecord, Mantra, User } from "../models/index.js";
import { ensureDefaultMantras } from "./authController.js";

const MALA_SIZE = 108;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const getServerTodayKey = () => {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
};

const formatDisplayDate = (dateKey) => {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  return dt.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const computeStatsFromRecords = (recordsMap, todayKey) => {
  const values = Object.values(recordsMap);
  const totalLifetime = values.reduce((sum, r) => sum + (Number(r.count) || 0), 0);
  const activeDays = values.filter((r) => (Number(r.count) || 0) > 0).length;

  const hasCount = (key) => (Number(recordsMap[key]?.count) || 0) > 0;
  let streak = 0;

  // Build cursor from client/server todayKey
  const [ty, tm, td] = todayKey.split("-").map(Number);
  const cursor = new Date(ty, (tm || 1) - 1, td || 1);

  const toKey = (dateObj) => {
    const y = dateObj.getFullYear();
    const m = String(dateObj.getMonth() + 1).padStart(2, "0");
    const d = String(dateObj.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  if (!hasCount(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (hasCount(toKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    totalLifetime,
    totalMalas: Math.floor(totalLifetime / MALA_SIZE),
    activeDays,
    streak,
  };
};

const resolveMantraForUser = async (userId, mantraIdParam) => {
  if (mantraIdParam && mongoose.Types.ObjectId.isValid(mantraIdParam)) {
    const found = await Mantra.findOne({
      _id: mantraIdParam,
      userId,
      isActive: true,
    });
    if (found) return found;
  }

  const mantras = await ensureDefaultMantras(userId);
  const user = await User.findById(userId).select("activeMantraId");
  if (user?.activeMantraId) {
    const active = mantras.find(
      (m) => String(m._id) === String(user.activeMantraId)
    );
    if (active) return active;
  }
  return mantras.find((m) => m.isDefault) || mantras[0];
};

const buildRecordsMap = (docs) => {
  const map = {};
  for (const doc of docs) {
    map[doc.date] = {
      id: doc._id,
      date: doc.date,
      displayDate: doc.displayDate || formatDisplayDate(doc.date),
      count: Number(doc.count) || 0,
      mantraId: doc.mantraId,
      source: doc.source || "counter",
      updatedAt: doc.lastUpdated || doc.updatedAt,
    };
  }
  return map;
};

export const getMantras = async (req, res) => {
  try {
    const mantras = await ensureDefaultMantras(req.userId);
    return res.status(200).json({
      success: true,
      mantras,
      activeMantraId: req.user?.activeMantraId || mantras[0]?._id || null,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch mantras.",
    });
  }
};

export const selectMantra = async (req, res) => {
  try {
    const { mantraId } = req.body || {};
    if (!mantraId || !mongoose.Types.ObjectId.isValid(mantraId)) {
      return res.status(400).json({
        success: false,
        message: "Valid mantraId is required.",
      });
    }

    const mantra = await Mantra.findOne({
      _id: mantraId,
      userId: req.userId,
      isActive: true,
    });

    if (!mantra) {
      return res.status(404).json({
        success: false,
        message: "Mantra not found.",
      });
    }

    await User.findByIdAndUpdate(req.userId, { activeMantraId: mantra._id });

    return res.status(200).json({
      success: true,
      activeMantraId: mantra._id,
      mantra,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update selected mantra.",
    });
  }
};

export const getRecords = async (req, res) => {
  try {
    const mantra = await resolveMantraForUser(req.userId, req.query.mantraId);
    const todayKey = DATE_REGEX.test(req.query.today || "")
      ? req.query.today
      : getServerTodayKey();

    const docs = await DailyJapRecord.find({
      userId: req.userId,
      mantraId: mantra._id,
    }).sort({ date: -1 });

    const records = buildRecordsMap(docs);
    const stats = computeStatsFromRecords(records, todayKey);

    return res.status(200).json({
      success: true,
      mantraId: mantra._id,
      records,
      stats,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch daily Jap records.",
    });
  }
};

export const upsertRecord = async (req, res) => {
  try {
    const dateKey = String(req.params.date || "").trim();
    if (!DATE_REGEX.test(dateKey)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format.",
      });
    }

    const rawCount = req.body?.count;
    const count = Number(rawCount);
    if (!Number.isFinite(count) || !Number.isInteger(count) || count < 0) {
      return res.status(400).json({
        success: false,
        message: "Count must be a non-negative whole number.",
      });
    }

    const source = ["counter", "manual", "session"].includes(req.body?.source)
      ? req.body.source
      : "counter";

    const todayKey = getServerTodayKey();
    if (dateKey !== todayKey) {
      return res.status(403).json({
        success: false,
        message: "You can only update today's Naam Jap count. Previous days are locked.",
      });
    }

    const mantra = await resolveMantraForUser(req.userId, req.body?.mantraId);

    const record = await DailyJapRecord.findOneAndUpdate(
      {
        userId: req.userId,
        mantraId: mantra._id,
        date: dateKey,
      },
      {
        $set: {
          count,
          source,
          displayDate: formatDisplayDate(dateKey),
          lastUpdated: new Date(),
        },
      },
      {
        new: true,
        upsert: true,
        runValidators: true,
      }
    );

    const allDocs = await DailyJapRecord.find({
      userId: req.userId,
      mantraId: mantra._id,
    }).sort({ date: -1 });

    const records = buildRecordsMap(allDocs);
    const stats = computeStatsFromRecords(records, todayKey);

    return res.status(200).json({
      success: true,
      record: records[record.date],
      records,
      stats,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to save daily Jap record.",
    });
  }
};

export const deleteRecord = async (req, res) => {
  try {
    const dateKey = String(req.params.date || "").trim();
    if (!DATE_REGEX.test(dateKey)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format.",
      });
    }

    const todayKey = getServerTodayKey();
    if (dateKey !== todayKey) {
      return res.status(403).json({
        success: false,
        message: "Previous days' records are locked and cannot be deleted.",
      });
    }

    const mantra = await resolveMantraForUser(req.userId, req.query.mantraId);

    await DailyJapRecord.findOneAndDelete({
      userId: req.userId,
      mantraId: mantra._id,
      date: dateKey,
    });

    const allDocs = await DailyJapRecord.find({
      userId: req.userId,
      mantraId: mantra._id,
    }).sort({ date: -1 });

    const records = buildRecordsMap(allDocs);
    const stats = computeStatsFromRecords(records, todayKey);

    return res.status(200).json({
      success: true,
      message: "Record deleted successfully.",
      records,
      stats,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete daily Jap record.",
    });
  }
};
