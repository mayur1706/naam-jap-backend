import jwt from "jsonwebtoken";
import { Admin, User } from "../models/index.js";

const extractBearerToken = (req) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return null;
  }
  return authHeader.split(" ")[1];
};

const verifyTokenPayload = (token, res) => {
  if (!process.env.JWT_SECRET) {
    res.status(500).json({
      success: false,
      message: "JWT_SECRET is not configured on the server",
    });
    return null;
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (!decoded?.id) {
      res.status(401).json({
        success: false,
        message: "Invalid authentication token",
      });
      return null;
    }
    return decoded;
  } catch (error) {
    const message =
      error.name === "TokenExpiredError"
        ? "Authentication token has expired"
        : "Invalid authentication token";
    res.status(401).json({
      success: false,
      message,
    });
    return null;
  }
};

/**
 * Verifies the Bearer JWT for mobile app users and attaches req.user & req.userId.
 */
const authMiddleware = async (req, res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Authorization token is missing",
    });
  }

  const decoded = verifyTokenPayload(token, res);
  if (!decoded) return;

  try {
    const user = await User.findOne({ _id: decoded.id, isDeleted: false }).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "User account is deactivated",
      });
    }

    req.user = user;
    req.userId = user._id;
    return next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Authentication check failed",
    });
  }
};

/**
 * Verifies the Bearer JWT for Admin Panel users and attaches req.admin & req.adminId.
 */
const adminAuthMiddleware = async (req, res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Admin authorization token is missing",
    });
  }

  const decoded = verifyTokenPayload(token, res);
  if (!decoded) return;

  try {
    const admin = await Admin.findOne({ _id: decoded.id, isDeleted: false }).select("-password");

    if (!admin) {
      return res.status(401).json({
        success: false,
        message: "Admin account not found",
      });
    }

    if (!admin.isActive) {
      return res.status(403).json({
        success: false,
        message: "Admin account is deactivated",
      });
    }

    req.admin = admin;
    req.adminId = admin._id;
    return next();
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Admin authentication check failed",
    });
  }
};

export { authMiddleware, adminAuthMiddleware };
export default authMiddleware;
