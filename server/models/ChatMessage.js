/**
 * Chat Message Model - MongoDB schema for chat message persistence
 */

const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema({
    // Message identification
    messageId: {
        type: String,
        required: true,
        unique: true,
        index: true
    },

    // Room identification
    roomId: {
        type: String,
        required: true,
        index: true
    },

    // Sender information
    userId: {
        type: String,
        required: true,
        index: true
    },

    username: {
        type: String,
        required: true
    },

    // Message content
    message: {
        type: String,
        required: true,
        maxlength: 2000
    },

    // Message type
    messageType: {
        type: String,
        enum: ['user', 'system', 'notification'],
        default: 'user',
        index: true
    },

    // Message metadata
    timestamp: {
        type: Date,
        default: Date.now,
        index: true
    },

    // Additional metadata
    metadata: {
        platform: String,
        userAgent: String,
        edited: {
            type: Boolean,
            default: false
        },
        editedAt: Date,
        replyTo: String, // messageId if this is a reply
        reactions: [{
            userId: String,
            emoji: String,
            timestamp: Date
        }],
        attachments: [{
            type: {
                type: String,
                enum: ['image', 'file', 'video', 'audio']
            },
            url: String,
            name: String,
            size: Number
        }]
    },

    // Deletion
    deleted: {
        type: Boolean,
        default: false
    },

    deletedAt: Date,

    deletedBy: String
}, {
    timestamps: true,
    // Add automatic indexing for compound queries
    index: {
        roomId: 1,
        timestamp: -1
    },
    index: {
        roomId: 1,
        deleted: 1,
        timestamp: -1
    }
});

// Static method to generate message ID
chatMessageSchema.statics.generateMessageId = function() {
    return `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

// Instance method to format for socket transmission
chatMessageSchema.methods.toSocketFormat = function() {
    return {
        messageId: this.messageId,
        roomId: this.roomId,
        userId: this.userId,
        username: this.username,
        message: this.message,
        messageType: this.messageType,
        timestamp: this.timestamp.getTime(),
        deleted: this.deleted,
        metadata: this.metadata
    };
};

// Virtual for message age
chatMessageSchema.virtual('age').get(function() {
    return Date.now() - this.timestamp.getTime();
});

// Pre-save middleware
chatMessageSchema.pre('save', function(next) {
    if (!this.messageId) {
        this.messageId = this.constructor.generateMessageId();
    }
    next();
});

// Create indexes for better query performance
chatMessageSchema.index({ roomId: 1, timestamp: -1 });
chatMessageSchema.index({ userId: 1, timestamp: -1 });
chatMessageSchema.index({ roomId: 1, deleted: 1, timestamp: -1 });

const ChatMessage = mongoose.model('ChatMessage', chatMessageSchema);

module.exports = ChatMessage;
