/**
 * State Manager - Manages application state
 */
class StateManager {
    constructor() {
        // User state
        this.userId = this.generateUserId();
        this.username = '';
        this.roomId = '';
        this.callMode = 'video'; // 'video' or 'voice'

        // Media state
        this.audioEnabled = true;
        this.videoEnabled = true;
        this.screenSharing = false;

        // Connection state
        this.isConnected = false;
        this.isConnecting = false;

        // Participants state
        this.participants = new Map(); // userId -> participant data

        // UI state
        this.chatOpen = false;
        this.unreadChatMessages = 0;

        // Load saved data
        this.loadSavedData();
    }

    /**
     * Generate unique user ID
     */
    generateUserId() {
        return `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    /**
     * Load saved user data from localStorage
     */
    loadSavedData() {
        this.username = localStorage.getItem('dotv_username') || `User_${Math.floor(Math.random() * 1000)}`;
        this.callMode = localStorage.getItem('dotv_call_mode') || 'video';

        // Clear temporary storage
        localStorage.removeItem('dotv_call_mode');
    }

    /**
     * Get current user info
     */
    getUserInfo() {
        return {
            userId: this.userId,
            username: this.username,
            callMode: this.callMode,
            audioEnabled: this.audioEnabled,
            videoEnabled: this.videoEnabled
        };
    }

    /**
     * Update media state
     */
    updateMediaState(type, enabled) {
        if (type === 'audio') {
            this.audioEnabled = enabled;
        } else if (type === 'video') {
            this.videoEnabled = enabled;
        }
    }

    /**
     * Update connection state
     */
    updateConnectionState(status) {
        this.isConnected = status === 'connected';
        this.isConnecting = status === 'connecting';
    }

    /**
     * Add participant
     */
    addParticipant(userId, data) {
        this.participants.set(userId, {
            userId,
            username: data.username,
            audioEnabled: data.audioEnabled,
            videoEnabled: data.videoEnabled,
            joinedAt: Date.now()
        });
    }

    /**
     * Remove participant
     */
    removeParticipant(userId) {
        this.participants.delete(userId);
    }

    /**
     * Update participant state
     */
    updateParticipant(userId, updates) {
        const participant = this.participants.get(userId);
        if (participant) {
            Object.assign(participant, updates);
            this.participants.set(userId, participant);
        }
    }

    /**
     * Get participant count
     */
    getParticipantCount() {
        return this.participants.size + 1; // +1 for local user
    }

    /**
     * Get all participants
     */
    getAllParticipants() {
        return Array.from(this.participants.values());
    }

    /**
     * Toggle chat state
     */
    toggleChat() {
        this.chatOpen = !this.chatOpen;
        if (this.chatOpen) {
            this.unreadChatMessages = 0;
        }
        return this.chatOpen;
    }

    /**
     * Increment unread messages
     */
    incrementUnreadMessages() {
        if (!this.chatOpen) {
            this.unreadChatMessages++;
        }
    }

    /**
     * Get unread message count
     */
    getUnreadMessageCount() {
        return this.unreadChatMessages;
    }

    /**
     * Reset state (for leaving room)
     */
    reset() {
        this.participants.clear();
        this.isConnected = false;
        this.isConnecting = false;
        this.chatOpen = false;
        this.unreadChatMessages = 0;
        this.screenSharing = false;
    }
}

// Create global state instance
const state = new StateManager();