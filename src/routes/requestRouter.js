import express from "express";
import mongoose from "mongoose";
import ConnectionRequest from "../models/connectionRequest.js";
import authMiddleware from "../middlewares/auth.js";
import User from "../models/user.js";

const requestRouter = express.Router();

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

/* 
   SEND CONNECTION REQUEST
   POST /api/request/send/:status/:toUserId
   status = interested | ignored
   */
requestRouter.post(
  "/request/send/:status/:toUserId",
  authMiddleware,
  async (req, res) => {
    try {
      const fromUserId = req.user._id;
      const { status, toUserId } = req.params;

      if (!isValidObjectId(toUserId)) {
        return res.status(400).json({
          message: "Invalid toUserId",
        });
      }

      const allowedStatus = ["interested", "ignored"];
      if (!allowedStatus.includes(status)) {
        return res.status(400).json({
          message: "Invalid status value",
        });
      }

      if (fromUserId.toString() === toUserId) {
        return res.status(400).json({
          message: "You cannot send request to yourself",
        });
      }

      const toUser = await User.findById(toUserId);
      if (!toUser) {
        return res.status(404).json({
          message: "Target user not found",
        });
      }

      const existingRequest = await ConnectionRequest.findOne({
        $or: [
          { fromUserId, toUserId },
          { fromUserId: toUserId, toUserId: fromUserId },
        ],
      });

      if (existingRequest) {
        return res.status(409).json({
          message: "Connection request already exists",
        });
      }

      const newRequest = await ConnectionRequest.create({
        fromUserId,
        toUserId,
        status,
      });

      return res.status(201).json({
        message: "Connection request sent successfully",
        request: newRequest,
      });
    } catch (error) {
      console.error("Send request error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);

/* 
   ACCEPT / REJECT CONNECTION REQUEST
   POST /api/request/review/:status/:requestId
   status = accepted | rejected
    */
requestRouter.post(
  "/request/review/:status/:requestId",
  authMiddleware,
  async (req, res) => {
    try {
      const loggedInUserId = req.user._id;
      const { status, requestId } = req.params;

      if (!isValidObjectId(requestId)) {
        return res.status(400).json({
          message: "Invalid requestId",
        });
      }

      const allowedStatus = ["accepted", "rejected"];
      if (!allowedStatus.includes(status)) {
        return res.status(400).json({
          message: "Invalid review status",
        });
      }

      const request = await ConnectionRequest.findById(requestId);

      if (!request) {
        return res.status(404).json({
          message: "Connection request not found",
        });
      }

      if (request.toUserId.toString() !== loggedInUserId.toString()) {
        return res.status(403).json({
          message: "You are not authorized to review this request",
        });
      }

      if (request.status !== "interested") {
        return res.status(400).json({
          message: `Request already ${request.status}`,
        });
      }

      request.status = status;
      await request.save();

      return res.status(200).json({
        message: `Request ${status} successfully`,
        request,
      });
    } catch (error) {
      console.error("Review request error:", error);
      return res.status(500).json({
        message: "Internal server error",
      });
    }
  }
);

export default requestRouter;
