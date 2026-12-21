import { DailyJapRecord, Mantra, User } from "../../models/index.js";

export const getMantras = async (req, res) => {
  try {
    const {
      search = "",
      userId = "",
      favourite = "all",
      page = 1,
      limit = 20,
    } = req.query;

    const filter = {};
    if (search.trim()) {
      const regex = new RegExp(search.trim(), "i");
      filter.$or = [{ title: regex }, { subtitle: regex }];
    }
    if (userId) filter.userId = userId;
    if (favourite === "true") filter.isFavourite = true;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [mantras, total] = await Promise.all([
      Mantra.find(filter)
        .populate("userId", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      Mantra.countDocuments(filter),
    ]);

    const mantraIds = mantras.map((m) => m._id);
    const countsRaw = await DailyJapRecord.aggregate([
      { $match: { mantraId: { $in: mantraIds } } },
      { $group: { _id: "$mantraId", totalJap: { $sum: "$count" }, daysCount: { $sum: 1 } } },
    ]);

    const countMap = new Map(countsRaw.map((c) => [String(c._id), c]));

    const items = mantras.map((m) => {
      const stat = countMap.get(String(m._id));
      return {
        ...m,
        totalJap: stat?.totalJap || 0,
        daysCount: stat?.daysCount || 0,
      };
    });

    const totalPages = Math.ceil(total / limitNum);

    return res.status(200).json({
      success: true,
      message: "Mantras fetched",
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
      message: error.message || "Failed to fetch mantras",
    });
  }
};

export const createMantra = async (req, res) => {
  try {
    const { userId, title, subtitle = "", isDefault = false, isFavourite = false } = req.body;

    if (!userId || !title?.trim()) {
      return res.status(400).json({
        success: false,
        message: "userId and mantra title are required",
      });
    }

    const user = await User.findOne({ _id: userId, isDeleted: false });
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "Target user not found",
      });
    }

    if (isDefault) {
      await Mantra.updateMany({ userId }, { $set: { isDefault: false } });
    }

    const mantra = await Mantra.create({
      userId,
      title: title.trim(),
      subtitle: subtitle.trim() || title.trim(),
      isDefault: Boolean(isDefault),
      isFavourite: Boolean(isFavourite),
    });

    const populated = await Mantra.findById(mantra._id).populate("userId", "name email").lean();

    return res.status(201).json({
      success: true,
      message: "Mantra created successfully",
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to create mantra",
    });
  }
};

export const updateMantra = async (req, res) => {
  try {
    const { id } = req.params;
    const { title, subtitle, isDefault, isFavourite, isActive } = req.body;

    const mantra = await Mantra.findById(id);
    if (!mantra) {
      return res.status(404).json({
        success: false,
        message: "Mantra not found",
      });
    }

    if (isDefault === true) {
      await Mantra.updateMany(
        { userId: mantra.userId, _id: { $ne: mantra._id } },
        { $set: { isDefault: false } }
      );
    }

    if (title !== undefined && title.trim()) mantra.title = title.trim();
    if (subtitle !== undefined) mantra.subtitle = subtitle.trim();
    if (typeof isDefault === "boolean") mantra.isDefault = isDefault;
    if (typeof isFavourite === "boolean") mantra.isFavourite = isFavourite;
    if (typeof isActive === "boolean") mantra.isActive = isActive;

    await mantra.save();
    const populated = await Mantra.findById(mantra._id).populate("userId", "name email").lean();

    return res.status(200).json({
      success: true,
      message: "Mantra updated successfully",
      data: populated,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to update mantra",
    });
  }
};

export const deleteMantra = async (req, res) => {
  try {
    const { id } = req.params;
    const mantra = await Mantra.findByIdAndDelete(id);

    if (!mantra) {
      return res.status(404).json({
        success: false,
        message: "Mantra not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Mantra deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to delete mantra",
    });
  }
};
