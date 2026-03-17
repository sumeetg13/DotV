/**
 * Chat Manager - Handles chat message persistence with MongoDB
 * Provides real-time chat functionality with message history
 */

const ChatMessage = require('./models/ChatMessage');
const dbManager = require('./database');

class ChatManager {
    constructor() {
        this.maxHistoryLength = 100; // Max messages to return per room
        this.defaultHistoryLimit = 50;
    }

    /**
     * Save a chat message to MongoDB
     */
    async saveMessage(messageData) {
        try {
            const chatMessage = new ChatMessage({
                messageId: messageData.messageId || ChatMessage.generateMessageId(),
                roomId: messageData.roomId,
                userId: messageData.userId,
                username: messageData.username,
                message: messageData.message,
                messageType: messageData.messageType || 'user',
                timestamp: messageData.timestamp || new Date(),
                metadata: {
                    platform: messageData.platform,
                    userAgent: messageData.userAgent,
                    ...messageData.metadata
                }
            });

            const saved = await chatMessage.save();
            console.log(`[ChatManager] Message saved: ${saved.messageId} in room ${saved.roomId}`);

            return {
                success: true,
                message: saved.toSocketFormat()
            };

        } catch (error) {
            console.error('[ChatManager] Error saving message:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Get chat history for a room
     */
    async getChatHistory(roomId, options = {}) {
        try {
            const limit = Math.min(options.limit || this.defaultHistoryLimit, this.maxHistoryLength);
            const before = options.before ? new Date(options.before) : new Date();
            const after = options.after ? new Date(options.after) : null;
            const includeDeleted = options.includeDeleted || false;

            const query = {
                roomId,
                timestamp: { $lt: before }
            };

            if (after) {
                query.timestamp.$gte = after;
            }

            if (!includeDeleted) {
                query.deleted = false;
            }

            const messages = await ChatMessage
                .find(query)
                .sort({ timestamp: -1 })
                .limit(limit)
                .lean();

            // Reverse to get chronological order
            const chronologicalMessages = messages.reverse();

            return {
                success: true,
                messages: chronologicalMessages.map(msg => ({
                    messageId: msg.messageId,
                    roomId: msg.roomId,
                    userId: msg.userId,
                    username: msg.username,
                    message: msg.message,
                    messageType: msg.messageType,
                    timestamp: msg.timestamp.getTime(),
                    deleted: msg.deleted,
                    metadata: msg.metadata
                })),
                count: chronologicalMessages.length,
                hasMore: chronologicalMessages.length === limit
            };

        } catch (error) {
            console.error('[ChatManager] Error getting chat history:', error);
            return {
                success: false,
                error: error.message,
                messages: [],
                count: 0
            };
        }
    }

    /**
     * Get recent messages for a room (since a timestamp)
     */
    async getRecentMessages(roomId, sinceTimestamp) {
        return this.getChatHistory(roomId, {
            after: sinceTimestamp,
            limit: this.maxHistoryLength
        });
    }

    /**
     * Get paginated chat history
     */
    async getPaginatedHistory(roomId, options = {}) {
        try {
            const page = Math.max(options.page || 1, 1);
            const limit = Math.min(options.limit || 20, 50);
            const skip = (page - 1) * limit;

            const query = {
                roomId,
                deleted: { $ne: true }
            };

            const [messages, total] = await Promise.all([
                ChatMessage
                    .find(query)
                    .sort({ timestamp: -1 })
                    .skip(skip)
                    .limit(limit)
                    .lean(),
                ChatMessage.countDocuments(query)
            ]);

            return {
                success: true,
                messages: messages.reverse().map(msg => ({
                    messageId: msg.messageId,
                    roomId: msg.roomId,
                    userId: msg.userId,
                    username: msg.username,
                    message: msg.message,
                    messageType: msg.messageType,
                    timestamp: msg.timestamp.getTime(),
                    deleted: msg.deleted,
                    metadata: msg.metadata
                })),
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                    hasMore: skip + messages.length < total
                }
            };

        } catch (error) {
            console.error('[ChatManager] Error getting paginated history:', error);
            return {
                success: false,
                error: error.message,
                messages: [],
                pagination: { page, limit, total: 0, totalPages: 0, hasMore: false }
            };
        }
    }

    /**
     * Edit a message
     */
    async editMessage(roomId, messageId, userId, newMessage) {
        try {
            const message = await ChatMessage.findOne({
                messageId,
                roomId,
                userId,
                deleted: false
            });

            if (!message) {
                return {
                    success: false,
                    error: 'Message not found or permission denied'
                };
            }

            // Check if message is too old to edit (e.g., 10 minutes)
            const messageAge = Date.now() - message.timestamp.getTime();
            const maxEditTime = 10 * 60 * 1000; // 10 minutes

            if (messageAge > maxEditTime) {
                return {
                    success: false,
                    error: 'Message is too old to edit'
                };
            }

            message.message = newMessage;
            message.metadata.edited = true;
            message.metadata.editedAt = new Date();

            const updated = await message.save();

            return {
                success: true,
                message: updated.toSocketFormat()
            };

        } catch (error) {
            console.error('[ChatManager] Error editing message:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Delete a message
     */
    async deleteMessage(roomId, messageId, userId) {
        try {
            const message = await ChatMessage.findOne({
                messageId,
                roomId,
                userId
            });

            if (!message) {
                return {
                    success: false,
                    error: 'Message not found or permission denied'
                };
            }

            // Soft delete
            message.deleted = true;
            message.deletedAt = new Date();
            message.deletedBy = userId;

            await message.save();

            return {
                success: true,
                messageId,
                deletedAt: message.deletedAt.getTime()
            };

        } catch (error) {
            console.error('[ChatManager] Error deleting message:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Add reaction to a message
     */
    async addReaction(roomId, messageId, userId, emoji) {
        try {
            const message = await ChatMessage.findOne({
                messageId,
                roomId,
                deleted: false
            });

            if (!message) {
                return {
                    success: false,
                    error: 'Message not found'
                };
            }

            // Check if user already reacted with this emoji
            const existingReaction = message.metadata.reactions?.find(
                r => r.userId === userId && r.emoji === emoji
            );

            if (existingReaction) {
                // Remove reaction (toggle)
                message.metadata.reactions = message.metadata.reactions.filter(
                    r => r.userId !== userId || r.emoji !== emoji
                );
            } else {
                // Add reaction
                if (!message.metadata.reactions) {
                    message.metadata.reactions = [];
                }
                message.metadata.reactions.push({
                    userId,
                    emoji,
                    timestamp: new Date()
                });
            }

            await message.save();

            return {
                success: true,
                reactions: message.metadata.reactions
            };

        } catch (error) {
            console.error('[ChatManager] Error adding reaction:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Get room statistics
     */
    async getRoomStats(roomId) {
        try {
            const stats = await ChatMessage.aggregate([
                { $match: { roomId, deleted: false } },
                {
                    $group: {
                        _id: '$roomId',
                        totalMessages: { $sum: 1 },
                        uniqueUsers: { $addToSet: '$userId' },
                        firstMessage: { $min: '$timestamp' },
                        lastMessage: { $max: '$timestamp' }
                    }
                },
                {
                    $project: {
                        roomId: '$_id',
                        totalMessages: 1,
                        uniqueUserCount: { $size: '$uniqueUsers' },
                        firstMessage: 1,
                        lastMessage: 1,
                        _id: 0
                    }
                }
            ]);

            return stats[0] || {
                roomId,
                totalMessages: 0,
                uniqueUserCount: 0
            };

        } catch (error) {
            console.error('[ChatManager] Error getting room stats:', error);
            return {
                roomId,
                totalMessages: 0,
                uniqueUserCount: 0
            };
        }
    }

    /**
     * Search messages in a room
     */
    async searchMessages(roomId, searchText, options = {}) {
        try {
            const limit = Math.min(options.limit || 20, 100);
            const skip = options.skip || 0;

            const messages = await ChatMessage
                .find({
                    roomId,
                    deleted: false,
                    message: { $regex: searchText, $options: 'i' }
                })
                .sort({ timestamp: -1 })
                .skip(skip)
                .limit(limit)
                .lean();

            return {
                success: true,
                messages: messages.map(msg => ({
                    messageId: msg.messageId,
                    roomId: msg.roomId,
                    userId: msg.userId,
                    username: msg.username,
                    message: msg.message,
                    messageType: msg.messageType,
                    timestamp: msg.timestamp.getTime(),
                    metadata: msg.metadata
                })),
                count: messages.length
            };

        } catch (error) {
            console.error('[ChatManager] Error searching messages:', error);
            return {
                success: false,
                error: error.message,
                messages: [],
                count: 0
            };
        }
    }

    /**
     * Clean up old messages (maintenance task)
     */
    async cleanupOldMessages(daysToKeep = 30) {
        try {
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

            const result = await ChatMessage.deleteMany({
                timestamp: { $lt: cutoffDate },
                deleted: true
            });

            console.log(`[ChatManager] Cleaned up ${result.deletedCount} old messages`);
            return {
                success: true,
                deletedCount: result.deletedCount
            };

        } catch (error) {
            console.error('[ChatManager] Error cleaning up messages:', error);
            return {
                success: false,
                error: error.message
            };
        }
    }

    /**
     * Get user's chat activity
     */
    async getUserActivity(userId, options = {}) {
        try {
            const limit = Math.min(options.limit || 10, 50);
            const roomId = options.roomId;

            const query = {
                userId,
                deleted: false
            };

            if (roomId) {
                query.roomId = roomId;
            }

            const messages = await ChatMessage
                .find(query)
                .sort({ timestamp: -1 })
                .limit(limit)
                .lean();

            return {
                success: true,
                messages: messages.map(msg => ({
                    messageId: msg.messageId,
                    roomId: msg.roomId,
                    message: msg.message,
                    messageType: msg.messageType,
                    timestamp: msg.timestamp.getTime()
                }))
            };

        } catch (error) {
            console.error('[ChatManager] Error getting user activity:', error);
            return {
                success: false,
                error: error.message,
                messages: []
            };
        }
    }
}

// Create singleton instance
const chatManager = new ChatManager();

module.exports = chatManager;
