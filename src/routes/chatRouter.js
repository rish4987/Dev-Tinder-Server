// src/routes/chatRouter.js
import express from "express";
import mongoose from "mongoose";
import authMiddleware from "../middlewares/auth.js";
import Message from "../models/message.js";
import User from "../models/user.js";
import ConnectionRequest from "../models/connectionRequest.js";

const chatRouter = express.Router();

/* ================= HELPERS ================= */

// Generate consistent chatId
const generateChatId = (userId1, userId2) => {
  const ids = [userId1.toString(), userId2.toString()].sort();
  return `chat_${ids[0]}_${ids[1]}`;
};

// Extract userIds from chatId
const parseChatId = (chatId) => {
  if (typeof chatId !== "string" || !chatId.startsWith("chat_")) {
    return null;
  }
  const parts = chatId.replace("chat_", "").split("_");
  if (parts.length !== 2) return null;
  return { userId1: parts[0], userId2: parts[1] };
};

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

chatRouter.get("/chat/:identifier", authMiddleware, async (req, res) => {
  try {
    const loggedInUserId = req.user._id;
    const { identifier } = req.params;

    let otherUserId;
    let chatId;

    if (identifier.startsWith("chat_")) {
      const parsed = parseChatId(identifier);
      if (!parsed) {
        return res.status(400).json({ 
          message: "Invalid chat ID format" 
        });
      }

      if (parsed.userId1 === loggedInUserId.toString()) {
        otherUserId = parsed.userId2;
      } else if (parsed.userId2 === loggedInUserId.toString()) {
        otherUserId = parsed.userId1;
      } else {
        return res.status(403).json({ 
          message: "You are not part of this chat" 
        });
      }

      chatId = identifier;
    } else {
      if (!isValidObjectId(identifier)) {
        return res.status(400).json({ 
          message: "Invalid user ID format" 
        });
      }

      otherUserId = identifier;

      if (loggedInUserId.toString() === otherUserId) {
        return res.status(400).json({ 
          message: "Cannot chat with yourself" 
        });
      }

      chatId = generateChatId(loggedInUserId, otherUserId);
    }

    if (!isValidObjectId(otherUserId)) {
      return res.status(400).json({ 
        message: "Invalid user ID" 
      });
    }

    const otherUser = await User.findById(otherUserId).select(
      "firstName lastName photoUrl"
    );

    if (!otherUser) {
      return res.status(404).json({ 
        message: "User not found" 
      });
    }

    const connection = await ConnectionRequest.findOne({
      status: "accepted",
      $or: [
        { fromUserId: loggedInUserId, toUserId: otherUserId },
        { fromUserId: otherUserId, toUserId: loggedInUserId },
      ],
    });

    if (!connection) {
      return res.status(403).json({
        message: "You can only chat with accepted connections",
      });
    }

    const totalMessages = await Message.countDocuments({ chatId });

    return res.status(200).json({
      chatId,
      otherUser: {
        _id: otherUser._id,
        firstName: otherUser.firstName,
        lastName: otherUser.lastName,
        photoUrl: otherUser.photoUrl,
      },
      totalMessages,
      isConnected: true,
    });
  } catch (error) {
    console.error("GET /chat/:identifier error:", error);
    res.status(500).json({ 
      message: "Internal server error",
      error: process.env.NODE_ENV === "development" ? error.message : undefined
    });
  }
});


chatRouter.get(
  "/chat/:identifier/messages",
  authMiddleware,
  async (req, res) => {
    try {
      const loggedInUserId = req.user._id;
      const { identifier } = req.params;

      let chatId;
      let otherUserId;

      if (identifier.startsWith("chat_")) {
        const parsed = parseChatId(identifier);
        if (!parsed) {
          return res.status(400).json({ 
            message: "Invalid chat ID format" 
          });
        }

        if (parsed.userId1 === loggedInUserId.toString()) {
          otherUserId = parsed.userId2;
        } else if (parsed.userId2 === loggedInUserId.toString()) {
          otherUserId = parsed.userId1;
        } else {
          return res.status(403).json({ 
            message: "You are not part of this chat" 
          });
        }

        chatId = identifier;
      } else {
        if (!isValidObjectId(identifier)) {
          return res.status(400).json({ 
            message: "Invalid user ID format" 
          });
        }

        otherUserId = identifier;
        chatId = generateChatId(loggedInUserId, otherUserId);
      }

      const page = Math.max(parseInt(req.query.page) || 1, 1);
      const limit = Math.min(parseInt(req.query.limit) || 50, 100);
      const skip = (page - 1) * limit;

      const messages = await Message.find({ chatId })
        .populate("senderId", "firstName lastName photoUrl")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean();

      const orderedMessages = messages.reverse();

      await Message.updateMany(
        {
          chatId,
          receiverId: loggedInUserId,
          status: { $ne: "seen" },
        },
        { $set: { status: "seen" } }
      );

      return res.status(200).json({
        messages: orderedMessages,
        pagination: {
          page,
          limit,
          total: orderedMessages.length,
          hasMore: messages.length === limit,
        },
      });
    } catch (error) {
      console.error("GET /chat/:identifier/messages error:", error);
      res.status(500).json({ 
        message: "Internal server error",
        error: process.env.NODE_ENV === "development" ? error.message : undefined
      });
    }
  }
);


chatRouter.get(
  "/chat/conversations",
  authMiddleware,
  async (req, res) => {
    try {
      const userId = req.user._id;

      const messages = await Message.find({
        $or: [{ senderId: userId }, { receiverId: userId }],
      })
        .sort({ createdAt: -1 })
        .populate("senderId", "firstName lastName photoUrl")
        .populate("receiverId", "firstName lastName photoUrl")
        .lean();

      const map = new Map();

      for (const msg of messages) {
        if (map.has(msg.chatId)) continue;

        const otherUser =
          msg.senderId._id.toString() === userId.toString()
            ? msg.receiverId
            : msg.senderId;

        const unreadCount = await Message.countDocuments({
          chatId: msg.chatId,
          receiverId: userId,
          status: { $ne: "seen" },
        });

        map.set(msg.chatId, {
          chatId: msg.chatId,
          otherUser,
          lastMessage: {
            text: msg.text,
            createdAt: msg.createdAt,
            senderId: msg.senderId._id,
          },
          unreadCount,
        });
      }

      res.status(200).json({
        conversations: Array.from(map.values()),
      });
    } catch (error) {
      console.error("GET /chat/conversations error:", error);
      res.status(500).json({ 
        message: "Internal server error",
        error: process.env.NODE_ENV === "development" ? error.message : undefined
      });
    }
  }
);

chatRouter.post(
  "/chat/:identifier/seen",
  authMiddleware,
  async (req, res) => {
    try {
      const loggedInUserId = req.user._id;
      const { identifier } = req.params;

      let chatId;

      if (identifier.startsWith("chat_")) {
        chatId = identifier;
        const parsed = parseChatId(identifier);
        if (!parsed) {
          return res.status(400).json({ 
            message: "Invalid chat ID format" 
          });
        }
      } else {
        if (!isValidObjectId(identifier)) {
          return res.status(400).json({ 
            message: "Invalid user ID format" 
          });
        }
        chatId = generateChatId(loggedInUserId, identifier);
      }

      const result = await Message.updateMany(
        {
          chatId,
          receiverId: loggedInUserId,
          status: { $ne: "seen" },
        },
        { $set: { status: "seen" } }
      );

      res.status(200).json({
        message: "Messages marked as seen",
        updatedCount: result.modifiedCount,
      });
    } catch (error) {
      console.error("POST /chat/:identifier/seen error:", error);
      res.status(500).json({ 
        message: "Internal server error",
        error: process.env.NODE_ENV === "development" ? error.message : undefined
      });
    }
  }
);

export default chatRouter;