
import { Server } from "socket.io";
import Message from "../models/message.js";

const initSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin:  "http://localhost:5173",
      methods: ["GET", "POST"],
      credentials: true,
      allowedHeaders: ["*"],
    },
    pingTimeout: 60000,
    pingInterval: 25000,
    transports: ["websocket", "polling"],
  });

  const activeConnections = new Map();

  io.on("connection", (socket) => {
    console.log("✅ Socket connected:", socket.id);

    activeConnections.set(socket.id, {
      userId: null,
      rooms: new Set(),
    });

   
    socket.emit("connected", {
      socketId: socket.id,
      message: "Socket connected successfully",
    });

    
    socket.on("joinChat", ({ chatId, userId }) => {
      try {
        if (!chatId || !userId) {
          return socket.emit("socketError", {
            message: "chatId & userId required",
          });
        }

        const normalizedChatId = String(chatId);
        socket.join(normalizedChatId);

        const conn = activeConnections.get(socket.id);
        if (conn) {
          conn.userId = userId;
          conn.rooms.add(normalizedChatId);
        }

        console.log(` User ${userId} joined chat ${normalizedChatId}`);

        socket.emit("joinedChat", { chatId: normalizedChatId });

 
        socket.to(normalizedChatId).emit("userOnline", {
          userId,
          chatId: normalizedChatId,
        });
      } catch (error) {
        console.error("Error in joinChat:", error);
        socket.emit("socketError", {
          message: "Failed to join chat",
        });
      }
    });

    socket.on("sendMessage", async ({ chatId, senderId, receiverId, text }) => {
      try {
        if (!chatId || !senderId || !receiverId || !text?.trim()) {
          return socket.emit("socketError", {
            message: "Invalid message payload",
          });
        }

        const normalizedChatId = String(chatId);

        if (!normalizedChatId.startsWith("chat_")) {
          return socket.emit("socketError", {
            message: "Invalid chatId format",
          });
        }

        const message = await Message.create({
          chatId: normalizedChatId,
          senderId,
          receiverId,
          text: text.trim(),
          status: "delivered",
        });

        await message.populate("senderId", "firstName lastName photoUrl");

        console.log(` Message sent in chat ${normalizedChatId} by user ${senderId}`);

        io.in(normalizedChatId).emit("receiveMessage", {
          _id: message._id,
          chatId: message.chatId,
          senderId: message.senderId,
          receiverId: message.receiverId,
          text: message.text,
          status: message.status,
          createdAt: message.createdAt,
          updatedAt: message.updatedAt,
        });

        // Acknowledge to sender
        socket.emit("messageSent", {
          messageId: message._id,
          chatId: normalizedChatId,
          status: "sent",
        });
      } catch (error) {
        console.error(" Error in sendMessage:", error);
        socket.emit("socketError", {
          message: "Message send failed",
          error: error.message,
        });
      }
    });

    /* ========== MESSAGE SEEN ========== */
    socket.on("messageSeen", async ({ chatId, userId, messageId }) => {
      try {
        if (!chatId || !userId) return;

        const normalizedChatId = String(chatId);

        if (messageId) {
          await Message.findByIdAndUpdate(messageId, { status: "seen" });
        } else {
          await Message.updateMany(
            {
              chatId: normalizedChatId,
              receiverId: userId,
              status: { $ne: "seen" },
            },
            { $set: { status: "seen" } }
          );
        }

        socket.to(normalizedChatId).emit("updateMessageStatus", {
          chatId: normalizedChatId,
          userId,
          status: "seen",
        });
      } catch (error) {
        console.error("Error in messageSeen:", error);
      }
    });

    socket.on("typing", ({ chatId, userId, userName }) => {
      if (!chatId || !userId) return;
      socket.to(chatId).emit("showTyping", {
        userId,
        userName: userName || "Someone",
      });
    });

    socket.on("stopTyping", ({ chatId, userId }) => {
      if (!chatId || !userId) return;
      socket.to(chatId).emit("hideTyping", { userId });
    });

    socket.on("disconnect", (reason) => {
      const conn = activeConnections.get(socket.id);
      if (conn) {
        conn.rooms.forEach((room) => {
          socket.to(room).emit("userOffline", {
            userId: conn.userId,
            chatId: room,
          });
        });
      }
      activeConnections.delete(socket.id);
      console.log(` Socket disconnected: ${socket.id}, reason: ${reason}`);
    });

    socket.on("error", (error) => {
      console.error("Socket error:", error);
      socket.emit("socketError", {
        message: "An error occurred",
        error: error.message,
      });
    });
  });

  console.log(" Socket.IO server initialized");
  return io;
};

export default initSocket;