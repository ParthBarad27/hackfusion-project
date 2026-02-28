/**
 * MongoDB Collections & Indexes Setup Script
 * 
 * This script creates necessary MongoDB collections and indexes for the n8n agent integration.
 * Run this script once during initial setup or when adding new collections.
 * 
 * Usage: node src/scripts/mongodb-setup.js
 */

const mongoose = require('mongoose');
const dotenv = require('dotenv');

// Load environment variables
dotenv.config();

const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/pharmacy_management';

/**
 * Execute setup
 */
async function setupCollections() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ Connected to MongoDB');

    const db = mongoose.connection.db;

    // ==========================================
    // COLLECTION 1: CHAT SESSIONS
    // ==========================================
    console.log('\n📝 Setting up chatsessions collection...');
    
    try {
      // Create collection if it doesn't exist
      await db.createCollection('chatsessions', {
        validator: {
          $jsonSchema: {
            bsonType: 'object',
            required: ['sessionId', 'userId', 'createdAt'],
            properties: {
              sessionId: { bsonType: 'string', description: 'Unique session ID' },
              userId: { bsonType: 'objectId', description: 'User ID reference' },
              phone: { bsonType: 'string', description: 'Phone number' },
              isVoice: { bsonType: 'bool', description: 'Is voice session' },
              language: { bsonType: 'string', description: 'Language preference' },
              messageHistory: {
                bsonType: 'array',
                items: {
                  bsonType: 'object',
                  properties: {
                    role: { bsonType: 'string' },
                    content: { bsonType: 'string' },
                    timestamp: { bsonType: 'date' },
                    messageType: { bsonType: 'string' },
                    audioUrl: { bsonType: 'string' }
                  }
                }
              },
              lastMessage: { bsonType: 'object' },
              context: { bsonType: 'object' },
              createdAt: { bsonType: 'date' },
              updatedAt: { bsonType: 'date' },
              expiresAt: { bsonType: 'date' }
            }
          }
        }
      }).catch(() => {
        // Collection might already exist, that's fine
      });

      // Create indexes for chatsessions
      await db.collection('chatsessions').createIndex({ sessionId: 1 }, { unique: true }).catch(err => {
        if (!err.message.includes('already exists')) throw err;
      });

      await db.collection('chatsessions').createIndex({ userId: 1 });
      await db.collection('chatsessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
      await db.collection('chatsessions').createIndex({ createdAt: 1 });
      await db.collection('chatsessions').createIndex({ 'context.intent': 1 });

      console.log('✅ chatsessions collection created with indexes');
    } catch (error) {
      if (error.message && error.message.includes('already exists')) {
        console.log('⚠️  chatsessions collection already exists, updating indexes...');
        // Create indexes anyway
        try {
          await db.collection('chatsessions').createIndex({ sessionId: 1 }, { unique: true }).catch(() => {});
          await db.collection('chatsessions').createIndex({ userId: 1 });
          await db.collection('chatsessions').createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 });
          await db.collection('chatsessions').createIndex({ createdAt: 1 });
          await db.collection('chatsessions').createIndex({ 'context.intent': 1 });
          console.log('✅ Indexes created/updated for chatsessions');
        } catch (indexError) {
          console.log('⚠️  Index creation skipped:', indexError.message);
        }
      } else {
        throw error;
      }
    }

    // ==========================================
    // COLLECTION 2: VERIFY ORDERS COLLECTION
    // ==========================================
    console.log('\n📋 Verifying orders collection...');
    
    try {
      const ordersIndexes = await db.collection('orders').getIndexes();
      console.log('✅ orders collection exists');

      // Add missing indexes
      try {
        await db.collection('orders').createIndex({ userId: 1, createdAt: -1 });
        await db.collection('orders').createIndex({ orderId: 1 }, { unique: true });
        await db.collection('orders').createIndex({ razorpayOrderId: 1 }).catch(() => {});
        await db.collection('orders').createIndex({ sessionId: 1 }).catch(() => {});
        await db.collection('orders').createIndex({ status: 1 });
        await db.collection('orders').createIndex({ createdAt: -1 });
        console.log('✅ orders indexes verified/created');
      } catch (indexError) {
        console.log('⚠️  Some indexes already exist:', indexError.message);
      }
    } catch (error) {
      console.log('⚠️  orders collection might not exist - will be created by Mongoose models');
    }

    // ==========================================
    // COLLECTION 3: VERIFY MEDICINES COLLECTION
    // ==========================================
    console.log('\n💊 Verifying medicines collection...');
    
    try {
      const medicinesCountBefore = await db.collection('medicines').countDocuments();
      console.log(`✅ medicines collection exists with ${medicinesCountBefore} documents`);

      // Add indexes for search optimization
      try {
        await db.collection('medicines').createIndex({ name: 'text', genericName: 'text', description: 'text' });
        await db.collection('medicines').createIndex({ isActive: 1 });
        await db.collection('medicines').createIndex({ category: 1 });
        await db.collection('medicines').createIndex({ prescriptionRequired: 1 });
        await db.collection('medicines').createIndex({ stockQuantity: 1 });
        console.log('✅ medicines indexes verified/created');
      } catch (indexError) {
        console.log('⚠️  Some indexes already exist:', indexError.message);
      }
    } catch (error) {
      console.log('⚠️  medicines collection might not exist - will be created by Mongoose models');
    }

    // ==========================================
    // SUMMARY
    // ==========================================
    console.log('\n' + '='.repeat(50));
    console.log('✅ MongoDB Setup Complete!');
    console.log('='.repeat(50));
    console.log('\nCollections created/verified:');
    console.log('  • chatsessions - Chat session logs with TTL');
    console.log('  • orders - Order data with session tracking');
    console.log('  • medicines - Medicine catalog');
    console.log('\nIndexes created for:');
    console.log('  • Fast session lookups');
    console.log('  • User order history');
    console.log('  • Medicine search and filters');
    console.log('  • Order status tracking');
    console.log('\nYou can now run the agent workflow!');

    await mongoose.disconnect();
    console.log('\n🔌 Disconnected from MongoDB');
    process.exit(0);
  } catch (error) {
    console.error('❌ Setup Error:', error.message);
    console.error(error);
    process.exit(1);
  }
}

// Run setup
setupCollections();
