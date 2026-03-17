/**
 * Chat Manager - Handles real-time chat functionality
 */
class ChatManager {
    constructor() {
        this.messages = [];
        this.maxMessages = 100; // Limit message history
    }

    /**
     * Add a message to chat
     */
    addMessage(message) {
        const messageObj = {
            id: this.generateMessageId(),
            timestamp: Date.now(),
            ...message
        };

        this.messages.push(messageObj);

        // Keep only recent messages
        if (this.messages.length > this.maxMessages) {
            this.messages = this.messages.slice(-this.maxMessages);
        }

        return messageObj;
    }

    /**
     * Get all messages
     */
    getAllMessages() {
        return this.messages;
    }

    /**
     * Get recent messages
     */
    getRecentMessages(count = 50) {
        return this.messages.slice(-count);
    }

    /**
     * Clear all messages
     */
    clearMessages() {
        this.messages = [];
    }

    /**
     * Generate unique message ID
     */
    generateMessageId() {
        return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Format timestamp
     */
    formatTimestamp(timestamp) {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now - date;
        const diffMins = Math.floor(diffMs / 60000);

        if (diffMins < 1) {
            return 'Just now';
        } else if (diffMins < 60) {
            return `${diffMins}m ago`;
        } else if (diffMins < 1440) { // 24 hours
            const hours = Math.floor(diffMins / 60);
            return `${hours}h ago`;
        } else {
            return date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit'
            });
        }
    }

    /**
     * Create system message
     */
    createSystemMessage(text) {
        return this.addMessage({
            type: 'system',
            message: text,
            sender: 'System'
        });
    }

    /**
     * Create user message
     */
    createUserMessage(userId, username, text, isLocal = false) {
        return this.addMessage({
            type: 'user',
            userId,
            username,
            message: text,
            isLocal
        });
    }

    /**
     * Get message count
     */
    getMessageCount() {
        return this.messages.length;
    }

    /**
     * Get unread count (excluding system messages)
     */
    getUnreadCount() {
        return this.messages.filter(msg =>
            msg.type === 'user' && !msg.isLocal && !msg.read
        ).length;
    }

    /**
     * Mark messages as read
     */
    markAsRead() {
        this.messages.forEach(msg => {
            if (msg.type === 'user' && !msg.isLocal) {
                msg.read = true;
            }
        });
    }

    /**
     * Get message stats
     */
    getStats() {
        const userMessages = this.messages.filter(msg => msg.type === 'user');
        const systemMessages = this.messages.filter(msg => msg.type === 'system');
        const localMessages = userMessages.filter(msg => msg.isLocal);
        const remoteMessages = userMessages.filter(msg => !msg.isLocal);

        return {
            total: this.messages.length,
            userMessages: userMessages.length,
            systemMessages: systemMessages.length,
            localMessages: localMessages.length,
            remoteMessages: remoteMessages.length
        };
    }
}

// Create global chat manager instance
const chatManager = new ChatManager();