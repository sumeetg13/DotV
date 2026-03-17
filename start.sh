#!/bin/bash

echo "╔═══════════════════════════════════════════════════════╗"
echo "║          🚀 DotV Communication Platform                ║"
echo "║                   Starting Server...                     ║"
echo "╚═══════════════════════════════════════════════════════╝"
echo ""

# Check Docker containers
echo "📦 Checking database containers..."
if docker ps | grep -q "dotv-mongodb"; then
    echo "✅ MongoDB is running"
else
    echo "❌ MongoDB is not running"
    echo "Starting MongoDB..."
    docker compose up -d mongodb
fi

echo ""

# Show database status
echo "📊 Database Status:"
echo ""

# Redis status
echo "Redis:"
if docker exec redis redis-cli ping > /dev/null 2>&1; then
    echo "  ✅ Connected (port 6379)"
else
    echo "  ❌ Not available"
fi

echo ""

# MongoDB status
echo "MongoDB:"
if docker exec dotv-mongodb mongosh --eval "db.adminCommand('ping')" > /dev/null 2>&1; then
    echo "  ✅ Connected (port 27017)"
else
    echo "  ❌ Not available"
fi

echo ""
echo "╔═══════════════════════════════════════════════════════╗"
echo "║              ✅ Starting DotV Server                    ║"
echo "╚═══════════════════════════════════════════════════════╝"
echo ""
echo "🌐 Server will be available at:"
echo "   → http://localhost:3000"
echo "   → http://192.168.1.13:3000"
echo ""
echo "📱 Test with multiple devices:"
echo "   1. Open: http://192.168.1.13:3000/room/meeting-123"
echo "   2. Open same URL on another device"
echo "   3. Both will connect instantly with video/audio/chat!"
echo ""
echo "🛑 Press Ctrl+C to stop the server"
echo ""

# Start the server
node server-enhanced.js
