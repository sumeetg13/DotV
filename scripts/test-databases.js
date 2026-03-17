/**
 * Database Connection Test Script
 * Tests Redis and MongoDB connectivity
 */

require('dotenv').config();
const redis = require('redis');
const mongoose = require('mongoose');

async function testDatabases() {
    console.log('╔═══════════════════════════════════════════════════════╗');
    console.log('║          🧪 Database Connection Test                     ║');
    console.log('╚═══════════════════════════════════════════════════════╝\n');

    // Test Redis
    console.log('📦 Testing Redis connection...');
    try {
        const redisClient = redis.createClient({
            url: `redis://${process.env.REDIS_HOST || 'localhost'}:${process.env.REDIS_PORT || 6379}`,
            password: process.env.REDIS_PASSWORD || undefined,
            database: parseInt(process.env.REDIS_DB || '0')
        });

        await redisClient.connect();
        await redisClient.ping();
        console.log('✅ Redis connection successful!');

        // Test a simple SET/GET
        await redisClient.set('test-key', 'Hello from DotV!');
        const value = await redisClient.get('test-key');
        console.log(`✅ Redis SET/GET test successful: "${value}"`);

        await redisClient.quit();
    } catch (error) {
        console.error('❌ Redis connection failed:', error.message);
        console.log('\n💡 Make sure Redis is running:');
        console.log('   docker exec redis redis-cli ping');
    }

    console.log('');

    // Test MongoDB
    console.log('📦 Testing MongoDB connection...');
    try {
        await mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/dotv');
        console.log('✅ MongoDB connection successful!');

        // Test database operations
        const TestSchema = new mongoose.Schema({
            name: String,
            timestamp: { type: Date, default: Date.now }
        });

        const TestModel = mongoose.model('ConnectionTest', TestSchema);

        // Create a test document
        const testDoc = await TestModel.create({ name: 'Database Test' });
        console.log(`✅ MongoDB CREATE test successful: _id ${testDoc._id}`);

        // Read the document
        const found = await TestModel.findById(testDoc._id);
        console.log(`✅ MongoDB FIND test successful: "${found.name}"`);

        // Clean up
        await TestModel.deleteOne({ _id: testDoc._id });
        console.log('✅ MongoDB DELETE test successful');

        await mongoose.connection.close();
    } catch (error) {
        console.error('❌ MongoDB connection failed:', error.message);
        console.log('\n💡 Make sure MongoDB is running:');
        console.log('   docker exec dotv-mongodb mongosh --eval "db.adminCommand(\'ping\')"');
    }

    console.log('\n╔═══════════════════════════════════════════════════════╗');
    console.log('║              ✅ All database tests completed!          ║');
    console.log('╚═══════════════════════════════════════════════════════╝');
    process.exit(0);
}

testDatabases().catch(error => {
    console.error('Test failed:', error);
    process.exit(1);
});
