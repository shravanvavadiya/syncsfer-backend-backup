const userModel = require("../models/userModel")
var socketUserArray = []
const chatModel = require("../models/chatModel");
const { default: mongoose } = require("mongoose");
const groupMessageModel = require("../models/groupMessageModel");
const { sendTaskNotification, NOTIFICATION_TYPES } = require("./notificarionservice");

let activeChats = []; 
console.log(activeChats, "========= activeChats ==========");
const Io = (io) => {
  
    io.on("connection", (socket) => {
        console.log(`User connected: ${socket.id}`);
       
        // Listen for a custom event (e.g., message)
        socket.on("register", async (data) => {
            try {
                const { userId } = data
                console.log(userId, "===== userId ============");

                if (!userId) {
                    return io.emit('socket-error', {
                        status: false,
                        message: 'User not found',
                    });
                }
                const updateUser = await userModel.findOneAndUpdate({ _id: userId }, { socketId: socket.id })
                if (!updateUser) {
                    return io.emit('socket-error', {
                        status: false,
                        message: 'UserId must be valid',
                    });
                }
                socketUserArray = socketUserArray.filter(user => user.userId !== userId);
                socketUserArray.push({ userId, socketId: socket.id })
                io.emit("message", data); // Broadcast to all clients

            } catch (error) {
                return io.emit('socket-error', {
                    status: false,
                    message: error,
                });
            }
        });

        socket.on("sendMessage", async (data) => {
            try {

                // console.log("socketUserArray ===========> ", socketUserArray);

                const { senderId, receiverId, message, fileUrl, fileName, size, type, duration } = data;
                console.log(senderId, receiverId, "========== senderId, receiverId, ================");

                // if (!chatReqId) {
                //     return await handleSocketFieldRequiredField('socket-error', io, 'chatReqId');
                // }
                if (!senderId) {
                    return handleSocketFieldRequiredField('socket-error', io, 'senderId');
                }
                if (!receiverId) {
                    return handleSocketFieldRequiredField('socket-error', io, 'senderId');
                }

                const receiverIdData = socketUserArray.filter(user => { return user.userId === receiverId });
                const senderIdData = socketUserArray.filter(user => { return user.userId === senderId });
                const input = { fromUser: senderId, toUser: receiverId, message: message, type, fileName, fileUrl, size, isFromRead: true, duration }


                const chat = await chatModel.create(input)
                const getChat = await chatModel.findOne({ _id: chat._id }).populate({ path: "fromUser toUser", select: "name profileImage" })
                const responseData = { status: true, data: getChat }
                console.log(socketUserArray, "========= socketUserArray ============");
                console.log(receiverIdData, "========= receiverIdData ============");

                io.to(receiverIdData[0]?.socketId).emit("receiveMessage", responseData);
                io.to(senderIdData[0]?.socketId).emit("receiveMessage", responseData);

                // --- Push Notification Logic ---
                // Fetch sender and receiver user data
                const senderUser = await userModel.findById(senderId);
                const receiverUser = await userModel.findById(receiverId);
                const currentUser = await userModel.findOne({ _id: receiverId });
                
                // Prepare additional user info for notification
                const additionalUserInfo = {
                  isStarUser: currentUser?.starUser?.includes(senderId) || false,
                  isMarkUnRead: currentUser?.markUnRead?.includes(senderId) || false
                };
                
                // Only send notification if both users are not active in each other's chat
                if (
                    !activeChats[receiverId] ||
                    !activeChats[receiverId].has(senderId) ||
                    !activeChats[senderId] ||
                    !activeChats[senderId].has(receiverId)
                  ) {
                    sendTaskNotification(
                      receiverId,
                      NOTIFICATION_TYPES.TASK_INBOX,
                      { _id: chat._id, title: "Chat Message" },
                      senderUser,
                      'chat',
                      senderUser._id,
                      additionalUserInfo
                    );
                  }
                // --- End Push Notification Logic ---

                const chatListData = await chatModel.aggregate([
                    {
                        $match: { $or: [{ toUser: new mongoose.Types.ObjectId(receiverId) }, { fromUser: new mongoose.Types.ObjectId(receiverId) }] }
                    },
                    {
                        $sort: { createdAt: -1 }  // Sort messages by latest
                    },
                    {
                        $group: {
                            _id: { $cond: [{ $eq: ["$toUser", new mongoose.Types.ObjectId(receiverId)] }, "$fromUser", "$toUser"] },
                            lastMessage: { $first: "$message" },
                            lastMessageType: { $first: "$type" },
                            lastMessageTime: { $first: "$createdAt" },
                            unreadCount: {
                                $sum: {
                                    $cond: [
                                        {
                                            $or: [
                                                { $and: [{ $eq: ["$toUser", new mongoose.Types.ObjectId(receiverId)] }, { $eq: ["$isToRead", false] }] },
                                            ]
                                        },
                                        1,
                                        0
                                    ]
                                }
                            }
                        }
                    },
                    {
                        $lookup: {
                            from: "users",
                            localField: "_id",
                            foreignField: "_id",
                            as: "user",
                            pipeline: [
                                {
                                    $addFields: {
                                        isStarUser: { $in: ["$_id", currentUser?.starUser || []] },
                                        isMarkUnRead: { $in: ["$_id", currentUser?.markUnRead || []] }
                                    }
                                },
                            ]
                        }
                    },
                    {
                        $unwind: "$user"
                    },

                    {
                        $project: {
                            _id: "$user._id",
                            name: "$user.name",
                            profileImage: "$user.profileImage",
                            isStarUser: "$user.isStarUser",
                            isMarkUnRead: "$user.isMarkUnRead",
                            lastMessageType: 1,
                            lastMessage: 1,
                            lastMessageTime: 1,
                            unreadCount: 1,
                        }
                    },
                    {
                        $sort: { lastMessageTime: -1 }
                    }

                ]);
                const updatedData = await userModel.findOne({ _id: receiverId, markUnRead: { $in: [new mongoose.Types.ObjectId(senderId)] } })
                if (!updatedData) {
                    await userModel.findOneAndUpdate({ _id: receiverId }, { $push: { markUnRead: senderId } }, { new: true })
                }


                io.to(receiverIdData[0]?.socketId).emit("receiveInbox", { data: chatListData || [] });
            } catch (error) {
                console.log(error, "=========== error ===============");

                return io.emit('socket-error', {
                    status: false,
                    message: error,
                });
            }
        });

        socket.on("getInbox", async (data) => {
            try {
                const { userId } = data
                const currentUser = await userModel.findOne({ _id: userId })

                const chatListData = await chatModel.aggregate([
                    {
                        $match: { $or: [{ toUser: new mongoose.Types.ObjectId(userId) }, { fromUser: new mongoose.Types.ObjectId(userId) }] }
                    },
                    {
                        $sort: { createdAt: -1 }  // Sort messages by latest
                    },
                    {
                        $group: {
                            _id: { $cond: [{ $eq: ["$toUser", new mongoose.Types.ObjectId(userId)] }, "$fromUser", "$toUser"] },
                            lastMessage: { $first: { $cond: [{ $in: [new mongoose.Types.ObjectId(userId), { $ifNull: ["$deleteFor", []] }] }, "", "$message"] } },
                            lastMessageType: { $first: { $cond: [{ $in: [new mongoose.Types.ObjectId(userId), { $ifNull: ["$deleteFor", []] }] }, "", "$type"] } },
                            lastMessageTime: { $first: { $cond: [{ $in: [new mongoose.Types.ObjectId(userId), { $ifNull: ["$deleteFor", []] }] }, "", "$createdAt"] } },
                            unreadCount: { $sum: { $cond: [{ $or: [{ $and: [{ $eq: ["$toUser", new mongoose.Types.ObjectId(userId)] }, { $eq: ["$isToRead", false] }] },] }, 1, 0] } }
                        }
                    },
                    {
                        $lookup: {
                            from: "users",
                            localField: "_id",
                            foreignField: "_id",
                            as: "user",
                            pipeline: [
                                {
                                    $addFields: {
                                        isStarUser: { $in: ["$_id", currentUser?.starUser || []] },
                                        isMarkUnRead: { $in: ["$_id", currentUser?.markUnRead || []] }
                                    }
                                },
                            ]
                        }
                    },
                    {
                        $unwind: "$user"
                    },

                    {
                        $project: {
                            _id: "$user._id",
                            name: "$user.name",
                            profileImage: "$user.profileImage",
                            isStarUser: "$user.isStarUser",
                            isMarkUnRead: "$user.isMarkUnRead",
                            lastMessageType: 1,
                            lastMessage: 1,
                            lastMessageTime: 1,
                            unreadCount: 1,
                        }
                    },
                    {
                        $sort: { lastMessageTime: -1 }
                    }

                ]);
                io.emit("receiveInbox", { data: chatListData || [] });
            } catch (error) {
                console.log(error, "============ error =======");

                return io.emit('socket-error', {
                    status: false,
                    message: error,
                });
            }
        })
        // Example: Join a room
    
        
        socket.on("groupSendMessage", async (data) => {
            try {
              const { taskId, senderId, receiverId, message, fileUrl, fileName, size, type, duration } = data;
          
              if (!taskId || !senderId || !receiverId) {
                return handleSocketFieldRequiredField('socket-error', socket, 'taskId/senderId/receiverId');
              }
          
              const input = {
                taskId,
                fromUser: senderId,
                receiverId,
                message,
                fileUrl,
                fileName,
                size,
                type,
                duration
              };
          
              const groupMsgDetails = await groupMessageModel.create(input);
              const groupMsg = await groupMessageModel.findOne({ _id: groupMsgDetails._id }).populate([
                { path: 'fromUser', select: 'name profileImage' }
              ]);
          
              // Convert IDs to strings for consistent comparison
              const senderIdStr = String(senderId);
              const receiverIdStr = String(receiverId);
          
              // Find receiver's socket ID from socketUserArray
              const receiverSocketData = socketUserArray.find(user => String(user.userId) === receiverIdStr);
              const senderSocketData = socketUserArray.find(user => String(user.userId) === senderIdStr);
              
              console.log("🔍 Debug Info:");
              console.log("socketUserArray:", socketUserArray);
              console.log("senderId:", senderIdStr, "receiverId:", receiverIdStr);
              console.log("receiverSocketData:", receiverSocketData);
              console.log("senderSocketData:", senderSocketData);
              
              // Send message to receiver if they are online
              if (receiverSocketData && receiverSocketData.socketId) {
                console.log("📤 Sending to receiver:", receiverSocketData.socketId);
                io.to(receiverSocketData.socketId).emit("groupReceiveMessage", {
                  status: true,
                  data: groupMsg
                });
              } else {
                console.log("⚠️ Receiver not found or not online:", receiverIdStr);
              }
          
              // Send message back to sender for confirmation
              if (senderSocketData && senderSocketData.socketId) {
                console.log("📤 Sending to sender:", senderSocketData.socketId);
                io.to(senderSocketData.socketId).emit("groupReceiveMessage", {
                  status: true,
                  data: groupMsg
                });
              } else {
                console.log("⚠️ Sender not found or not online:", senderIdStr);
              }
          
              // --- Push Notification Logic ---
              const senderUser = await userModel.findById(senderId);
              const receiverUser = await userModel.findById(receiverId);
              const currentUser = await userModel.findOne({ _id: receiverId });
              const taskModel = require("../models/taskModel");
              let task = null;
              if (taskId) {
                task = await taskModel.findById(taskId);
              }
              
              // Prepare additional user info for notification
              const additionalUserInfo = {
                isStarUser: currentUser?.starUser?.includes(senderId) || false,
                isMarkUnRead: currentUser?.markUnRead?.includes(senderId) || false
              };
              
              if (
                !activeChats[receiverId] ||
                !activeChats[receiverId].has(senderId) ||
                !activeChats[senderId] ||
                !activeChats[senderId].has(receiverId)
              ) {
                sendTaskNotification(
                  receiverId,
                  NOTIFICATION_TYPES.TASK_MESSAGE,
                  { _id: taskId, title: "Group Chat Message" },
                  senderUser,
                  'TaskChat',
                  senderUser._id,
                  additionalUserInfo
                );
              }
              // --- End Push Notification Logic ---
          
            } catch (error) {
              console.log("❌ groupSendMessage error:", error);
              socket.emit("socket-error", {
                status: false,
                message: error.message || "Internal Server Error"
              });
            }
          });
          
          
          
        
      

        // Handle disconnection
        socket.on("disconnect", () => {

            socketUserArray = socketUserArray.filter(user => user.socketId !== socket.id);

            console.log(`User disconnected: ${socket.id}`);
            

        });

        socket.on("activeChat", (data) => {
            // data: { userId, otherUserId }
            if (!activeChats[data.userId]) {
                activeChats[data.userId] = new Set();
            }
            activeChats[data.userId].add(data.otherUserId);
        });
        socket.on("inactiveChat", (data) => {
            // data: { userId, otherUserId }
            if (activeChats[data.userId]) {
                activeChats[data.userId].delete(data.otherUserId);
                if (activeChats[data.userId].size === 0) {
                    delete activeChats[data.userId];
                }
            }
        });
    });
};

const handleSocketFieldRequiredField = (event, socket, field) => {
    console.log(
        `socket-${event}===>`,
        `Please Enter ${field}, Not Allow This ${field} Empty`,
    );
    return socket.emit(event, {
        status: false,
        message: `Please Enter ${field}, Not Allow This ${field} Empty`,
    });
}

module.exports = Io