import jwt from "jsonwebtoken";
import User from "../models/user.js";

const JWT_SECRET = process.env.JWT_SECRET || "jwt_secret_key";

const authMiddleware = async (req, res, next) => {
  try {
    const token = req.cookies?.token || req.headers?.authorization?.replace("Bearer ", "");

    if (!token) {
      return res.status(401).json({ 
        message: "Authentication required. Please log in again.",
        code: "NO_TOKEN"
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    if (!decoded.userId) {
      return res.status(401).json({ 
        message: "Invalid token format",
        code: "INVALID_TOKEN"
      });
    }

    const user = await User.findById(decoded.userId).select("-password");

    if (!user) {
      return res.status(401).json({ 
        message: "User not found. Please log in again.",
        code: "USER_NOT_FOUND"
      });
    }

    req.user = user;
    req.userId = user._id;

    next();
  } catch (error) {
    console.error("Auth middleware error:", error);

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ 
        message: "Invalid token. Please log in again.",
        code: "INVALID_TOKEN"
      });
    }

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ 
        message: "Token expired. Please log in again.",
        code: "TOKEN_EXPIRED"
      });
    }

    return res.status(401).json({ 
      message: "Authentication failed. Please log in again.",
      code: "AUTH_FAILED"
    });
  }
};

export default authMiddleware;