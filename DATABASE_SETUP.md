# DotV Database Setup Guide

This guide explains how to set up Redis and MongoDB for the DotV real-time communication platform.

## Why These Databases?

### Redis (Real-time Room Management)
- **Ultra-fast** in-memory operations
- **Perfect for** real-time participant tracking
- **Handles** room state, presence, and sessions
- **Supports** pub/sub for real-time updates
- **Scales** horizontally with Redis Cluster

### MongoDB (Chat Persistence)
- **Flexible schema** for different message types
- **Powerful queries** for search and history
- **Scales** horizontally with sharding
- **Stores** chat history persistently
- **Supports** complex aggregations

## Quick Setup with Docker (Recommended)

The easiest way to get started is using Docker Compose:

```bash
# Create docker-compose.yml
docker-compose up -d
```

This will start both Redis and MongoDB with proper configuration.

## Manual Setup

### Redis Installation

#### macOS
```bash
# Using Homebrew
brew install redis
brew services start redis
```

#### Ubuntu/Debian
```bash
sudo apt update
sudo apt install redis-server
sudo systemctl start redis
```

#### Windows
```bash
# Using Chocolatey
choco install redis-64
```

Or use Docker:
```bash
docker run -d -p 6379:6379 --name redis redis:alpine
```

#### Verify Redis
```bash
redis-cli ping
# Should respond with: PONG
```

### MongoDB Installation

#### macOS
```bash
# Using Homebrew
brew tap mongodb/brew
brew install mongodb-community
brew services start mongodb-community
```

#### Ubuntu/Debian
```bash
# Import MongoDB public GPG key
wget -qO - https://www.mongodb.org/static/pgp/server-6.0.asc | sudo apt-key add -

# Add MongoDB repository
echo "deb [ arch=amd64,arm64 ] https://repo.mongodb.org/apt/ubuntu focal/mongodb-org/6.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-6.0.list

# Install
sudo apt update
sudo apt install -y mongodb-org
sudo systemctl start mongod
```

#### Windows
Download from: https://www.mongodb.com/try/download/community

Or use Docker:
```bash
docker run -d -p 27017:27017 --name mongodb mongo:latest
```

#### Verify MongoDB
```bash
mongosh
# Or with older versions:
mongo
```

## Environment Configuration

Create a `.env` file in your project root:

```bash
# Server Configuration
PORT=3000
NODE_ENV=development

# Redis Configuration
REDIS_HOST=localhost
REDIS_PORT=6379
REDIS_PASSWORD=
REDIS_DB=0

# MongoDB Configuration
MONGODB_URI=mongodb://localhost:27017/dotv
MONGODB_DB_NAME=dotv

# Or use MongoDB Atlas (cloud):
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/dotv

# Application Settings
MAX_PARTICIPANTS_PER_ROOM=6
ROOM_TIMEOUT=3600000
```

## Docker Compose Setup (Easiest)

Create `docker-compose.yml`:

```yaml
version: '3.8'

services:
  redis:
    image: redis:7-alpine
    container_name: dotv-redis
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    command: redis-server --appendonly yes
    restart: unless-stopped

  mongodb:
    image: mongo:7
    container_name: dotv-mongodb
    ports:
      - "27017:27017"
    environment:
      MONGO_INITDB_DATABASE: dotv
    volumes:
      - mongodb-data:/data/db
    restart: unless-stopped

volumes:
  redis-data:
  mongodb-data:
```

Start services:
```bash
docker-compose up -d
```

Stop services:
```bash
docker-compose down
```

## Cloud Options

### Redis Cloud

1. **Redis Cloud** (Free tier available)
   - Sign up at: https://redis.com/try-free/
   - Get connection URL
   - Update `.env`: `REDIS_URL=redis://...`

2. **AWS ElastiCache**
   - Available in AWS console
   - Requires VPC configuration

3. **Azure Cache for Redis**
   - Available in Azure portal

### MongoDB Cloud

1. **MongoDB Atlas** (Free tier available)
   - Sign up at: https://www.mongodb.com/cloud/atlas
   - Create cluster (Free M0 tier)
   - Get connection string
   - Update `.env`: `MONGODB_URI=mongodb+srv://...`

## Installation and Startup

### Install Dependencies

```bash
npm install
```

### Copy Environment File

```bash
cp .env.example .env
# Edit .env with your configuration
```

### Start the Server

```bash
npm start
```

### Verify Everything Works

1. Check server health: http://localhost:3000/health
2. Open room: http://localhost:3000/room/test-room-123
3. Check Redis/MongoDB connections in health endpoint

## Testing the Setup

### Test Redis Connection

```bash
redis-cli
> KEYS dotv:*
> HGETALL dotv:room:test-room-123
> SMEMBERS dotv:participants:test-room-123
```

### Test MongoDB Connection

```bash
mongosh dotv
> show collections
> db.chatmessages.find().pretty()
> db.chatmessages.countDocuments()
```

### Load Testing

```bash
# Create multiple rooms
for i in {1..10}; do
  curl http://localhost:3000/api/room/test-room-$i
done

# Check server health
curl http://localhost:3000/health
```

## Performance Tuning

### Redis Optimization

```bash
# In redis.conf or via command line
maxmemory 256mb
maxmemory-policy allkeys-lru
save 900 1
save 300 10
save 60 10000
```

### MongoDB Optimization

```javascript
// Add indexes for better performance
db.chatmessages.createIndex({ roomId: 1, timestamp: -1 })
db.chatmessages.createIndex({ userId: 1, timestamp: -1 })
db.chatmessages.createIndex({ roomId: 1, deleted: 1, timestamp: -1 })
```

## Backup and Recovery

### Redis Backup

```bash
# Manual backup
redis-cli BGSAVE

# Or copy RDB file
cp /var/lib/redis/dump.rdb backup/
```

### MongoDB Backup

```bash
# Manual backup
mongodump --db=dotv --out=backup/

# Restore
mongorestore --db=dotv backup/dotv
```

## Monitoring

### Redis Monitoring

```bash
# CLI monitoring
redis-cli INFO

# Real-time commands
redis-cli MONITOR
```

### MongoDB Monitoring

```bash
# MongoDB stats
mongosh --eval "db.stats()"
db.chatmessages.stats()
```

## Troubleshooting

### Redis Connection Issues

```bash
# Check if Redis is running
redis-cli ping

# Check Redis logs
tail -f /var/log/redis/redis.log

# Test connection
telnet localhost 6379
```

### MongoDB Connection Issues

```bash
# Check if MongoDB is running
pgrep -lf mongod

# Check MongoDB logs
tail -f /var/log/mongodb/mongod.log

# Test connection
mongosh --eval "db.adminCommand('ping')"
```

### Port Conflicts

```bash
# Check what's using port 6379 (Redis)
lsof -i :6379

# Check what's using port 27017 (MongoDB)
lsof -i :27017
```

## Production Considerations

1. **Use strong passwords** for Redis and MongoDB
2. **Enable TLS/SSL** for connections
3. **Set up replication** for high availability
4. **Configure backups** to run automatically
5. **Monitor performance** with tools like:
   - Redis: RedisInsight
   - MongoDB: MongoDB Atlas
6. **Scale horizontally** when needed
7. **Use connection pooling** for better performance

## Migration from In-Memory to Database

The enhanced server (`server-enhanced.js`) uses Redis and MongoDB while the legacy server (`server.js`) uses in-memory storage. To migrate:

1. Install and start Redis and MongoDB
2. Update `.env` with connection details
3. Run `npm start` (uses enhanced server by default)
4. Existing rooms will auto-create in Redis on first access
5. Chat messages will persist to MongoDB automatically

## Support

For issues with:
- **Redis**: https://redis.io/docs/
- **MongoDB**: https://docs.mongodb.com/
- **DotV**: Check GitHub Issues

---

**Status**: Database setup guide complete ✅

**Last Updated**: 2026-03-17
