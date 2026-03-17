/**
 * DotV Server - Enhanced with Redis and MongoDB
 * Handles real-time WebRTC signaling, room management, and chat persistence
 */

require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const os = require('os');
const path = require('path');

// Import database and managers
const dbManager = require('./server/database');
const roomManager = require('./server/room-manager');
const chatManager = require('./server/chat-manager');

const app = express();
const server = http.createServer(app);

// Socket.io configuration
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"],
        credentials: true
    },
    pingTimeout: 30000,
    pingInterval: 25000,
    maxHttpBufferSize: 1e6 // 1MB
});

// Middleware
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(express.static('public'));

// Request logging middleware
app.use((req, res, next) => {
    console.log(`${new Date().toISOString()} ${req.method} ${req.path}`);
    next();
});

// ==================== API Routes ====================

// Health check endpoint
app.get('/health', async (req, res) => {
    const health = {
        status: 'ok',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        databases: {}
    };

    if (dbManager.isFullyConnected()) {
        health.databases = await dbManager.healthCheck();
    }

    res.json(health);
});

// Get room info endpoint
app.get('/api/room/:roomId', async (req, res) => {
    try {
        const { roomId } = req.params;
        const roomStats = await roomManager.getRoomStats(roomId);

        if (!roomStats) {
            return res.status(404).json({
                success: false,
                error: 'Room not found'
            });
        }

        res.json({
            success: true,
            room: roomStats
        });
    } catch (error) {
        console.error('Error getting room info:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get room information'
        });
    }
});

// Get chat history endpoint
app.get('/api/chat/:roomId/history', async (req, res) => {
    try {
        const { roomId } = req.params;
        const { limit, before, after } = req.query;

        const result = await chatManager.getChatHistory(roomId, {
            limit: limit ? parseInt(limit) : undefined,
            before: before ? parseInt(before) : undefined,
            after: after ? parseInt(after) : undefined
        });

        res.json(result);
    } catch (error) {
        console.error('Error getting chat history:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to get chat history'
        });
    }
});

// Search messages endpoint
app.get('/api/chat/:roomId/search', async (req, res) => {
    try {
        const { roomId } = req.params;
        const { q, limit } = req.query;

        if (!q) {
            return res.status(400).json({
                success: false,
                error: 'Search query is required'
            });
        }

        const result = await chatManager.searchMessages(roomId, q, {
            limit: limit ? parseInt(limit) : undefined
        });

        res.json(result);
    } catch (error) {
        console.error('Error searching messages:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to search messages'
        });
    }
});

// ==================== PWA Endpoints ====================

app.get('/sw.js', (req, res) => {
    res.set('Content-Type', 'application/javascript');
    res.sendFile(__dirname + '/public/sw.js');
});

app.get('/manifest.json', (req, res) => {
    res.set('Content-Type', 'application/manifest+json');
    res.sendFile(__dirname + '/public/manifest.json');
});

app.post('/sw-update', (req, res) => {
    res.json({ success: true });
});

app.post('/push-subscribe', (req, res) => {
    res.json({ success: true });
});

// ==================== Main Routes ====================

app.get('/', (req, res) => {
    res.sendFile(__dirname + '/public/index.html');
});

app.get('/room/:roomId', (req, res) => {
    res.sendFile(__dirname + '/public/room.html');
});

// ==================== Socket.io Connection Handling ====================

io.on('connection', async (socket) => {
    console.log(`[Socket] Client connected: ${socket.id}`);

    // Send connection success message
    socket.emit('connected', {
        socketId: socket.id,
        timestamp: Date.now()
    });

    /**
     * Join room event
     */
    socket.on('join-room', async (data, callback) => {
        try {
            const { roomId, userId, username, callMode, audioEnabled, videoEnabled } = data;

            console.log(`[Socket] User ${username} (${userId}) joining room ${roomId}`);

            // Validate input
            if (!roomId) {
                return callback({
                    success: false,
                    error: 'Room ID is required'
                });
            }

            // Join socket.io room
            socket.join(roomId);

            // Add participant to room (Redis)
            const joinResult = await roomManager.addParticipant(roomId, {
                userId: userId || socket.id,
                username: username || `User_${socket.id.substring(0, 4)}`,
                callMode: callMode || 'video',
                socketId: socket.id,
                audioEnabled: audioEnabled !== false,
                videoEnabled: videoEnabled !== false,
                platform: socket.handshake.headers['user-agent'] || 'unknown'
            });

            if (!joinResult.success) {
                socket.leave(roomId);
                return callback({
                    success: false,
                    error: joinResult.error
                });
            }

            // Get recent chat history
            const chatHistory = await chatManager.getChatHistory(roomId, {
                limit: 20
            });

            // Send success response
            callback({
                success: true,
                roomId,
                userId: joinResult.userId,
                participants: joinResult.participants.filter(p => p.userId !== joinResult.userId),
                chatHistory: chatHistory.messages || []
            });

            // Notify other participants in the room
            const participantData = await roomManager.getParticipant(roomId, joinResult.userId);
            socket.to(roomId).emit('user-joined', {
                userId: joinResult.userId,
                username: participantData.username,
                callMode: participantData.callMode,
                audioEnabled: participantData.audioEnabled,
                videoEnabled: participantData.videoEnabled,
                timestamp: Date.now()
            });

            // Send system message to chat
            const systemMessage = await chatManager.saveMessage({
                roomId,
                userId: 'system',
                username: 'System',
                message: `${participantData.username} joined the call`,
                messageType: 'system',
                timestamp: new Date()
            });

            if (systemMessage.success) {
                io.to(roomId).emit('chat-message', systemMessage.message);
            }

            console.log(`[Socket] User ${joinResult.userId} successfully joined room ${roomId}`);

        } catch (error) {
            console.error('[Socket] Error joining room:', error);
            callback({
                success: false,
                error: 'Failed to join room. Please try again.'
            });
        }
    });

    /**
     * Leave room event
     */
    socket.on('leave-room', async () => {
        // Get all rooms the socket is in
        const socketRooms = Array.from(socket.rooms).filter(room => room !== socket.id);

        for (const roomId of socketRooms) {
            try {
                // Find user ID for this socket in the room
                const participants = await roomManager.getRoomParticipants(roomId);
                const participant = participants.find(p => p.socketId === socket.id);

                if (participant) {
                    // Remove from Redis
                    await roomManager.removeParticipant(roomId, participant.userId);

                    // Notify other participants
                    socket.to(roomId).emit('user-left', {
                        userId: participant.userId,
                        username: participant.username,
                        timestamp: Date.now()
                    });

                    // Send system message
                    const systemMessage = await chatManager.saveMessage({
                        roomId,
                        userId: 'system',
                        username: 'System',
                        message: `${participant.username} left the call`,
                        messageType: 'system',
                        timestamp: new Date()
                    });

                    if (systemMessage.success) {
                        io.to(roomId).emit('chat-message', systemMessage.message);
                    }

                    console.log(`[Socket] User ${participant.userId} left room ${roomId}`);
                }

                // Leave socket.io room
                socket.leave(roomId);

            } catch (error) {
                console.error(`[Socket] Error leaving room ${roomId}:`, error);
            }
        }
    });

    /**
     * WebRTC offer event
     */
    socket.on('offer', async (data) => {
        try {
            const { targetUserId, offer } = data;
            const rooms = Array.from(socket.rooms).filter(room => room !== socket.id);
            const roomId = rooms[0];

            if (!roomId) {
                console.warn('[Socket] Offer received but user not in a room');
                return;
            }

            // Get sender info
            const sender = await roomManager.getParticipant(roomId, data.userId);

            // Find target socket
            const participants = await roomManager.getRoomParticipants(roomId);
            const targetParticipant = participants.find(p => p.userId === targetUserId);

            if (!targetParticipant) {
                console.warn(`[Socket] Target user ${targetUserId} not found in room ${roomId}`);
                return;
            }

            // Send offer to target
            io.to(targetParticipant.socketId).emit('offer', {
                userId: sender.userId,
                username: sender.username,
                offer,
                timestamp: Date.now()
            });

            console.log(`[Socket] Offer sent from ${sender.userId} to ${targetUserId}`);

        } catch (error) {
            console.error('[Socket] Error handling offer:', error);
        }
    });

    /**
     * WebRTC answer event
     */
    socket.on('answer', async (data) => {
        try {
            const { targetUserId, answer } = data;
            const rooms = Array.from(socket.rooms).filter(room => room !== socket.id);
            const roomId = rooms[0];

            if (!roomId) return;

            // Get sender info
            const sender = await roomManager.getParticipant(roomId, data.userId);

            // Find target
            const participants = await roomManager.getRoomParticipants(roomId);
            const targetParticipant = participants.find(p => p.userId === targetUserId);

            if (!targetParticipant) return;

            // Send answer to target
            io.to(targetParticipant.socketId).emit('answer', {
                userId: sender.userId,
                username: sender.username,
                answer,
                timestamp: Date.now()
            });

            console.log(`[Socket] Answer sent from ${sender.userId} to ${targetUserId}`);

        } catch (error) {
            console.error('[Socket] Error handling answer:', error);
        }
    });

    /**
     * ICE candidate event
     */
    socket.on('ice-candidate', async (data) => {
        try {
            const { targetUserId, candidate } = data;
            const rooms = Array.from(socket.rooms).filter(room => room !== socket.id);
            const roomId = rooms[0];

            if (!roomId) return;

            // Get sender info
            const sender = await roomManager.getParticipant(roomId, data.userId);

            // Find target
            const participants = await roomManager.getRoomParticipants(roomId);
            const targetParticipant = participants.find(p => p.userId === targetUserId);

            if (!targetParticipant) return;

            // Send ICE candidate to target
            io.to(targetParticipant.socketId).emit('ice-candidate', {
                userId: sender.userId,
                candidate,
                timestamp: Date.now()
            });

        } catch (error) {
            console.error('[Socket] Error handling ICE candidate:', error);
        }
    });

    /**
     * Chat message event
     */
    socket.on('chat-message', async (data) => {
        try {
            const { roomId, message } = data;
            const rooms = Array.from(socket.rooms);

            if (!rooms.includes(roomId)) {
                console.warn(`[Socket] Chat message from user not in room ${roomId}`);
                return;
            }

            // Get sender info
            const participants = await roomManager.getRoomParticipants(roomId);
            const sender = participants.find(p => p.socketId === socket.id);

            if (!sender) {
                console.warn('[Socket] Chat message from unknown participant');
                return;
            }

            // Save to MongoDB
            const savedMessage = await chatManager.saveMessage({
                roomId,
                userId: sender.userId,
                username: sender.username,
                message,
                messageType: 'user',
                timestamp: new Date(),
                metadata: {
                    platform: sender.platform
                }
            });

            if (savedMessage.success) {
                // Broadcast to all participants in room (including sender for consistency)
                io.to(roomId).emit('chat-message', savedMessage.message);
                console.log(`[Chat] Message from ${sender.username} in room ${roomId}`);
            }

        } catch (error) {
            console.error('[Chat] Error handling chat message:', error);
        }
    });

    /**
     * Media state change event
     */
    socket.on('media-state', async (data) => {
        try {
            const { roomId, audioEnabled, videoEnabled } = data;
            const rooms = Array.from(socket.rooms);

            if (!rooms.includes(roomId)) return;

            // Get sender info
            const participants = await roomManager.getRoomParticipants(roomId);
            const sender = participants.find(p => p.socketId === socket.id);

            if (!sender) return;

            // Update in Redis
            await roomManager.updateParticipantMediaState(roomId, sender.userId, {
                audioEnabled,
                videoEnabled
            });

            // Broadcast to other participants
            socket.to(roomId).emit('media-state', {
                userId: sender.userId,
                username: sender.username,
                audioEnabled,
                videoEnabled,
                timestamp: Date.now()
            });

            console.log(`[Media] ${sender.username} updated media state: audio=${audioEnabled}, video=${videoEnabled}`);

        } catch (error) {
            console.error('[Media] Error handling media state change:', error);
        }
    });

    /**
     * Screen share started event
     */
    socket.on('screen-share-started', async (data) => {
        try {
            const { roomId } = data;
            const rooms = Array.from(socket.rooms);

            if (!rooms.includes(roomId)) return;

            const participants = await roomManager.getRoomParticipants(roomId);
            const sender = participants.find(p => p.socketId === socket.id);

            if (!sender) return;

            // Update in Redis
            await roomManager.updateParticipantMediaState(roomId, sender.userId, {
                isScreenSharing: true
            });

            // Notify other participants
            socket.to(roomId).emit('screen-share-started', {
                userId: sender.userId,
                username: sender.username,
                timestamp: Date.now()
            });

            // Send system message
            const systemMessage = await chatManager.saveMessage({
                roomId,
                userId: 'system',
                username: 'System',
                message: `${sender.username} started sharing their screen`,
                messageType: 'notification',
                timestamp: new Date()
            });

            if (systemMessage.success) {
                io.to(roomId).emit('chat-message', systemMessage.message);
            }

            console.log(`[Screen Share] ${sender.username} started sharing in room ${roomId}`);

        } catch (error) {
            console.error('[Screen Share] Error handling screen share started:', error);
        }
    });

    /**
     * Screen share stopped event
     */
    socket.on('screen-share-stopped', async (data) => {
        try {
            const { roomId } = data;
            const rooms = Array.from(socket.rooms);

            if (!rooms.includes(roomId)) return;

            const participants = await roomManager.getRoomParticipants(roomId);
            const sender = participants.find(p => p.socketId === socket.id);

            if (!sender) return;

            // Update in Redis
            await roomManager.updateParticipantMediaState(roomId, sender.userId, {
                isScreenSharing: false
            });

            // Notify other participants
            socket.to(roomId).emit('screen-share-stopped', {
                userId: sender.userId,
                username: sender.username,
                timestamp: Date.now()
            });

            // Send system message
            const systemMessage = await chatManager.saveMessage({
                roomId,
                userId: 'system',
                username: 'System',
                message: `${sender.username} stopped sharing their screen`,
                messageType: 'notification',
                timestamp: new Date()
            });

            if (systemMessage.success) {
                io.to(roomId).emit('chat-message', systemMessage.message);
            }

            console.log(`[Screen Share] ${sender.username} stopped sharing in room ${roomId}`);

        } catch (error) {
            console.error('[Screen Share] Error handling screen share stopped:', error);
        }
    });

    /**
     * Disconnect event
     */
    socket.on('disconnect', async () => {
        console.log(`[Socket] Client disconnected: ${socket.id}`);

        // Get all rooms the socket was in
        const socketRooms = Array.from(socket.rooms).filter(room => room !== socket.id);

        for (const roomId of socketRooms) {
            try {
                const participants = await roomManager.getRoomParticipants(roomId);
                const participant = participants.find(p => p.socketId === socket.id);

                if (participant) {
                    // Remove from Redis
                    await roomManager.removeParticipant(roomId, participant.userId);

                    // Notify other participants
                    socket.to(roomId).emit('user-left', {
                        userId: participant.userId,
                        username: participant.username,
                        timestamp: Date.now()
                    });

                    // Send system message
                    const systemMessage = await chatManager.saveMessage({
                        roomId,
                        userId: 'system',
                        username: 'System',
                        message: `${participant.username} disconnected`,
                        messageType: 'system',
                        timestamp: new Date()
                    });

                    if (systemMessage.success) {
                        io.to(roomId).emit('chat-message', systemMessage.message);
                    }

                    console.log(`[Socket] User ${participant.userId} disconnected from room ${roomId}`);
                }
            } catch (error) {
                console.error(`[Socket] Error handling disconnect from room ${roomId}:`, error);
            }
        }
    });

    /**
     * Error event
     */
    socket.on('error', (error) => {
        console.error(`[Socket] Socket error for ${socket.id}:`, error);
    });
});

// ==================== Server Startup ====================

async function startServer() {
    try {
        console.log('╔═══════════════════════════════════════════════════════╗');
        console.log('║          🎉 DotV Communication Platform              ║');
        console.log('╚═══════════════════════════════════════════════════════╝');

        // Initialize database connections
        console.log('\n📦 Initializing database connections...');
        await dbManager.initialize();

        // Start HTTP server
        const PORT = process.env.PORT || 3000;
        const LOCAL_IP = getLocalIPAddress();

        server.listen(PORT, '0.0.0.0', () => {
            console.log('\n✅ Server is running and ready!');
            console.log('\n📱 Access from this computer:');
            console.log(`   → http://localhost:${PORT}`);
            console.log('\n🌐 Access from other devices on your network:');
            console.log(`   → http://${LOCAL_IP}:${PORT}`);
            console.log('\n🏠 Room URL format: http://192.168.1.13:3000/room/your-room-id');
            console.log('\n📊 Server Health: http://localhost:3000/health');
            console.log('\n⚡ Features:');
            console.log(`   • Redis-powered room management`);
            console.log(`   • MongoDB chat persistence`);
            console.log(`   • Real-time WebRTC signaling`);
            console.log(`   • Up to ${process.env.MAX_PARTICIPANTS_PER_ROOM || 6} participants per room`);
            console.log(`   • PWA support with offline capabilities`);
            console.log('\n🔧 Press Ctrl+C to stop the server');
            console.log('\n╔═══════════════════════════════════════════════════════╗');
            console.log('║                   Ready for connections!              ║');
            console.log('╚═══════════════════════════════════════════════════════╝\n');
        });

        // Periodic cleanup task (every 5 minutes)
        setInterval(async () => {
            try {
                await roomManager.cleanupExpiredRooms();
                await chatManager.cleanupOldMessages(30); // Keep messages for 30 days
            } catch (error) {
                console.error('[Maintenance] Error during cleanup:', error);
            }
        }, 5 * 60 * 1000);

    } catch (error) {
        console.error('[Server] Failed to start:', error);
        console.error('\n❌ Make sure Redis and MongoDB are running:');
        console.error('   Redis: redis-server (or use Docker)');
        console.error('   MongoDB: mongod (or use Docker)\n');
        process.exit(1);
    }
}

/**
 * Get local IP address for LAN access
 */
function getLocalIPAddress() {
    const interfaces = os.networkInterfaces();
    for (const name of Object.keys(interfaces)) {
        for (const iface of interfaces[name]) {
            // Skip internal and non-IPv4 addresses
            if (iface.family === 'IPv4' && !iface.internal) {
                return iface.address;
            }
        }
    }
    return 'localhost';
}

/**
 * Get server IP address (for display)
 */
function getServerIP() {
    return process.env.SERVER_IP || getLocalIPAddress();
}

/**
 * Graceful shutdown
 */
async function gracefulShutdown(signal) {
    console.log(`\n${signal} received. Starting graceful shutdown...`);

    try {
        // Stop accepting new connections
        server.close(() => {
            console.log('✅ HTTP server closed');
        });

        // Close database connections
        await dbManager.shutdown();

        console.log('✅ All connections closed. Goodbye!');
        process.exit(0);

    } catch (error) {
        console.error('❌ Error during shutdown:', error);
        process.exit(1);
    }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start the server
startServer();
