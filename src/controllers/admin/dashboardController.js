import {
  Achievement,
  DailyJapRecord,
  DailyNote,
  Goal,
  JapSession,
  Mantra,
  User,
} from "../../models/index.js";

const getLocalDateKey = (dateObj = new Date()) => {
  const year = dateObj.getFullYear();
  const month = String(dateObj.getMonth() + 1).padStart(2, "0");
  const day = String(dateObj.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

export const getDashboardOverview = async (req, res) => {
  try {
    const requestedDays = parseInt(req.query.days, 10);
    const trendDays = [7, 14, 30].includes(requestedDays) ? requestedDays : 14;

    const todayKey = getLocalDateKey();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - (trendDays - 1));
    const startDateKey = getLocalDateKey(startDate);

    const [
      totalUsers,
      activeUsers,
      totalMantras,
      totalNotes,
      totalGoals,
      unlockedAchievements,
      japAgg,
      todayAgg,
      sessionAgg,
      dailyTrendRaw,
      topMantrasRaw,
      recentSessions,
      recentUsers,
    ] = await Promise.all([
      User.countDocuments({ isDeleted: false }),
      User.countDocuments({ isDeleted: false, isActive: true }),
      Mantra.countDocuments({ isActive: true }),
      DailyNote.countDocuments(),
      Goal.countDocuments(),
      Achievement.countDocuments({ unlocked: true }),
      DailyJapRecord.aggregate([
        { $group: { _id: null, total: { $sum: "$count" } } },
      ]),
      DailyJapRecord.aggregate([
        { $match: { date: todayKey } },
        { $group: { _id: null, total: { $sum: "$count" } } },
      ]),
      JapSession.aggregate([
        {
          $group: {
            _id: null,
            totalSessions: { $sum: 1 },
            totalDurationSeconds: { $sum: "$durationSeconds" },
            totalSessionJaps: { $sum: "$count" },
          },
        },
      ]),
      DailyJapRecord.aggregate([
        { $match: { date: { $gte: startDateKey } } },
        {
          $group: {
            _id: "$date",
            totalCount: { $sum: "$count" },
            uniqueUsers: { $addToSet: "$userId" },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      DailyJapRecord.aggregate([
        {
          $group: {
            _id: "$mantraId",
            totalCount: { $sum: "$count" },
            recordsCount: { $sum: 1 },
          },
        },
        { $sort: { totalCount: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: "mantras",
            localField: "_id",
            foreignField: "_id",
            as: "mantra",
          },
        },
        { $unwind: { path: "$mantra", preserveNullAndEmptyArrays: true } },
      ]),
      JapSession.find()
        .populate("userId", "name email avatar")
        .populate("mantraId", "title")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
      User.find({ isDeleted: false })
        .select("name email language themeMode isActive createdAt")
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    const trendMap = new Map(
      dailyTrendRaw.map((item) => [
        item._id,
        {
          date: item._id,
          totalCount: item.totalCount,
          activeUsers: item.uniqueUsers.length,
        },
      ])
    );

    const dailyTrend = [];
    for (let i = trendDays - 1; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = getLocalDateKey(d);
      dailyTrend.push(
        trendMap.get(key) || { date: key, totalCount: 0, activeUsers: 0 }
      );
    }

    const topMantras = topMantrasRaw.map((item) => ({
      mantraId: item._id,
      title: item.mantra?.title || "Unknown Mantra",
      subtitle: item.mantra?.subtitle || "",
      totalCount: item.totalCount,
      recordsCount: item.recordsCount,
    }));

    return res.status(200).json({
      success: true,
      message: "Dashboard overview fetched",
      data: {
        summary: {
          totalUsers,
          activeUsers,
          totalMantras,
          totalLifetimeJap: japAgg[0]?.total || 0,
          todayTotalJap: todayAgg[0]?.total || 0,
          totalSessions: sessionAgg[0]?.totalSessions || 0,
          totalSessionMinutes: Math.round(
            (sessionAgg[0]?.totalDurationSeconds || 0) / 60
          ),
          totalNotes,
          totalGoals,
          unlockedAchievements,
        },
        trendDays,
        dailyTrend,
        topMantras,
        recentSessions,
        recentUsers,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to load dashboard overview",
    });
  }
};
