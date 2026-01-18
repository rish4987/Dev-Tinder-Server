import express from "express";
import mongoose from "mongoose";
import authMiddleware from "../middlewares/auth.js";
import ConnectionRequest from "../models/connectionRequest.js";
import User from "../models/user.js";

const connectionRouter = express.Router();


connectionRouter.get("/users/requests", authMiddleware, async (req, res) => {
  try {
    const loggedInUserId = req.user?._id;

    if (!loggedInUserId || !mongoose.Types.ObjectId.isValid(loggedInUserId)) {
      return res.status(401).json({
        message: "Unauthorized user",
      });
    }

    const requests = await ConnectionRequest.find({
      toUserId: loggedInUserId,
      status: "interested",
    })
      .populate(
        "fromUserId",
        "firstName lastName photoUrl age gender skills about"
      )
      .sort({ createdAt: -1 });

    return res.status(200).json({
      requests,
      count: requests.length,
    });
  } catch (error) {
    console.error("GET /users/requests error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
});


connectionRouter.get("/users/connections", authMiddleware, async (req, res) => {
  try {
    const loggedInUserId = req.user?._id;

    if (!loggedInUserId || !mongoose.Types.ObjectId.isValid(loggedInUserId)) {
      return res.status(401).json({
        message: "Unauthorized user",
      });
    }

    const connections = await ConnectionRequest.find({
      $or: [
        { fromUserId: loggedInUserId, status: "accepted" },
        { toUserId: loggedInUserId, status: "accepted" },
      ],
    }).populate(
      "fromUserId toUserId",
      "firstName lastName photoUrl age gender skills about"
    );

    const normalizedConnections = connections.map((req) =>
      req.fromUserId._id.toString() === loggedInUserId.toString()
        ? req.toUserId
        : req.fromUserId
    );

    return res.status(200).json({
      connections: normalizedConnections,
      count: normalizedConnections.length,
    });
  } catch (error) {
    console.error("GET /users/connections error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
});

connectionRouter.get("/users/feed", authMiddleware, async (req, res) => {
  try {
    const loggedInUserId = req.user?._id;

    if (!loggedInUserId || !mongoose.Types.ObjectId.isValid(loggedInUserId)) {
      return res.status(401).json({
        message: "Unauthorized user",
      });
    }

    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const limit = Math.min(parseInt(req.query.limit) || 10, 50);
    const skip = (page - 1) * limit;

    const interactions = await ConnectionRequest.find({
      $or: [
        { fromUserId: loggedInUserId },
        { toUserId: loggedInUserId },
      ],
    }).select("fromUserId toUserId");

    const excludeUserIds = new Set();
    interactions.forEach((r) => {
      excludeUserIds.add(r.fromUserId.toString());
      excludeUserIds.add(r.toUserId.toString());
    });

    excludeUserIds.add(loggedInUserId.toString());

    const [users, total] = await Promise.all([
      User.find({
        _id: { $nin: Array.from(excludeUserIds) },
      })
        .skip(skip)
        .limit(limit)
        .select("firstName lastName photoUrl age gender skills about"),

      User.countDocuments({
        _id: { $nin: Array.from(excludeUserIds) },
      }),
    ]);

    return res.status(200).json({
      users,
      page,
      limit,
      total,
      hasNextPage: skip + users.length < total,
    });
  } catch (error) {
    console.error("GET /users/feed error:", error);
    return res.status(500).json({
      message: "Internal server error",
    });
  }
});

export default connectionRouter;
