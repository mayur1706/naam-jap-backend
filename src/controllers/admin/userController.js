import bcrypt from "bcryptjs";
import {
  Achievement,
  DailyJapRecord,
  DailyNote,
  Goal,
  JapSession,
  Mantra,
  Reminder,
  User,
} from "../../models/index.js";

export const getUsers = async (req, res) => {
  try {
    const { search = "", status = "all", language = "all", page = 1, limit = 20 } = req.query;

    const filter = { isDeleted: false };
    if (search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [{ name: regex }, { email: regex }];
    }
    if (status === "active") filter.isActive = true;
    if (status === "inactive") filter.isActive = false;
    if (language === "en" || language === "hi") filter.language = language;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("-password -resetPasswordToken -resetPasswordExpires")
        .populate("activeMantraId", "title")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      User.countDocuments(filter),
    ]);

    const userIds = users.map((u) => u._id);

    const [japTotals, mantraCounts, sessionCounts] = await Promise.all([
      DailyJapRecord.aggregate([
        { $match: { userId: { $in: userIds } } },
        { $group: { _id: "$userId", totalJap: { $sum: "$count" }, activeDays: { $sum: 1 } } },
      ]),
      Mantra.aggregate([
        { $match: { userId: { $in: userIds }, isActive: true } },
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]),
      JapSession.aggregate([
        { $match: { userId: { $in: userIds } } },
        { $group: { _id: "$userId", count: { $sum: 1 } } },
      ]),
    ]);

    const japMap = new Map(japTotals.map((x) => [String(x._id), x]));
    const mantraMap = new Map(mantraCounts.map((x) => [String(x._id), x.count]));
    const sessionMap = new Map(sessionCounts.map((x) => [String(x._id), x.count]));

    const items = users.map((user) => {
      const idStr = String(user._id);
      const japInfo = japMap.get(idStr);
      return {
        ...user,
        stats: {
          totalJap: japInfo?.totalJap || 0,
          activeDays: japInfo?.activeDays || 0,
          mantrasCount: mantraMap.get(idStr) || 0,
          sessionsCount: sessionMap.get(idStr) || 0,
        },
      };
    });

    const totalPages = Math.ceil(total / limitNum);

    return res.status(200).json({
      success: true,
      message: "Users fetched",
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
      message: error.message || "Failed to fetch users",
    });
  }
};

export const getUserById = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findOne({ _id: id, isDeleted: false })
      .select("-password -resetPasswordToken -resetPasswordExpires")
      .populate("activeMantraId", "title subtitle")
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const [mantras, goals, recentRecords, recentSessions, notes, reminder, achievements] =
      await Promise.all([
        Mantra.find({ userId: id }).sort({ isDefault: -1, createdAt: -1 }).lean(),
        Goal.find({ userId: id }).lean(),
        DailyJapRecord.find({ userId: id })
          .populate("mantraId", "title")
          .sort({ date: -1 })
          .limit(20)
          .lean(),
        JapSession.find({ userId: id }).sort({ createdAt: -1 }).limit(15).lean(),
        DailyNote.find({ userId: id })
          .populate("mantraId", "title")
          .sort({ date: -1 })
          .limit(15)
          .lean(),
        Reminder.findOne({ userId: id }).lean(),
        Achievement.find({ userId: id }).sort({ countRequired: 1 }).lean(),
      ]);

    return res.status(200).json({
      success: true,
      message: "User details fetched",
      data: {
        user,
        mantras,
        goals,
        recentRecords,
        recentSessions,
        notes,
        reminder,
        achievements,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to fetch user details",
    });
  }
};

export const createUser = async (req, res) => {
  try {
    const { name, email, password, language = "en", themeMode = "light" } = req.body;

    if (!name || !email) {
      return res.status(400).json({
        success: false,
        message: "Name and email are required",
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({
        success: false,
        message: "A user with this email already exists",
      });
    }

    const hashedPassword = password ? await bcrypt.hash(password, 10) : null;

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      language,
      themeMode,
      isActive: true,
    });

    const defaultMantra = await Mantra.create({
      userId: user._id,
      title: "Hare Krishna",
      subtitle:
        "Hare Krishna Hare Krishna Krishna Krishna Hare Hare, Hare Rama Hare Rama Rama Rama Hare Hare",
      isDefault: true,
      isFavourite: true,
    });

    user.activeMantraId = defaultMantra._id;
    await user.save();

    await Goal.create({ userId: user._id, mantraId: null });
    await Reminder.create({ userId: user._id });

    return res.status(201).json({
      success: true,
      message: "User created successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create user",
    });
  }
};

export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, email, language, themeMode, isActive } = req.body;

    const user = await User.findOne({ _id: id, isDeleted: false });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (email && email.toLowerCase().trim() !== user.email) {
      const normalizedEmail = email.toLowerCase().trim();
      const duplicate = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: id },
      });
      if (duplicate) {
        return res.status(400).json({
          success: false,
          message: "Email is already in use",
        });
      }
      user.email = normalizedEmail;
    }

    if (name !== undefined) user.name = name.trim();
    if (language === "en" || language === "hi") user.language = language;
    if (themeMode === "light" || themeMode === "dark") user.themeMode = themeMode;
    if (typeof isActive === "boolean") user.isActive = isActive;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "User updated successfully",
      data: user,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update user",
    });
  }
};

export const toggleUserStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findOne({ _id: id, isDeleted: false });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.isActive = !user.isActive;
    await user.save();

    return res.status(200).json({
      success: true,
      message: `User ${user.isActive ? "activated" : "deactivated"} successfully`,
      data: { _id: user._id, isActive: user.isActive },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update user status",
    });
  }
};

export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    const user = await User.findOne({ _id: id, isDeleted: false });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    user.isDeleted = true;
    user.isActive = false;
    await user.save();

    return res.status(200).json({
      success: true,
      message: "User removed successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete user",
    });
  }
};
