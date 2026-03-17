/**
 * WebRTC Manager - Handles multi-party WebRTC peer connections
 */
class WebRTCManager {
    constructor() {
        this.peers = new Map(); // userId -> RTCPeerConnection
        this.remoteStreams = new Map(); // userId -> MediaStream

        // ICE servers configuration
        this.iceServers = [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
            { urls: 'stun:stun2.l.google.com:19302' }
        ];

        // WebRTC configuration
        this.rtcConfig = {
            iceServers: this.iceServers,
            iceTransportPolicy: 'all', // Optimized for LAN
            bundlePolicy: 'max-bundle',
            rtcpMuxPolicy: 'require'
        };
    }

    /**
     * Create a new peer connection for a user
     */
    async createPeerConnection(userId, localStream) {
        // Close existing connection if any
        if (this.peers.has(userId)) {
            this.closePeerConnection(userId);
        }

        try {
            const pc = new RTCPeerConnection(this.rtcConfig);

            // Add local tracks to the peer connection
            if (localStream) {
                localStream.getTracks().forEach(track => {
                    pc.addTrack(track, localStream);
                });
            }

            // Handle ICE candidates
            pc.onicecandidate = (event) => {
                if (event.candidate) {
                    this.onIceCandidate(userId, event.candidate);
                }
            };

            // Handle remote streams
            pc.ontrack = (event) => {
                this.onTrack(userId, event.streams[0]);
            };

            // Handle connection state changes
            pc.onconnectionstatechange = () => {
                this.onConnectionStateChange(userId, pc.connectionState);
            };

            // Handle ICE connection state changes
            pc.oniceconnectionstatechange = () => {
                this.onIceConnectionStateChange(userId, pc.iceConnectionState);
            };

            // Store the peer connection
            this.peers.set(userId, pc);

            return pc;
        } catch (error) {
            console.error(`Error creating peer connection for ${userId}:`, error);
            throw error;
        }
    }

    /**
     * Create offer for a peer
     */
    async createOffer(userId) {
        const pc = this.peers.get(userId);
        if (!pc) {
            throw new Error(`No peer connection found for ${userId}`);
        }

        try {
            const offer = await pc.createOffer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: true
            });

            await pc.setLocalDescription(offer);

            return offer;
        } catch (error) {
            console.error(`Error creating offer for ${userId}:`, error);
            throw error;
        }
    }

    /**
     * Create answer for an offer
     */
    async createAnswer(userId, offer) {
        const pc = this.peers.get(userId);
        if (!pc) {
            throw new Error(`No peer connection found for ${userId}`);
        }

        try {
            await pc.setRemoteDescription(new RTCSessionDescription(offer));

            const answer = await pc.createAnswer({
                offerToReceiveAudio: true,
                offerToReceiveVideo: true
            });

            await pc.setLocalDescription(answer);

            return answer;
        } catch (error) {
            console.error(`Error creating answer for ${userId}:`, error);
            throw error;
        }
    }

    /**
     * Set remote description (answer)
     */
    async setRemoteDescription(userId, answer) {
        const pc = this.peers.get(userId);
        if (!pc) {
            throw new Error(`No peer connection found for ${userId}`);
        }

        try {
            await pc.setRemoteDescription(new RTCSessionDescription(answer));
        } catch (error) {
            console.error(`Error setting remote description for ${userId}:`, error);
            throw error;
        }
    }

    /**
     * Add ICE candidate
     */
    async addIceCandidate(userId, candidate) {
        const pc = this.peers.get(userId);
        if (!pc) {
            console.warn(`No peer connection found for ${userId}, skipping ICE candidate`);
            return;
        }

        try {
            await pc.addIceCandidate(new RTCIceCandidate(candidate));
        } catch (error) {
            console.error(`Error adding ICE candidate for ${userId}:`, error);
        }
    }

    /**
     * Handle ICE candidate event
     */
    onIceCandidate(userId, candidate) {
        // This will be called by the UI/app layer
        if (window.webrtcCallbacks && window.webrtcCallbacks.onIceCandidate) {
            window.webrtcCallbacks.onIceCandidate(userId, candidate);
        }
    }

    /**
     * Handle track event (remote stream)
     */
    onTrack(userId, stream) {
        this.remoteStreams.set(userId, stream);

        // Notify UI layer
        if (window.webrtcCallbacks && window.webrtcCallbacks.onTrack) {
            window.webrtcCallbacks.onTrack(userId, stream);
        }
    }

    /**
     * Handle connection state change
     */
    onConnectionStateChange(userId, connectionState) {
        console.log(`Connection state for ${userId}: ${connectionState}`);

        // Notify UI layer
        if (window.webrtcCallbacks && window.webrtcCallbacks.onConnectionStateChange) {
            window.webrtcCallbacks.onConnectionStateChange(userId, connectionState);
        }

        // Clean up failed connections
        if (connectionState === 'failed' || connectionState === 'disconnected') {
            setTimeout(() => {
                const pc = this.peers.get(userId);
                if (pc && pc.connectionState === connectionState) {
                    this.closePeerConnection(userId);
                }
            }, 5000); // Wait 5 seconds before cleanup
        }
    }

    /**
     * Handle ICE connection state change
     */
    onIceConnectionStateChange(userId, iceConnectionState) {
        console.log(`ICE connection state for ${userId}: ${iceConnectionState}`);

        // Notify UI layer
        if (window.webrtcCallbacks && window.webrtcCallbacks.onIceConnectionStateChange) {
            window.webrtcCallbacks.onIceConnectionStateChange(userId, iceConnectionState);
        }
    }

    /**
     * Get remote stream for a user
     */
    getRemoteStream(userId) {
        return this.remoteStreams.get(userId);
    }

    /**
     * Get all remote streams
     */
    getAllRemoteStreams() {
        return Array.from(this.remoteStreams.entries()).map(([userId, stream]) => ({
            userId,
            stream
        }));
    }

    /**
     * Replace video track for all peers (for screen sharing)
     */
    async replaceVideoTrackForAllPeers(newTrack) {
        const promises = [];

        this.peers.forEach((pc, userId) => {
            const sender = pc.getSenders().find(s =>
                s.track && s.track.kind === 'video'
            );

            if (sender) {
                promises.push(sender.replaceTrack(newTrack));
            }
        });

        await Promise.all(promises);
    }

    /**
     * Close peer connection for a specific user
     */
    closePeerConnection(userId) {
        const pc = this.peers.get(userId);
        if (pc) {
            pc.close();
            this.peers.delete(userId);
        }

        this.remoteStreams.delete(userId);

        // Notify UI layer
        if (window.webrtcCallbacks && window.webrtcCallbacks.onPeerRemoved) {
            window.webrtcCallbacks.onPeerRemoved(userId);
        }
    }

    /**
     * Close all peer connections
     */
    closeAllPeerConnections() {
        this.peers.forEach((pc, userId) => {
            pc.close();
        });

        this.peers.clear();
        this.remoteStreams.clear();
    }

    /**
     * Get connection stats for a peer
     */
    async getStats(userId) {
        const pc = this.peers.get(userId);
        if (!pc) {
            return null;
        }

        try {
            const stats = await pc.getStats();
            return stats;
        } catch (error) {
            console.error(`Error getting stats for ${userId}:`, error);
            return null;
        }
    }

    /**
     * Get all peer connection stats
     */
    async getAllStats() {
        const stats = new Map();

        for (const [userId, pc] of this.peers) {
            try {
                const peerStats = await pc.getStats();
                stats.set(userId, peerStats);
            } catch (error) {
                console.error(`Error getting stats for ${userId}:`, error);
            }
        }

        return stats;
    }

    /**
     * Get peer count
     */
    getPeerCount() {
        return this.peers.size;
    }

    /**
     * Get all peer IDs
     */
    getAllPeerIds() {
        return Array.from(this.peers.keys());
    }

    /**
     * Check if peer exists
     */
    hasPeer(userId) {
        return this.peers.has(userId);
    }

    /**
     * Get peer connection
     */
    getPeerConnection(userId) {
        return this.peers.get(userId);
    }

    /**
     * Restart ICE for all peers
     */
    async restartIceForAll() {
        const promises = [];

        this.peers.forEach(async (pc, userId) => {
            try {
                // Create new offer to restart ICE
                const offer = await pc.createOffer({ iceRestart: true });
                await pc.setLocalDescription(offer);

                // Notify callbacks to send new offer
                if (window.webrtcCallbacks && window.webrtcCallbacks.onIceRestart) {
                    window.webrtcCallbacks.onIceRestart(userId, offer);
                }
            } catch (error) {
                console.error(`Error restarting ICE for ${userId}:`, error);
            }
        });
    }
}

// Create global WebRTC manager instance
const webrtcManager = new WebRTCManager();