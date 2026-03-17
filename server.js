const express = require('express')
const http = require('http')
const { Server } = require('socket.io')
const os = require('os')

const app = express()
const server = http.createServer(app)
const io = new Server(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
})

// Serve static files
app.use(express.static('public'))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

// PWA Support - Set proper MIME types
app.get('/sw.js', (req, res) => {
    res.set('Content-Type', 'application/javascript')
    res.sendFile(__dirname + '/public/sw.js')
})

app.get('/manifest.json', (req, res) => {
    res.set('Content-Type', 'application/manifest+json')
    res.sendFile(__dirname + '/public/manifest.json')
})

// Service Worker Update endpoint
app.post('/sw-update', (req, res) => {
    res.json({ success: true })
})

// Push notification subscription endpoint
app.post('/push-subscribe', (req, res) => {
    // Handle push notification subscription
    // In production, store subscription in database
    res.json({ success: true })
})

// Routes
app.get('/', (req, res) => {
    res.sendFile(__dirname + '/public/index.html')
})

app.get('/room/:roomId', (req, res) => {
    res.sendFile(__dirname + '/public/room.html')
})

// Room management
const rooms = new Map() // roomId -> Set of socketIds
const roomParticipants = new Map() // roomId -> Map of socketId -> participant data

/**
 * Get room participants
 */
function getRoomParticipants(roomId) {
    return roomParticipants.get(roomId) || new Map()
}

/**
 * Add participant to room
 */
function addParticipantToRoom(roomId, socketId, participantData) {
    // Add to room set
    if (!rooms.has(roomId)) {
        rooms.set(roomId, new Set())
    }
    rooms.get(roomId).add(socketId)

    // Add to participants map
    if (!roomParticipants.has(roomId)) {
        roomParticipants.set(roomId, new Map())
    }
    roomParticipants.get(roomId).set(socketId, {
        socketId,
        ...participantData
    })
}

/**
 * Remove participant from room
 */
function removeParticipantFromRoom(roomId, socketId) {
    // Remove from room set
    if (rooms.has(roomId)) {
        rooms.get(roomId).delete(socketId)

        // Clean up empty rooms
        if (rooms.get(roomId).size === 0) {
            rooms.delete(roomId)
            roomParticipants.delete(roomId)
        }
    }

    // Remove from participants map
    if (roomParticipants.has(roomId)) {
        roomParticipants.get(roomId).delete(socketId)
    }
}

/**
 * Get participant data
 */
function getParticipantData(roomId, socketId) {
    const participants = getRoomParticipants(roomId)
    return participants.get(socketId)
}

/**
 * Get all participants except sender
 */
function getOtherParticipants(roomId, excludeSocketId) {
    const participants = getRoomParticipants(roomId)
    const others = []

    participants.forEach((data, id) => {
        if (id !== excludeSocketId) {
            others.push(data)
        }
    })

    return others
}

// Socket.io connection handling
io.on('connection', socket => {
    console.log('Client connected:', socket.id)

    /**
     * Join room event
     */
    socket.on('join-room', ({ roomId, userId, username, callMode, audioEnabled, videoEnabled }, callback) => {
        try {
            // Join socket.io room
            socket.join(roomId)

            // Add participant to room
            addParticipantToRoom(roomId, socket.id, {
                userId,
                username,
                callMode,
                audioEnabled,
                videoEnabled,
                joinedAt: Date.now()
            })

            // Get existing participants
            const participants = getRoomParticipants(roomId)
            const participantsList = Array.from(participants.values()).filter(p => p.socketId !== socket.id)

            // Send success response with existing participants
            callback({
                success: true,
                roomId,
                participants: participantsList
            })

            // Notify other participants
            const participantData = getParticipantData(roomId, socket.id)
            socket.to(roomId).emit('user-joined', {
                userId,
                username,
                callMode,
                audioEnabled,
                videoEnabled
            })

            // Send participants list to new user
            socket.emit('participants-list', {
                participants: participantsList
            })

            console.log(`User ${username} joined room ${roomId}`)

        } catch (error) {
            console.error('Error joining room:', error)
            callback({
                success: false,
                error: 'Failed to join room'
            })
        }
    })

    /**
     * Leave room event
     */
    socket.on('leave-room', () => {
        // Get all rooms the socket is in
        const socketRooms = Array.from(socket.rooms).filter(room => room !== socket.id)

        socketRooms.forEach(roomId => {
            const participantData = getParticipantData(roomId, socket.id)

            if (participantData) {
                // Notify other participants
                socket.to(roomId).emit('user-left', {
                    userId: participantData.userId,
                    username: participantData.username
                })

                // Remove from room
                removeParticipantFromRoom(roomId, socket.id)

                console.log(`User ${participantData.username} left room ${roomId}`)
            }
        })

        // Leave all rooms
        socket.leaveAll()
    })

    /**
     * WebRTC offer event
     */
    socket.on('offer', ({ targetUserId, offer }) => {
        // Find target socket by userId
        const socketRooms = Array.from(socket.rooms).filter(room => room !== socket.id)
        const roomId = socketRooms[0]

        if (!roomId) return

        const participants = getRoomParticipants(roomId)

        // Find target participant
        participants.forEach((participant, socketId) => {
            if (participant.userId === targetUserId) {
                // Send offer to target
                io.to(socketId).emit('offer', {
                    userId: getParticipantData(roomId, socket.id).userId,
                    username: getParticipantData(roomId, socket.id).username,
                    offer
                })
            }
        })
    })

    /**
     * WebRTC answer event
     */
    socket.on('answer', ({ targetUserId, answer }) => {
        // Find target socket by userId
        const socketRooms = Array.from(socket.rooms).filter(room => room !== socket.id)
        const roomId = socketRooms[0]

        if (!roomId) return

        const participants = getRoomParticipants(roomId)

        // Find target participant
        participants.forEach((participant, socketId) => {
            if (participant.userId === targetUserId) {
                // Send answer to target
                io.to(socketId).emit('answer', {
                    userId: getParticipantData(roomId, socket.id).userId,
                    username: getParticipantData(roomId, socket.id).username,
                    answer
                })
            }
        })
    })

    /**
     * ICE candidate event
     */
    socket.on('ice-candidate', ({ targetUserId, candidate }) => {
        // Find target socket by userId
        const socketRooms = Array.from(socket.rooms).filter(room => room !== socket.id)
        const roomId = socketRooms[0]

        if (!roomId) return

        const participants = getRoomParticipants(roomId)

        // Find target participant
        participants.forEach((participant, socketId) => {
            if (participant.userId === targetUserId) {
                // Send ICE candidate to target
                io.to(socketId).emit('ice-candidate', {
                    userId: getParticipantData(roomId, socket.id).userId,
                    candidate
                })
            }
        })
    })

    /**
     * Chat message event
     */
    socket.on('chat-message', ({ roomId, message }) => {
        const participantData = getParticipantData(roomId, socket.id)

        if (!participantData) return

        const messageData = {
            userId: participantData.userId,
            username: participantData.username,
            message,
            timestamp: Date.now()
        }

        // Broadcast to all participants in room (including sender for consistency)
        io.to(roomId).emit('chat-message', messageData)

        console.log(`Chat message in room ${roomId} from ${participantData.username}`)
    })

    /**
     * Media state change event
     */
    socket.on('media-state', ({ roomId, audioEnabled, videoEnabled }) => {
        const participantData = getParticipantData(roomId, socket.id)

        if (!participantData) return

        // Update participant data
        participantData.audioEnabled = audioEnabled
        participantData.videoEnabled = videoEnabled

        // Broadcast to other participants
        socket.to(roomId).emit('media-state', {
            userId: participantData.userId,
            audioEnabled,
            videoEnabled
        })

        console.log(`Media state update for ${participantData.username}: audio=${audioEnabled}, video=${videoEnabled}`)
    })

    /**
     * Screen share started event
     */
    socket.on('screen-share-started', ({ roomId }) => {
        const participantData = getParticipantData(roomId, socket.id)

        if (!participantData) return

        // Notify other participants
        socket.to(roomId).emit('screen-share-started', {
            userId: participantData.userId,
            username: participantData.username
        })

        console.log(`Screen share started by ${participantData.username} in room ${roomId}`)
    })

    /**
     * Screen share stopped event
     */
    socket.on('screen-share-stopped', ({ roomId }) => {
        const participantData = getParticipantData(roomId, socket.id)

        if (!participantData) return

        // Notify other participants
        socket.to(roomId).emit('screen-share-stopped', {
            userId: participantData.userId,
            username: participantData.username
        })

        console.log(`Screen share stopped by ${participantData.username} in room ${roomId}`)
    })

    /**
     * Disconnect event
     */
    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id)

        // Get all rooms the socket was in
        const socketRooms = Array.from(socket.rooms).filter(room => room !== socket.id)

        socketRooms.forEach(roomId => {
            const participantData = getParticipantData(roomId, socket.id)

            if (participantData) {
                // Notify other participants
                socket.to(roomId).emit('user-left', {
                    userId: participantData.userId,
                    username: participantData.username
                })

                // Remove from room
                removeParticipantFromRoom(roomId, socket.id)

                console.log(`User ${participantData.username} disconnected from room ${roomId}`)
            }
        })
    })

    /**
     * Error event
     */
    socket.on('error', (error) => {
        console.error('Socket error:', error)
    })
})

/**
 * Get local IP address for LAN access
 */
function getLocalIPAddress() {
    const interfaces = os.networkInterfaces()
    for (const name of Object.keys(interfaces)) {
        for (const interface of interfaces[name]) {
            // Skip internal and non-IPv4 addresses
            if (interface.family === 'IPv4' && !interface.internal) {
                return interface.address
            }
        }
    }
    return 'localhost'
}

// Start server
const PORT = process.env.PORT || 3000
const HOST = process.env.HOST || '0.0.0.0'  // Explicitly bind to all interfaces
const LOCAL_IP = getLocalIPAddress()

server.listen(PORT, HOST, () => {
    console.log('╔═══════════════════════════════════════════════════════╗')
    console.log('║          🎉 DotV Communication Platform              ║')
    console.log('╚═══════════════════════════════════════════════════════╝')
    console.log(``)
    console.log(`✅ Server is running and ready for connections!`)
    console.log(`🔗 Listening on: ${HOST}:${PORT}`)
    console.log(``)
    console.log(`📱 Access from this computer:`)
    console.log(`   → http://localhost:${PORT}`)
    console.log(``)
    console.log(`🌐 Access from other devices on your network:`)
    console.log(`   → http://${LOCAL_IP}:${PORT}`)
    console.log(``)
    console.log(`🏠 Room URL format: http://${LOCAL_IP}:${PORT}/room/your-room-id`)
    console.log(``)
    console.log(`📋 Test the application:`)
    console.log(`   1. Open the URL on multiple devices`)
    console.log(`   2. Create or join a room`)
    console.log(`   3. Start video calling!`)
    console.log(``)
    console.log(`⚡ Ready for WebRTC connections on your local network!`)
    console.log(``)
    console.log(`💡 To use a specific host, set HOST environment variable`)
    console.log(`   Example: HOST=192.168.1.13 npm start`)
    console.log(``)
})

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM signal received: closing HTTP server')
    server.close(() => {
        console.log('HTTP server closed')
    })
})

process.on('SIGINT', () => {
    console.log('SIGINT signal received: closing HTTP server')
    server.close(() => {
        console.log('HTTP server closed')
    })
})