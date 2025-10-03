const { getDB } = require("../configs/db");
const { ObjectId } = require("mongodb");

const MESSAGES_COLLECTION = "messages";

// Save a new message to the database
const saveMessage = async (messageData) => {
  try {
    const db = getDB();
    if (!db) {
      throw new Error("Database not connected");
    }

    const message = {
      senderId: new ObjectId(messageData.senderId),
      receiverId: new ObjectId(messageData.receiverId),
      message: messageData.message,
      timestamp: new Date(messageData.timestamp || Date.now()),
      createdAt: new Date(),
      updatedAt: new Date()
    };

    const result = await db.collection(MESSAGES_COLLECTION).insertOne(message);
    
    // Return the saved message with the generated ID
    return {
      _id: result.insertedId,
      ...message,
      senderId: message.senderId.toString(),
      receiverId: message.receiverId.toString()
    };
  } catch (error) {
    console.error("Error saving message:", error);
    throw error;
  }
};

// Get conversation history between two users
const getConversationHistory = async (senderId, receiverId, limit = 50, offset = 0) => {
  try {
    const db = getDB();
    if (!db) {
      throw new Error("Database not connected");
    }

    const conversation = await db
      .collection(MESSAGES_COLLECTION)
      .find({
        $or: [
          {
            senderId: new ObjectId(senderId),
            receiverId: new ObjectId(receiverId)
          },
          {
            senderId: new ObjectId(receiverId),
            receiverId: new ObjectId(senderId)
          }
        ]
      })
      .sort({ timestamp: 1 }) 
      .skip(offset)
      .limit(limit)
      .toArray();

    // Format the messages for the frontend
    return conversation.map(msg => ({
      _id: msg._id,
      senderId: msg.senderId.toString(),
      receiverId: msg.receiverId.toString(),
      message: msg.message,
      timestamp: msg.timestamp,
      createdAt: msg.createdAt
    }));
  } catch (error) {
    console.error("Error getting conversation history:", error);
    throw error;
  }
};

// Get recent conversations for a user (latest message from each conversation)
const getRecentConversations = async (userId) => {
  try {
    const db = getDB();
    if (!db) {
      throw new Error("Database not connected");
    }

    // Aggregate to get the latest message from each conversation
    const conversations = await db
      .collection(MESSAGES_COLLECTION)
      .aggregate([
        {
          $match: {
            $or: [
              { senderId: new ObjectId(userId) },
              { receiverId: new ObjectId(userId) }
            ]
          }
        },
        {
          $sort: { timestamp: -1 }
        },
        {
          $group: {
            _id: {
              $cond: [
                { $eq: ["$senderId", new ObjectId(userId)] },
                "$receiverId",
                "$senderId"
              ]
            },
            latestMessage: { $first: "$$ROOT" },
            unreadCount: {
              $sum: {
                $cond: [
                  {
                    $and: [
                      { $ne: ["$senderId", new ObjectId(userId)] },
                      { $eq: ["$isRead", false] }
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
            as: "user"
          }
        },
        {
          $unwind: "$user"
        },
        {
          $project: {
            _id: 1,
            user: {
              _id: "$user._id",
              username: "$user.username",
              avatarUrl: "$user.avatarUrl"
            },
            latestMessage: {
              message: "$latestMessage.message",
              timestamp: "$latestMessage.timestamp",
              senderId: "$latestMessage.senderId"
            },
            unreadCount: 1
          }
        },
        {
          $sort: { "latestMessage.timestamp": -1 }
        }
      ])
      .toArray();

    return conversations;
  } catch (error) {
    console.error("Error getting recent conversations:", error);
    throw error;
  }
};

module.exports = {
  saveMessage,
  getConversationHistory,
  getRecentConversations
};
