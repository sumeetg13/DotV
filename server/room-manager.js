/**
 * Room Manager - Redis-based real-time room management
 * Handles room creation, participant tracking, and room state with Redis for performance
 */

const dbManager = require('./database');
const crypto = require('crypto');

class RoomManager {
    constructor() {
        this.roomsPrefix = 'dotv:room:';
        this.participantsPrefix = 'dotv:participants:';
        this.roomMetadataPrefix = 'dotv:metadata:';
        this.maxParticipants = parseInt(process.env.MAX_PARTICIPANTS_PER_ROOM) || 6;
        this.roomTimeout = parseInt(process.env.ROOM_TIMEOUT) || 3600000; // 1 hour
    }

    /**
     * Generate a unique user ID
     */
    generateUserId() {
        return crypto.randomBytes(16).toString('hex');
    }

    /**
     * Create a new room
     */
    async createRoom(roomData = {}) {
        const roomId = roomData.roomId || this.generateRoomId();
        const redis = dbManager.getRedis();

        const roomKey = this.roomsPrefix + roomId;
        const metadataKey = this.roomMetadataPrefix + roomId;

        // Check if room already exists
        const exists = await redis.exists(roomKey);
        if (exists) {
            return {
                success: false,
                error: 'Room already exists',
                roomId
            };
        }

        // Create room metadata
        const metadata = {
            roomId,
            createdAt: Date.now(),
            createdBy: roomData.createdBy || null,
            callMode: roomData.callMode || 'video',
            maxParticipants: this.maxParticipants,
            currentParticipants: 0,
            isActive: true,
            expiresAt: Date.now() + this.roomTimeout
        };

        // Store room data in Redis hash
        await redis.hSet(roomKey, {
            ...metadata,
            createdAt: metadata.createdAt.toString(),
            expiresAt: metadata.expiresAt.toString()
        });

        // Store metadata separately for quick access
        await redis.hSet(metadataKey, metadata);

        // Set expiration
        await redis.expire(roomKey, Math.floor(this.roomTimeout / 1000));
        await redis.expire(metadataKey, Math.floor(this.roomTimeout / 1000));

        console.log(`[RoomManager] Room created: ${roomId}`);
        return {
            success: true,
            roomId,
            metadata
        };
    }

    /**
     * Get room information
     */
    async getRoom(roomId) {
        const redis = dbManager.getRedis();
        const roomKey = this.roomsPrefix + roomId;

        const roomData = await redis.hGetAll(roomKey);
        if (!roomData || Object.keys(roomData).length === 0) {
            return null;
        }

        return {
            ...roomData,
            createdAt: parseInt(roomData.createdAt),
            expiresAt: parseInt(roomData.expiresAt),
            currentParticipants: parseInt(roomData.currentParticipants || 0),
            maxParticipants: parseInt(roomData.maxParticipants)
        };
    }

    /**
     * Check if room exists and is active
     */
    async roomExists(roomId) {
        const room = await this.getRoom(roomId);
        return room !== null && room.isActive;
    }

    /**
     * Add participant to room
     */
    async addParticipant(roomId, participantData) {
        const redis = dbManager.getRedis();
        const roomKey = this.roomsPrefix + roomId;
        const participantsKey = this.participantsPrefix + roomId;

        // Check if room exists, create if not
        const room = await this.getRoom(roomId);
        if (!room) {
            await this.createRoom({ roomId });
        } else if (room.currentParticipants >= this.maxParticipants) {
            return {
                success: false,
                error: `Room is full (max ${this.maxParticipants} participants)`
            };
        }

        // Generate user ID if not provided
        const userId = participantData.userId || this.generateUserId();

        const participant = {
            userId,
            username: participantData.username || `User_${userId.substring(0, 4)}`,
            callMode: participantData.callMode || 'video',
            socketId: participantData.socketId,
            joinedAt: Date.now(),
            audioEnabled: participantData.audioEnabled !== false,
            videoEnabled: participantData.videoEnabled !== false,
            isScreenSharing: false,
            platform: participantData.platform || 'unknown'
        };

        // Add to participants set and hash
        const memberKey = `${participantsKey}:${userId}`;

        await redis.hSet(memberKey, participant);
        await redis.sAdd(participantsKey, memberKey);
        await redis.expire(memberKey, this.roomTimeout / 1000);

        // Update room participant count
        await redis.hIncrBy(roomKey, 'currentParticipants', 1);

        // Refresh room expiration
        await redis.expire(roomKey, this.roomTimeout / 1000);

        // Get all current participants
        const participants = await this.getRoomParticipants(roomId);

        console.log(`[RoomManager] Participant ${userId} joined room ${roomId}`);
        return {
            success: true,
            userId,
            participants,
            room: await this.getRoom(roomId)
        };
    }

    /**
     * Remove participant from room
     */
    async removeParticipant(roomId, userId) {
        const redis = dbManager.getRedis();
        const participantsKey = this.participantsPrefix + roomId;
        const roomKey = this.roomsPrefix + roomId;
        const memberKey = `${participantsKey}:${userId}`;

        // Get participant data before removal
        const participant = await redis.hGetAll(memberKey);

        // Remove from participants set and delete hash
        await redis.sRem(participantsKey, memberKey);
        await redis.del(memberKey);

        // Update room participant count
        const count = await redis.hIncrBy(roomKey, 'currentParticipants', -1);

        console.log(`[RoomManager] Participant ${userId} left room ${roomId}`);

        // If no participants left, mark room as inactive
        if (count <= 0) {
            await this.markRoomInactive(roomId);
        }

        return {
            success: true,
            userId,
            remainingParticipants: count,
            participant
        };
    }

    /**
     * Get all participants in a room
     */
    async getRoomParticipants(roomId) {
        const redis = dbManager.getRedis();
        const participantsKey = this.participantsPrefix + roomId;

        const memberKeys = await redis.sMembers(participantsKey);
        const participants = [];

        for (const memberKey of memberKeys) {
            const participantData = await redis.hGetAll(memberKey);
            if (participantData && Object.keys(participantData).length > 0) {
                participants.push({
                    ...participantData,
                    joinedAt: parseInt(participantData.joinedAt)
                });
            }
        }

        return participants;
    }

    /**
     * Get participant data
     */
    async getParticipant(roomId, userId) {
        const redis = dbManager.getRedis();
        const memberKey = `${this.participantsPrefix}${roomId}:${userId}`;

        const participant = await redis.hGetAll(memberKey);
        if (!participant || Object.keys(participant).length === 0) {
            return null;
        }

        return {
            ...participant,
            joinedAt: parseInt(participant.joinedAt)
        };
    }

    /**
     * Update participant data
     */
    async updateParticipant(roomId, userId, updates) {
        const redis = dbManager.getRedis();
        const memberKey = `${this.participantsPrefix}${roomId}:${userId}`;

        const exists = await redis.exists(memberKey);
        if (!exists) {
            return {
                success: false,
                error: 'Participant not found'
            };
        }

        // Update participant data
        await redis.hSet(memberKey, updates);

        return {
            success: true,
            participant: await this.getParticipant(roomId, userId)
        };
    }

    /**
     * Update participant media state
     */
    async updateParticipantMediaState(roomId, userId, mediaState) {
        return this.updateParticipant(roomId, userId, {
            audioEnabled: mediaState.audioEnabled,
            videoEnabled: mediaState.videoEnabled,
            isScreenSharing: mediaState.isScreenSharing || false
        });
    }

    /**
     * Get participant count for room
     */
    async getParticipantCount(roomId) {
        const redis = dbManager.getRedis();
        const participantsKey = this.participantsPrefix + roomId;

        const count = await redis.sCard(participantsKey);
        return count;
    }

    /**
     * Mark room as inactive
     */
    async markRoomInactive(roomId) {
        const redis = dbManager.getRedis();
        const roomKey = this.roomsPrefix + roomId;

        await redis.hSet(roomKey, {
            isActive: 'false',
            closedAt: Date.now().toString()
        });

        console.log(`[RoomManager] Room ${roomId} marked as inactive`);
    }

    /**
     * Delete room
     */
    async deleteRoom(roomId) {
        const redis = dbManager.getRedis();
        const roomKey = this.roomsPrefix + roomId;
        const participantsKey = this.participantsPrefix + roomId;
        const metadataKey = this.roomMetadataPrefix + roomId;

        // Delete all participant data
        const memberKeys = await redis.sMembers(participantsKey);
        for (const memberKey of memberKeys) {
            await redis.del(memberKey);
        }

        // Delete room data
        await redis.del(roomKey);
        await redis.del(participantsKey);
        await redis.del(metadataKey);

        console.log(`[RoomManager] Room ${roomId} deleted`);
        return { success: true };
    }

    /**
     * Clean up expired rooms
     */
    async cleanupExpiredRooms() {
        const redis = dbManager.getRedis();
        const pattern = this.roomsPrefix + '*';
        const keys = await redis.keys(pattern);

        let cleaned = 0;
        const now = Date.now();

        for (const key of keys) {
            const roomData = await redis.hGetAll(key);
            if (roomData && roomData.expiresAt) {
                const expiresAt = parseInt(roomData.expiresAt);
                if (expiresAt < now) {
                    const roomId = key.replace(this.roomsPrefix, '');
                    await this.deleteRoom(roomId);
                    cleaned++;
                }
            }
        }

        if (cleaned > 0) {
            console.log(`[RoomManager] Cleaned up ${cleaned} expired rooms`);
        }

        return cleaned;
    }

    /**
     * Get all active rooms (for debugging/admin)
     */
    async getAllActiveRooms() {
        const redis = dbManager.getRedis();
        const pattern = this.roomsPrefix + '*';
        const keys = await redis.keys(pattern);

        const rooms = [];
        for (const key of keys) {
            const roomData = await redis.hGetAll(key);
            if (roomData && roomData.isActive === 'true') {
                rooms.push({
                    roomId: key.replace(this.roomsPrefix, ''),
                    ...roomData,
                    currentParticipants: parseInt(roomData.currentParticipants || 0)
                });
            }
        }

        return rooms;
    }

    /**
     * Get room statistics
     */
    async getRoomStats(roomId) {
        const room = await this.getRoom(roomId);
        if (!room) {
            return null;
        }

        const participants = await this.getRoomParticipants(roomId);

        return {
            roomId,
            isActive: room.isActive === 'true',
            currentParticipants: participants.length,
            maxParticipants: room.maxParticipants,
            callMode: room.callMode,
            createdAt: room.createdAt,
            expiresAt: room.expiresAt,
            participants: participants.map(p => ({
                userId: p.userId,
                username: p.username,
                callMode: p.callMode,
                audioEnabled: p.audioEnabled === 'true',
                videoEnabled: p.videoEnabled === 'true',
                platform: p.platform
            }))
        };
    }

    /**
     * Generate random room ID
     */
    generateRoomId() {
        const adjectives = ['swift', 'bright', 'calm', 'happy', 'smart', 'quick', 'clear', 'smooth'];
        const nouns = ['meeting', 'chat', 'call', 'room', 'talk', 'connect', 'gather', 'conference'];
        const randomNum = Math.floor(Math.random() * 999);

        const adjective = adjectives[Math.floor(Math.random() * adjectives.length)];
        const noun = nouns[Math.floor(Math.random() * nouns.length)];

        return `${adjective}-${noun}-${randomNum}`;
    }

    /**
     * Search for rooms by criteria
     */
    async searchRooms(criteria = {}) {
        const rooms = await this.getAllActiveRooms();
        let filtered = rooms;

        if (criteria.callMode) {
            filtered = filtered.filter(room => room.callMode === criteria.callMode);
        }

        if (criteria.minParticipants !== undefined) {
            filtered = filtered.filter(room => room.currentParticipants >= criteria.minParticipants);
        }

        if (criteria.maxParticipants !== undefined) {
            filtered = filtered.filter(room => room.currentParticipants <= criteria.maxParticipants);
        }

        if (criteria.hasSpace) {
            filtered = filtered.filter(room => room.currentParticipants < room.maxParticipants);
        }

        return filtered;
    }
}

// Create singleton instance
const roomManager = new RoomManager();

module.exports = roomManager;
