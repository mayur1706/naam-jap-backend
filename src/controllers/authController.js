import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Mantra, User } from "../models/index.js";

const DEFAULT_MANTRAS = [
  { title: "Radha Radha", subtitle: "राधा राधा", isDefault: true, isFavourite: true },
  { title: "Ram Ram", subtitle: "राम राम", isDefault: false, isFavourite: false },
  { title: "Om Namah Shivaya", subtitle: "ॐ नमः शिवाय", isDefault: false, isFavourite: false },
  { title: "Hare Krishna", subtitle: "हरे कृष्ण", isDefault: false, isFavourite: false },
  { title: "Om", subtitle: "ॐ", isDefault: false, isFavourite: false },
];

const signToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: "30d",
  });
};

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  avatar: user.avatar || "",
  language: user.language || "en",
  themeMode: user.themeMode || "light",
  activeMantraId: user.activeMantraId || null,
  createdAt: user.createdAt,
});

export const ensureDefaultMantras = async (userId) => {
  let mantras = await Mantra.find({ userId, isActive: true }).sort({
    isDefault: -1,
    createdAt: 1,
  });

  if (mantras.length === 0) {
    const docs = DEFAULT_MANTRAS.map((m) => ({
      userId,
      title: m.title,
      subtitle: m.subtitle,
      isDefault: m.isDefault,
      isFavourite: m.isFavourite,
      isActive: true,
    }));
    mantras = await Mantra.insertMany(docs);
  }

  return mantras;
};

export const register = async (req, res) => {
  try {
    const name = String(req.body?.name || "").trim();
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (name.length < 2) {
      return res.status(400).json({
        success: false,
        message: "Please enter your name (at least 2 characters).",
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters.",
      });
    }

    const existing = await User.findOne({ email, isDeleted: false });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists. Please login.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email,
      password: hashedPassword,
      authProvider: "local",
      lastLoginAt: new Date(),
    });

    const mantras = await ensureDefaultMantras(user._id);
    const defaultMantra = mantras.find((m) => m.isDefault) || mantras[0];
    if (defaultMantra) {
      user.activeMantraId = defaultMantra._id;
      await user.save();
    }

    const token = signToken(user._id);

    return res.status(201).json({
      success: true,
      message: "Account created successfully.",
      token,
      user: formatUser(user),
      mantras,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Registration failed.",
    });
  }
};

export const login = async (req, res) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    const password = String(req.body?.password || "");

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address.",
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: "Please enter your password.",
      });
    }

    const user = await User.findOne({ email, isDeleted: false }).select("+password");
    if (!user || !user.password) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is deactivated. Please contact support.",
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const mantras = await ensureDefaultMantras(user._id);
    if (!user.activeMantraId && mantras[0]) {
      user.activeMantraId = (mantras.find((m) => m.isDefault) || mantras[0])._id;
    }
    user.lastLoginAt = new Date();
    await user.save();

    const token = signToken(user._id);

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token,
      user: formatUser(user),
      mantras,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Login failed.",
    });
  }
};

export const getMe = async (req, res) => {
  try {
    const mantras = await ensureDefaultMantras(req.userId);
    const user = req.user;

    if (!user.activeMantraId && mantras[0]) {
      user.activeMantraId = (mantras.find((m) => m.isDefault) || mantras[0])._id;
      await user.save();
    }

    return res.status(200).json({
      success: true,
      user: formatUser(user),
      mantras,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to load user profile.",
    });
  }
};
