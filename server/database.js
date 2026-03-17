/**
 * Database Configuration and Connection Manager
 * Handles Redis and MongoDB connections with proper error handling and reconnection logic
 */

const redis = require('redis');
const mongoose = require('mongoose');
require('dotenv').config();

class DatabaseManager {
    constructor() {
        this.redisClient = null;
        this.isConnected = {
            redis: false,
            mongodb: false
        };
    }

    /**
     * Initialize all database connections
     */
    async initialize() {
        try {
            console.log('[Database] Initializing database connections...');

            // Connect to Redis
            await this.connectRedis();

            // Connect to MongoDB
            await this.connectMongoDB();

            console.log('[Database] All databases connected successfully');
            return true;

        } catch (error) {
            console.error('[Database] Failed to initialize databases:', error);
            throw error;
        }
    }

    /**
     * Connect to Redis
     */
    async connectRedis() {
        try {
            const redisUrl = process.env.REDIS_URL ||
                           `redis://${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || 6379}`;

            this.redisClient = redis.createClient({
                url: redisUrl,
                password: process.env.REDIS_PASSWORD || undefined,
                database: parseInt(process.env.REDIS_DB || '0'),
                retry_strategy: (times) => {
                    const delay = Math.min(times * 50, 2000);
                    console.log(`[Redis] Reconnection attempt ${times}, delay: ${delay}ms`);
                    return delay;
                },
                maxRetriesPerRequest: 3
            });

            // Event handlers
            this.redisClient.on('connect', () => {
                console.log('[Redis] Connected to Redis server');
                this.isConnected.redis = true;
            });

            this.redisClient.on('ready', () => {
                console.log('[Redis] Redis client ready');
                this.isConnected.redis = true;
            });

            this.redisClient.on('error', (error) => {
                console.error('[Redis] Client error:', error);
                this.isConnected.redis = false;
            });

            this.redisClient.on('reconnecting', () => {
                console.log('[Redis] Reconnecting...');
            });

            // Connect
            await this.redisClient.connect();
            console.log('[Redis] Connection established');

        } catch (error) {
            console.error('[Redis] Connection failed:', error);
            this.isConnected.redis = false;
            throw new Error('Failed to connect to Redis');
        }
    }

    /**
     * Connect to MongoDB
     */
    async connectMongoDB() {
        try {
            const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/dotv';

            mongoose.set('strictQuery', false);

            // Event handlers
            mongoose.connection.on('connected', () => {
                console.log('[MongoDB] Connected to MongoDB');
                this.isConnected.mongodb = true;
            });

            mongoose.connection.on('error', (error) => {
                console.error('[MongoDB] Connection error:', error);
                this.isConnected.mongodb = false;
            });

            mongoose.connection.on('disconnected', () => {
                console.warn('[MongoDB] Disconnected from MongoDB');
                this.isConnected.mongodb = false;
            });

            // Connection options
            const options = {
                serverSelectionTimeoutMS: 5000,
                socketTimeoutMS: 45000,
                maxPoolSize: 10,
                minPoolSize: 2,
                retryWrites: true,
                retryReads: true
            };

            await mongoose.connect(mongoUri, options);
            console.log('[MongoDB] Connection established');

        } catch (error) {
            console.error('[MongoDB] Connection failed:', error);
            this.isConnected.mongodb = false;
            throw new Error('Failed to connect to MongoDB');
        }
    }

    /**
     * Get Redis client
     */
    getRedis() {
        if (!this.isConnected.redis || !this.redisClient) {
            throw new Error('Redis client is not connected');
        }
        return this.redisClient;
    }

    /**
     * Get MongoDB connection
     */
    getMongoDB() {
        if (!this.isConnected.mongodb) {
            throw new Error('MongoDB is not connected');
        }
        return mongoose.connection;
    }

    /**
     * Check if all databases are connected
     */
    isFullyConnected() {
        return this.isConnected.redis && this.isConnected.mongodb;
    }

    /**
     * Health check
     */
    async healthCheck() {
        const health = {
            redis: { connected: false, latency: null },
            mongodb: { connected: false, latency: null }
        };

        // Check Redis
        if (this.redisClient && this.isConnected.redis) {
            try {
                const start = Date.now();
                await this.redisClient.ping();
                health.redis.connected = true;
                health.redis.latency = Date.now() - start;
            } catch (error) {
                health.redis.connected = false;
                health.redis.error = error.message;
            }
        }

        // Check MongoDB
        if (this.isConnected.mongodb) {
            try {
                const start = Date.now();
                await mongoose.connection.db.admin().ping();
                health.mongodb.connected = true;
                health.mongodb.latency = Date.now() - start;
            } catch (error) {
                health.mongodb.connected = false;
                health.mongodb.error = error.message;
            }
        }

        return health;
    }

    /**
     * Close all connections
     */
    async close() {
        console.log('[Database] Closing all connections...');

        try {
            // Close Redis
            if (this.redisClient) {
                await this.redisClient.quit();
                console.log('[Redis] Connection closed');
                this.isConnected.redis = false;
            }

            // Close MongoDB
            if (mongoose.connection.readyState === 1) {
                await mongoose.connection.close();
                console.log('[MongoDB] Connection closed');
                this.isConnected.mongodb = false;
            }

            console.log('[Database] All connections closed successfully');

        } catch (error) {
            console.error('[Database] Error closing connections:', error);
        }
    }

    /**
     * Graceful shutdown
     */
    async shutdown() {
        console.log('[Database] Initiating graceful shutdown...');
        await this.close();
    }
}

// Create singleton instance
const dbManager = new DatabaseManager();

// Export for use in other modules
module.exports = dbManager;

// Handle process termination
process.on('SIGINT', async () => {
    console.log('[Database] SIGINT received, closing connections...');
    await dbManager.shutdown();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    console.log('[Database] SIGTERM received, closing connections...');
    await dbManager.shutdown();
    process.exit(0);
});
