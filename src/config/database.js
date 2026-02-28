const mongoose = require('mongoose');

const connectDB = async (retries = 5, delay = 5000) => {
  let attempts = 0;
  
  while (attempts < retries) {
    try {
      const conn = await mongoose.connect(process.env.MONGODB_URI);

      console.log(`✅ MongoDB Connected Successfully!`);
      console.log(`📊 Database Host: ${conn.connection.host}`);
      console.log(`🗄️  Database Name: ${conn.connection.name}`);
      console.log(`🔗 Connection State: ${conn.connection.readyState}`);
      return conn;
    } catch (error) {
      attempts++;
      console.error(`❌ MongoDB Connection Error (Attempt ${attempts}/${retries}): ${error.message}`);
      
      if (attempts < retries) {
        console.log(`⏳ Retrying in ${delay / 1000} seconds...`);
        await new Promise(resolve => setTimeout(resolve, delay));
      } else {
        console.error(`💥 Failed to connect to MongoDB after ${retries} attempts`);
        console.error(`💡 Please check your MONGODB_URI in .env file`);
        process.exit(1);
      }
    }
  }
};

// Handle MongoDB connection events
mongoose.connection.on('disconnected', () => {
  console.log('⚠️  MongoDB disconnected');
});

mongoose.connection.on('error', (err) => {
  console.error(`❌ MongoDB connection error: ${err}`);
});

mongoose.connection.on('reconnected', () => {
  console.log('✅ MongoDB reconnected');
});

mongoose.connection.on('connecting', () => {
  console.log('🔄 Connecting to MongoDB...');
});

module.exports = connectDB;
