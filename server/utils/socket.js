const { Server } = require('socket.io')
const { saveMessage, getConversationHistory } = require('../models/messageModel')

function initializeSocket(server) {
    const io = new Server(server, {
        cors : {
          origin: "http://10.10.15.171:5173"
        }
      });
      
      // Socket.IO logic
      io.on('connection', (socket) => {
        
        socket.on("joinChat", ({username, senderId, receiverId}) => {
            const roomId = [senderId, receiverId].sort().join("_");
            socket.join(roomId);
            console.log(`User ${username} joined chat room: ${roomId}`);
        });

        socket.on("leaveRoom", () => {
            // Leave all rooms for this socket
            const rooms = Array.from(socket.rooms);
            rooms.forEach(room => {
                if (room !== socket.id) {
                    socket.leave(room);
                }
            });
            console.log(`User left all chat rooms`);
        });
        
        socket.on("getConversation", async ({ senderId, receiverId }) => {
            try {
                console.log(`Requested conversation history for ${senderId} and ${receiverId}`);
                
                // Get conversation history from database
                const history = await getConversationHistory(senderId, receiverId);
                
                // Send conversation history to the client
                socket.emit("conversationHistory", history);
                console.log(`Sent ${history.length} messages to client`);
            } catch (error) {
                console.error("Error fetching conversation history:", error);
                socket.emit("conversationHistory", []);
            }
        });
        
        socket.on("sendMessage", async ({ senderId, receiverId, message }) => {
            try {
                const roomId = [senderId, receiverId].sort().join("_");
                
                // Save message to database
                const savedMessage = await saveMessage({
                    senderId,
                    receiverId,
                    message,
                    timestamp: new Date().toISOString()
                });
                
                console.log(`Message saved to database with ID: ${savedMessage._id}`);
                
                // Send message to receiver client 
                io.to(roomId).emit("messageReceived", {
                    senderId,
                    receiverId,
                    message,
                    timestamp: savedMessage.timestamp,
                    messageId: savedMessage._id
                });
                
                console.log(`Message sent from ${senderId} to ${receiverId}: ${message}`);
            } catch (error) {
                console.error("Error saving or sending message:", error);
                
                // Still try to send the message even if saving failed
                const roomId = [senderId, receiverId].sort().join("_");
                io.to(roomId).emit("messageReceived", {
                    senderId,
                    receiverId,
                    message,
                    timestamp: new Date().toISOString(),
                    error: "Failed to save message"
                });
            }
        });
        
        socket.on("disconnect", () => {
            console.log("User disconnected");
        });
      });
}

module.exports = initializeSocket