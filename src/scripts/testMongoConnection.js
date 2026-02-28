const dotenv = require('dotenv');
dotenv.config({ path: require('path').join(__dirname, '../../.env') });

const mongoose = require('mongoose');

const colors = {
  reset: '\x1b[0m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m'
};

const log = (message, color = 'reset') => {
  console.log(`${colors[color]}${message}${colors.reset}`);
};

/**
 * Test MongoDB Atlas Connection
 */
const testConnection = async () => {
  log('\n' + '='.repeat(60), 'blue');
  log('🔗 MongoDB Atlas Connection Test', 'blue');
  log('='.repeat(60), 'blue');

  try {
    const mongoUri = process.env.MONGODB_URI || process.env.USER_URL;
    
    if (!mongoUri) {
      log('\n❌ Error: MONGODB_URI or USER_URL not found in .env', 'red');
      log('Please add your MongoDB connection string to .env file', 'yellow');
      process.exit(1);
    }

    // Mask password in display
    const displayUri = mongoUri.replace(/:(.+)@/, ':****@');
    log(`\n📍 Attempting to connect to:`, 'cyan');
    log(`   ${displayUri}`, 'cyan');

    log(`\n⏳ Connecting...`, 'yellow');
    
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });

    const dbName = mongoose.connection.name;
    const host = mongoose.connection.host;

    log(`\n✅ Successfully connected!`, 'green');
    log(`   Database: ${dbName}`, 'green');
    log(`   Host: ${host}`, 'green');

    // Get database stats
    const admin = mongoose.connection.db.admin();
    const stats = await admin.stats();

    log(`\n📊 Database Stats:`, 'cyan');
    log(`   Collections: ${stats.collections}`, 'cyan');
    log(`   Storage Size: ${(stats.storageSize / 1024 / 1024).toFixed(2)} MB`, 'cyan');

    // List collections
    const collections = await mongoose.connection.db.listCollections().toArray();
    log(`\n📋 Collections:`, 'cyan');
    
    for (const collection of collections) {
      const count = await mongoose.connection.db.collection(collection.name).countDocuments();
      log(`   ✓ ${collection.name}: ${count} documents`, 'cyan');
    }

    log(`\n✅ Connection test successful!`, 'green');
    log(`\nYou can now run: npm run seed`, 'yellow');

  } catch (error) {
    log(`\n❌ Connection failed!`, 'red');
    log(`\nError: ${error.message}`, 'red');

    if (error.message.includes('IP')) {
      log(`\n💡 Solution: Add your IP to MongoDB Atlas whitelist`, 'yellow');
      log(`   1. Go to: https://cloud.mongodb.com`, 'yellow');
      log(`   2. Security → Network Access`, 'yellow');
      log(`   3. Add your current IP address`, 'yellow');
    }

    if (error.message.includes('authentication')) {
      log(`\n💡 Solution: Check your MongoDB credentials in .env`, 'yellow');
      log(`   Verify username and password are correct`, 'yellow');
    }

    if (error.message.includes('ECONNREFUSED')) {
      log(`\n💡 Solution: Verify your connection string format`, 'yellow');
      log(`   Use: mongodb+srv://user:pass@cluster.mongodb.net/dbname`, 'yellow');
    }

    process.exit(1);
  } finally {
    await mongoose.disconnect();
    log(`\n✓ Disconnected from database\n`, 'cyan');
  }
};

// Run test if main module
if (require.main === module) {
  testConnection();
}

module.exports = { testConnection };
