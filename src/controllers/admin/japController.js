import { DailyJapRecord, JapSession } from "../../models/index.js";

export const getJapRecords = async (req, res) => {
  try {
    const { userId = "", mantraId = "", date = "", source = "", page = 1, limit = 30 } = req.query;

    const filter = {};
    if (userId) filter.userId = userId;
    if (mantraId) filter.mantraId = mantraId;
    if (date) filter.date = date;
    if (source && source !== "all") filter.source = source;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      DailyJapRecord.find(filter)
        .populate("userId", "name email")
        .populate("mantraId", "title")
        .sort({ date: -1, updatedAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      DailyJapRecord.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum);

    return res.status(200).json({
      success: true,
      message: "Daily Jap records fetched",
      data: {
        items,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages,
          hasMore: pageNum < totalPages,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch daily Jap records",
    });
  }
};

export const updateJapRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const { count, source } = req.body;

    const record = await DailyJapRecord.findById(id);
    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Jap record not found",
      });
    }

    if (count !== undefined) {
      const parsedCount = parseInt(count, 10);
      if (Number.isNaN(parsedCount) || parsedCount < 0) {
        return res.status(400).json({
          success: false,
          message: "Count must be a non-negative integer",
        });
      }
      record.count = parsedCount;
    }

    if (source && ["counter", "manual", "session"].includes(source)) {
      record.source = source;
    }

    record.lastUpdated = new Date();
    await record.save();

    const populated = await DailyJapRecord.findById(record._id)
      .populate("userId", "name email")
      .populate("mantraId", "title")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Jap record updated successfully",
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update Jap record",
    });
  }
};

export const deleteJapRecord = async (req, res) => {
  try {
    const { id } = req.params;
    const record = await DailyJapRecord.findByIdAndDelete(id);

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Jap record not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Jap record deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete Jap record",
    });
  }
};

export const getSessions = async (req, res) => {
  try {
    const { userId = "", status = "all", date = "", page = 1, limit = 30 } = req.query;

    const filter = {};
    if (userId) filter.userId = userId;
    if (status !== "all") filter.status = status;
    if (date) filter.date = date;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 30));
    const skip = (pageNum - 1) * limitNum;

    const [items, total] = await Promise.all([
      JapSession.find(filter)
        .populate("userId", "name email")
        .populate("mantraId", "title")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      JapSession.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limitNum);

    return res.status(200).json({
      success: true,
      message: "Jap sessions fetched",
      data: {
        items,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages,
          hasMore: pageNum < totalPages,
        },
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch sessions",
    });
  }
};

export const deleteSession = async (req, res) => {
  try {
    const { id } = req.params;
    const session = await JapSession.findByIdAndDelete(id);

    if (!session) {
      return res.status(404).json({
        success: false,
        message: "Session not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Session deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete session",
    });
  }
};
