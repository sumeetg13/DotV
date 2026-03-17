# Quick Start Guide - DotV Real-Time Communication Platform

## 🚀 Quick Setup (5 Minutes)

### Prerequisites
- Node.js 18+ installed
- Redis running
- MongoDB running

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Start Databases (Docker - Easiest)
```bash
docker-compose up -d
```

### Step 3: Start the Server
```bash
npm start
```

### Step 4: Open Your Browser
Go to: http://192.168.1.13:3000

### Step 5: Test with Multiple Devices
Open the same URL on multiple devices and create/join rooms!

---

## 📱 How It Works Now

### Instant Room Joining
1. **User A opens**: `http://192.168.1.13:3000/room/meeting-123`
2. **User B opens**: `http://192.168.1.13:3000/room/meeting-123`
3. **Both instantly connect** with video/audio
4. **Chat works** for all participants
5. **Everything persists** in MongoDB

### Real-Time Features
- ✅ **Instant room joining** - No refresh needed
- ✅ **Real-time participant list** - See who's in the room
- ✅ **Live WebRTC connections** - P2P video/audio
- ✅ **Persistent chat** - Messages saved in MongoDB
- ✅ **Room state tracking** - Via Redis for speed
- ✅ **Auto-cleanup** - Empty rooms removed automatically

---

## 🏠 Access URLs

### From the Same Computer
```
http://localhost:3000
http://localhost:3000/room/your-room-name
```

### From Other Devices on Your Network
```
http://192.168.1.13:3000
http://192.168.1.13:3000/room/your-room-name
```

**To find your IP:**
- macOS/Linux: `ifconfig` or `ip addr`
- Windows: `ipconfig`

---

## 🎯 Testing the Setup

### Test 1: Single User
1. Open http://192.168.1.13:3000
2. Enter room name: "test-room"
3. Click "Join Room"
4. Allow camera/microphone permissions
5. ✅ You should see yourself

### Test 2: Multiple Users
1. **Device 1**: Join "test-room"
2. **Device 2**: Join "test-room"
3. ✅ Both should see each other
4. ✅ Chat should work between devices

### Test 3: Chat Persistence
1. Send messages in a room
2. Leave the room
3. Rejoin the same room
4. ✅ Previous messages should load

---

## 📊 Health Check

Check if everything is working:
```
http://localhost:3000/health
```

Response should show:
```json
{
  "status": "ok",
  "databases": {
    "redis": { "connected": true, "latency": 2 },
    "mongodb": { "connected": true, "latency": 5 }
  }
}
```

---

## 🔧 Troubleshooting

### "Cannot connect to server"
- ✅ Check server is running: `npm start`
- ✅ Check firewall settings
- ✅ Verify port 3000 is not blocked

### "Room not found"
- ✅ Create room by visiting the URL first
- ✅ Check Redis is running: `redis-cli ping`
- ✅ Check MongoDB is running: `mongosh`

### Camera/Microphone not working
- ✅ Allow permissions when prompted
- ✅ Check browser settings
- ✅ Try HTTPS if using remote host (some browsers require it)

### Chat messages not saving
- ✅ Check MongoDB is running
- ✅ Check connection string in `.env`
- ✅ Look for errors in server console

---

## 🗄️ Database Management

### Redis (Real-time Data)

Check what's stored:
```bash
redis-cli
> KEYS dotv:*
> HGETALL dotv:room:test-room
> SMEMBERS dotv:participants:test-room
```

### MongoDB (Chat History)

View chat messages:
```bash
mongosh dotv
> db.chatmessages.find().pretty()
> db.chatmessages.find({roomId: "test-room"}).pretty()
```

---

## 📈 Performance

### What Each Database Handles

**Redis (Fast, Real-time)**
- Room existence and state
- Participant tracking
- Session management
- Real-time presence

**MongoDB (Persistent)**
- Chat message history
- Search capability
- Analytics data
- Long-term storage

---

## 🔐 Production Setup

### 1. Use Environment Variables
```bash
cp .env.example .env
# Edit .env with your settings
```

### 2. Use Strong Passwords
```bash
# In .env
REDIS_PASSWORD=your-strong-password
MONGODB_URI=mongodb://user:password@host:27017/dotv
```

### 3. Use Cloud Services (Optional)

**Redis Cloud:**
- Redis Cloud (free tier available)
- AWS ElastiCache
- Azure Cache for Redis

**MongoDB Cloud:**
- MongoDB Atlas (free tier available)
- AWS DocumentDB
- Azure Cosmos DB

### 4. Enable HTTPS
Use a reverse proxy (nginx) with Let's Encrypt certificates.

---

## 📚 API Endpoints

### Room Management
```
GET  /api/room/:roomId          # Get room info
GET  /health                    # Server health check
```

### Chat Management
```
GET  /api/chat/:roomId/history        # Get chat history
GET  /api/chat/:roomId/search?q=text  # Search messages
```

---

## 🧪 Development

### Run in Development Mode
```bash
npm run dev
```

This uses nodemon for auto-restart on file changes.

### Run Legacy Server (No Database)
```bash
npm run start:legacy
```

### Check Logs
```bash
# Server logs
npm start 2>&1 | tee server.log

# Redis logs
docker logs dotv-redis -f

# MongoDB logs
docker logs dotv-mongodb -f
```

---

## 🎉 Features Included

### ✅ Implemented
- Instant room joining with Redis
- Persistent chat with MongoDB
- Real-time WebRTC signaling
- Multi-party video/audio (up to 6)
- Screen sharing
- Mobile-optimized UI
- PWA support (installable)
- Platform-specific optimizations
- Desktop app (Electron)
- Permission handling

### 🔜 Coming Soon
- User authentication
- Room scheduling
- Recording capability
- File sharing in chat
- Reactions to messages
- Message editing
- User profiles

---

## 🆘 Getting Help

### Check Database Status
```bash
# Redis
redis-cli INFO server

# MongoDB
mongosh --eval "db.stats()"
```

### Reset Everything
```bash
# Stop server
Ctrl+C

# Clear Docker volumes
docker-compose down -v

# Restart
docker-compose up -d
npm start
```

### View Active Rooms
```bash
redis-cli
> KEYS dotv:room:*
> HGETALL dotv:room:your-room-id
```

---

## 📞 Testing with Real Users

1. **Find your local IP**: `ifconfig` or `ipconfig`
2. **Share the URL**: `http://YOUR-IP:3000/room/room-name`
3. **Users can now**: Join, video call, chat instantly!

---

**Status**: Ready for testing! ✅

**Server**: http://192.168.1.13:3000 (use your actual IP)

**Quick Test**: Open the server URL on two different devices and join the same room!
