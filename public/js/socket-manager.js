/**
 * Socket Manager - Handles Socket.io connections and events
 */
class SocketManager {
    constructor() {
        this.socket = null;
        this.eventHandlers = new Map();
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 5;
    }

    /**
     * Initialize socket connection
     */
    connect() {
        return new Promise((resolve, reject) => {
            try {
                this.socket = io({
                    reconnection: true,
                    reconnectionDelay: 1000,
                    reconnectionAttempts: this.maxReconnectAttempts
                });

                // Connection event handlers
                this.socket.on('connect', () => {
                    console.log('Socket connected:', this.socket.id);
                    this.reconnectAttempts = 0;
                    this.emit('connection-established');
                    resolve(this.socket);
                });

                this.socket.on('disconnect', (reason) => {
                    console.log('Socket disconnected:', reason);
                    this.emit('disconnected', reason);
                });

                this.socket.on('connect_error', (error) => {
                    console.error('Socket connection error:', error);
                    this.reconnectAttempts++;

                    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
                        reject(new Error('Failed to connect to server'));
                    }

                    this.emit('connection-error', error);
                });

                // WebRTC signaling events
                this.setupSignalingEvents();

            } catch (error) {
                reject(error);
            }
        });
    }

    /**
     * Setup WebRTC signaling events
     */
    setupSignalingEvents() {
        // User joined room
        this.socket.on('user-joined', (data) => {
            console.log('User joined:', data);
            this.emit('user-joined', data);
        });

        // User left room
        this.socket.on('user-left', (data) => {
            console.log('User left:', data);
            this.emit('user-left', data);
        });

        // WebRTC offers
        this.socket.on('offer', (data) => {
            this.emit('offer', data);
        });

        // WebRTC answers
        this.socket.on('answer', (data) => {
            this.emit('answer', data);
        });

        // ICE candidates
        this.socket.on('ice-candidate', (data) => {
            this.emit('ice-candidate', data);
        });

        // Chat messages
        this.socket.on('chat-message', (data) => {
            this.emit('chat-message', data);
        });

        // Participant list updates
        this.socket.on('participants-list', (data) => {
            this.emit('participants-list', data);
        });

        // Media state updates
        this.socket.on('media-state', (data) => {
            this.emit('media-state', data);
        });

        // Screen share events
        this.socket.on('screen-share-started', (data) => {
            this.emit('screen-share-started', data);
        });

        this.socket.on('screen-share-stopped', (data) => {
            this.emit('screen-share-stopped', data);
        });

        // Error events
        this.socket.on('error', (data) => {
            console.error('Socket error:', data);
            this.emit('error', data);
        });
    }

    /**
     * Join a room
     */
    joinRoom(roomId, userInfo) {
        return new Promise((resolve, reject) => {
            this.socket.emit('join-room', {
                roomId,
                ...userInfo
            }, (response) => {
                if (response.error) {
                    reject(new Error(response.error));
                } else {
                    resolve(response);
                }
            });
        });
    }

    /**
     * Leave current room
     */
    leaveRoom() {
        this.socket.emit('leave-room');
    }

    /**
     * Send WebRTC offer
     */
    sendOffer(targetUserId, offer) {
        this.socket.emit('offer', {
            userId: state.userId,
            targetUserId,
            offer
        });
    }

    /**
     * Send WebRTC answer
     */
    sendAnswer(targetUserId, answer) {
        this.socket.emit('answer', {
            userId: state.userId,
            targetUserId,
            answer
        });
    }

    /**
     * Send ICE candidate
     */
    sendIceCandidate(targetUserId, candidate) {
        this.socket.emit('ice-candidate', {
            userId: state.userId,
            targetUserId,
            candidate
        });
    }

    /**
     * Send chat message
     */
    sendChatMessage(roomId, message) {
        this.socket.emit('chat-message', {
            roomId,
            message
        });
    }

    /**
     * Broadcast media state change
     */
    sendMediaState(roomId, mediaState) {
        this.socket.emit('media-state', {
            roomId,
            ...mediaState
        });
    }

    /**
     * Notify screen share started
     */
    sendScreenShareStarted(roomId) {
        this.socket.emit('screen-share-started', { roomId });
    }

    /**
     * Notify screen share stopped
   */
    sendScreenShareStopped(roomId) {
        this.socket.emit('screen-share-stopped', { roomId });
    }

    /**
     * Register event handler
     */
    on(event, handler) {
        if (!this.eventHandlers.has(event)) {
            this.eventHandlers.set(event, []);
        }
        this.eventHandlers.get(event).push(handler);
    }

    /**
     * Remove event handler
     */
    off(event, handler) {
        if (this.eventHandlers.has(event)) {
            const handlers = this.eventHandlers.get(event);
            const index = handlers.indexOf(handler);
            if (index > -1) {
                handlers.splice(index, 1);
            }
        }
    }

    /**
     * Emit event to registered handlers
     */
    emit(event, data) {
        if (this.eventHandlers.has(event)) {
            this.eventHandlers.get(event).forEach(handler => {
                try {
                    handler(data);
                } catch (error) {
                    console.error(`Error in event handler for ${event}:`, error);
                }
            });
        }
    }

    /**
     * Disconnect socket
     */
    disconnect() {
        if (this.socket) {
            this.socket.disconnect();
            this.socket = null;
        }
        this.eventHandlers.clear();
    }

    /**
     * Get socket ID
     */
    getId() {
        return this.socket ? this.socket.id : null;
    }

    /**
     * Check if connected
     */
    isConnected() {
        return this.socket && this.socket.connected;
    }
}

// Create global socket manager instance
const socketManager = new SocketManager();