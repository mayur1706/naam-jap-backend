import { Achievement, DailyNote, Goal, Reminder } from "../../models/index.js";

const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

const buildPagination = (total, page, limit) => {
  const totalPages = Math.ceil(total / limit);
  return {
    total,
    page,
    limit,
    totalPages,
    hasMore: page < totalPages,
  };
};

export const getGoals = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);

    const [items, total] = await Promise.all([
      Goal.find()
        .populate("userId", "name email")
        .populate("mantraId", "title")
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Goal.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      message: "Goals fetched",
      data: {
        items,
        pagination: buildPagination(total, page, limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch goals",
    });
  }
};

export const updateGoal = async (req, res) => {
  try {
    const { id } = req.params;
    const { dailyTarget, monthlyTarget, yearlyTarget } = req.body;

    const goal = await Goal.findById(id);
    if (!goal) {
      return res.status(404).json({
        success: false,
        message: "Goal record not found",
      });
    }

    if (dailyTarget !== undefined) goal.dailyTarget = Math.max(1, parseInt(dailyTarget, 10) || 108);
    if (monthlyTarget !== undefined) goal.monthlyTarget = Math.max(1, parseInt(monthlyTarget, 10) || 3240);
    if (yearlyTarget !== undefined) goal.yearlyTarget = Math.max(1, parseInt(yearlyTarget, 10) || 39420);

    await goal.save();
    const populated = await Goal.findById(goal._id)
      .populate("userId", "name email")
      .populate("mantraId", "title")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Goal updated successfully",
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update goal",
    });
  }
};

export const getNotes = async (req, res) => {
  try {
    const { search = "" } = req.query;
    const { page, limit, skip } = parsePagination(req.query);

    const filter = {};
    if (search.trim()) {
      filter.noteText = new RegExp(search.trim(), "i");
    }

    const [items, total] = await Promise.all([
      DailyNote.find(filter)
        .populate("userId", "name email")
        .populate("mantraId", "title")
        .sort({ date: -1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      DailyNote.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Daily notes fetched",
      data: {
        items,
        pagination: buildPagination(total, page, limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch notes",
    });
  }
};

export const deleteNote = async (req, res) => {
  try {
    const { id } = req.params;
    const note = await DailyNote.findByIdAndDelete(id);

    if (!note) {
      return res.status(404).json({
        success: false,
        message: "Note not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Note deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete note",
    });
  }
};

export const getReminders = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query);

    const [items, total] = await Promise.all([
      Reminder.find()
        .populate("userId", "name email")
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Reminder.countDocuments(),
    ]);

    return res.status(200).json({
      success: true,
      message: "Reminders fetched",
      data: {
        items,
        pagination: buildPagination(total, page, limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch reminders",
    });
  }
};

export const updateReminder = async (req, res) => {
  try {
    const { id } = req.params;
    const { daily, evening, custom, targetIncompleteReminder } = req.body;

    const reminder = await Reminder.findById(id);
    if (!reminder) {
      return res.status(404).json({
        success: false,
        message: "Reminder settings not found",
      });
    }

    if (daily) reminder.daily = { ...reminder.daily.toObject(), ...daily };
    if (evening) reminder.evening = { ...reminder.evening.toObject(), ...evening };
    if (custom) reminder.custom = { ...reminder.custom.toObject(), ...custom };
    if (typeof targetIncompleteReminder === "boolean") {
      reminder.targetIncompleteReminder = targetIncompleteReminder;
    }

    await reminder.save();
    const populated = await Reminder.findById(reminder._id)
      .populate("userId", "name email")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Reminder preferences updated",
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update reminder",
    });
  }
};

export const getAchievements = async (req, res) => {
  try {
    const { status = "all" } = req.query;
    const { page, limit, skip } = parsePagination(req.query);

    const filter = {};
    if (status === "unlocked") filter.unlocked = true;
    if (status === "locked") filter.unlocked = false;

    const [items, total, summary] = await Promise.all([
      Achievement.find(filter)
        .populate("userId", "name email")
        .sort({ unlocked: -1, countRequired: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Achievement.countDocuments(filter),
      Achievement.aggregate([
        {
          $group: {
            _id: "$achievementId",
            titleKey: { $first: "$titleKey" },
            type: { $first: "$type" },
            countRequired: { $first: "$countRequired" },
            icon: { $first: "$icon" },
            totalUsers: { $sum: 1 },
            unlockedCount: {
              $sum: { $cond: [{ $eq: ["$unlocked", true] }, 1, 0] },
            },
          },
        },
        { $sort: { countRequired: 1 } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      message: "Achievements fetched",
      data: {
        items,
        summary,
        pagination: buildPagination(total, page, limit),
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch achievements",
    });
  }
};
