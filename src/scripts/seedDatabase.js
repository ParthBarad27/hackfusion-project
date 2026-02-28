const dotenv = require('dotenv');
dotenv.config({ path: require('path').join(__dirname, '../../.env') });

const xlsx = require('xlsx');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const bcryptjs = require('bcryptjs');

// Models
const User = require('../models/User');
const Medicine = require('../models/Medicine');
const Order = require('../models/Order');
const Payment = require('../models/Payment');
const Prescription = require('../models/Prescription');

// Color codes for console output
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
 * Parse Excel files and convert to JSON
 */
const parseExcelFiles = () => {
  log('\n📊 Parsing Excel files...', 'cyan');
  
  const excelDirs = [
    'c:/Users/parth/Downloads/',
    'c:/Dr.Engineer/'
  ];
  
  const files = {
    consumerOrders: null,
    productsExport: null
  };

  for (const dir of excelDirs) {
    try {
      // Look for Consumer Order History
      if (!files.consumerOrders) {
        const consumerPath = path.join(dir, 'Consumer Order History 1.xlsx');
        if (fs.existsSync(consumerPath)) {
          log(`✓ Found: ${consumerPath}`, 'green');
          files.consumerOrders = xlsx.readFile(consumerPath);
        }
      }

      // Look for Products Export
      if (!files.productsExport) {
        const productsPath = path.join(dir, 'products-export (1).xlsx');
        if (fs.existsSync(productsPath)) {
          log(`✓ Found: ${productsPath}`, 'green');
          files.productsExport = xlsx.readFile(productsPath);
        }
      }
    } catch (error) {
      log(`⚠ Error reading from ${dir}: ${error.message}`, 'yellow');
    }
  }

  return files;
};

/**
 * Hash password
 */
const hashPassword = async (password) => {
  return await bcryptjs.hash(password, 10);
};

/**
 * Load JSON seed data
 */
const loadJsonSeedData = () => {
  log('\n📂 Loading JSON seed data...', 'cyan');
  
  const seedDataPath = 'c:/Dr.Engineer/';
  const seedData = {
    users: [],
    medicines: [],
    orders: []
  };

  try {
    // Load users
    const usersPath = path.join(seedDataPath, 'users_seed_data.json');
    if (fs.existsSync(usersPath)) {
      seedData.users = JSON.parse(fs.readFileSync(usersPath, 'utf8'));
      log(`✓ Loaded ${seedData.users.length} users`, 'green');
    }

    // Load medicines
    const medicinesPath = path.join(seedDataPath, 'medicines_seed_data.json');
    if (fs.existsSync(medicinesPath)) {
      seedData.medicines = JSON.parse(fs.readFileSync(medicinesPath, 'utf8'));
      log(`✓ Loaded ${seedData.medicines.length} medicines`, 'green');
    }

    // Load orders
    const ordersPath = path.join(seedDataPath, 'orders_seed_data.json');
    if (fs.existsSync(ordersPath)) {
      seedData.orders = JSON.parse(fs.readFileSync(ordersPath, 'utf8'));
      log(`✓ Loaded ${seedData.orders.length} orders`, 'green');
    }
  } catch (error) {
    log(`❌ Error loading JSON seed data: ${error.message}`, 'red');
  }

  return seedData;
};

/**
 * Seed users to MongoDB and return mapping of string IDs to ObjectIds
 */
const seedUsers = async (users) => {
  log('\n👥 Seeding users...', 'cyan');
  
  try {
    // Clear existing users
    await User.deleteMany({});
    log('✓ Cleared existing users', 'green');

    let successCount = 0;
    let errorCount = 0;
    const userIdMap = {}; // Map string IDs to ObjectIds
    let phoneIndex = 0; // Counter for generating unique phones

    for (const user of users) {
      try {
        // Store original ID for mapping
        const originalId = user._id;
        delete user._id; // Remove the string ID so MongoDB generates an ObjectId

        // Skip if user already has hashed password
        if (!user.password.startsWith('$2a$') && !user.password.startsWith('$2b$')) {
          user.password = await hashPassword(user.password || 'DefaultPassword123!');
        }

        // Map language codes to full language names
        if (user.preferredLanguage === 'en') {
          user.preferredLanguage = 'english';
        } else if (user.preferredLanguage === 'hi') {
          user.preferredLanguage = 'hindi';
        } else if (!['english', 'hindi', 'gujarati', 'marathi', 'tamil', 'telugu', 'kannada', 'bengali'].includes(user.preferredLanguage)) {
          user.preferredLanguage = 'english';
        }

        // Ensure required fields with valid values
        user.isActive = user.isActive !== false;
        user.isVerified = user.isVerified !== false;
        user.role = user.role || 'user';
        
        // Ensure phone is a valid 10-digit number
        if (!user.phone || !/^[0-9]{10}$/.test(user.phone.toString())) {
          // Generate unique phone number for this user
          user.phone = `999${String(1000000 + phoneIndex).slice(-7)}`;
          phoneIndex++;
        }
        
        // Ensure address exists
        if (!user.address) {
          user.address = {
            street: 'Not provided',
            city: 'Not provided',
            state: 'Not provided',
            pincode: '000000',
            country: 'India'
          };
        }

        const newUser = new User(user);
        await newUser.save();
        
        // Map the original string ID to the new MongoDB ObjectId
        userIdMap[originalId] = newUser._id;
        successCount++;
      } catch (error) {
        log(`⚠ Error seeding user ${user._id} (${user.name || 'unknown'}): ${error.message}`, 'yellow');
        errorCount++;
      }
    }

    log(`✓ Successfully seeded ${successCount} users (${errorCount} errors)`, 'green');
    return { success: successCount, error: errorCount, idMap: userIdMap };
  } catch (error) {
    log(`❌ Error seeding users: ${error.message}`, 'red');
    throw error;
  }
};

/**
 * Seed medicines to MongoDB and return mapping of string IDs to ObjectIds
 */
const seedMedicines = async (medicines) => {
  log('\n💊 Seeding medicines...', 'cyan');
  
  try {
    // Clear existing medicines
    await Medicine.deleteMany({});
    log('✓ Cleared existing medicines', 'green');

    let successCount = 0;
    let errorCount = 0;
    const medicineIdMap = {}; // Map string IDs to ObjectIds

    for (const medicine of medicines) {
      try {
        // Store original ID for mapping
        const originalId = medicine._id;
        delete medicine._id; // Remove the string ID so MongoDB generates an ObjectId

        // Map medicine form values to valid enums
        const validForms = ['tablet', 'syrup', 'injection', 'capsule', 'ointment', 'drops', 'inhaler', 'cream', 'gel', 'powder', 'suspension', 'other'];
        if (!medicine.form || !validForms.includes(medicine.form.toLowerCase())) {
          medicine.form = 'tablet'; // Default form
        } else {
          medicine.form = medicine.form.toLowerCase();
        }

        // Map riskLevel values
        const validRiskLevels = ['low', 'medium', 'high'];
        if (!medicine.riskLevel || !validRiskLevels.includes(medicine.riskLevel.toLowerCase())) {
          medicine.riskLevel = 'low';
        } else {
          medicine.riskLevel = medicine.riskLevel.toLowerCase();
        }

        // Ensure required fields
        medicine.isActive = medicine.isActive !== false;
        medicine.stockQuantity = Math.max(0, medicine.stockQuantity || 100);
        medicine.price = Math.max(0, medicine.price || 0);
        medicine.category = medicine.category || 'Other';
        medicine.manufacturer = medicine.manufacturer || 'Unknown';
        medicine.prescriptionRequired = medicine.prescriptionRequired === true;

        const newMedicine = new Medicine(medicine);
        await newMedicine.save();
        
        // Map the original string ID to the new MongoDB ObjectId
        medicineIdMap[originalId] = newMedicine._id;
        successCount++;
      } catch (error) {
        log(`⚠ Error seeding medicine ${medicine._id} (${medicine.name || 'unknown'}): ${error.message}`, 'yellow');
        errorCount++;
      }
    }

    log(`✓ Successfully seeded ${successCount} medicines (${errorCount} errors)`, 'green');
    return { success: successCount, error: errorCount, idMap: medicineIdMap };
  } catch (error) {
    log(`❌ Error seeding medicines: ${error.message}`, 'red');
    throw error;
  }
};

/**
 * Seed orders to MongoDB using ID mappings
 */
const seedOrders = async (orders, userIdMap, medicineIdMap) => {
  log('\n📦 Seeding orders...', 'cyan');
  
  try {
    // Clear existing orders
    await Order.deleteMany({});
    log('✓ Cleared existing orders', 'green');

    // Clear existing payments
    await Payment.deleteMany({});
    log('✓ Cleared existing payments', 'green');

    let successCount = 0;
    let errorCount = 0;

    for (const order of orders) {
      try {
        // Store original ID for later reference
        const originalOrderId = order._id;
        delete order._id; // Remove the string ID so MongoDB generates an ObjectId

        // Map user ID from string to ObjectId
        if (order.userId && userIdMap[order.userId]) {
          order.userId = userIdMap[order.userId];
        } else if (order.userId) {
          log(`⚠ Warning: User ${order.userId} not found in map, order may fail`, 'yellow');
        }

        // Map medicine IDs in items array
        if (order.items && Array.isArray(order.items)) {
          for (let i = 0; i < order.items.length; i++) {
            if (order.items[i].medicineId && medicineIdMap[order.items[i].medicineId]) {
              order.items[i].medicineId = medicineIdMap[order.items[i].medicineId];
            }
          }
        }

        // Remove prescription ID since we don't have prescription seed data
        if (order.prescriptionId) {
          delete order.prescriptionId;
        }

        // Ensure required fields
        order.status = order.status || 'pending';
        order.deliveryOption = order.deliveryOption || 'standard';
        order.subtotal = order.subtotal || 0;
        order.gst = order.gst || 0;
        order.deliveryCharge = order.deliveryCharge || 0;
        order.total = order.total || 0;

        const newOrder = new Order(order);
        await newOrder.save();

        // Create corresponding payment record
        const payment = new Payment({
          orderId: newOrder._id,
          userId: newOrder.userId,
          amount: newOrder.total,
          currency: 'INR',
          status: newOrder.status === 'delivered' ? 'succeeded' : 'pending',
          razorpayOrderId: `order_${originalOrderId}`,
          paymentMethod: 'razorpay',
          capturedAt: newOrder.deliveredAt || new Date()
        });
        await payment.save();

        successCount++;
      } catch (error) {
        log(`⚠ Error seeding order ${order._id || 'unknown'}: ${error.message}`, 'yellow');
        errorCount++;
      }
    }

    log(`✓ Successfully seeded ${successCount} orders (${errorCount} errors)`, 'green');
    return { success: successCount, error: errorCount };
  } catch (error) {
    log(`❌ Error seeding orders: ${error.message}`, 'red');
    throw error;
  }
};

/**
 * Main seed function
 */
const seedDatabase = async () => {
  try {
    log('\n' + '='.repeat(50), 'blue');
    log('🌱 MongoDB Seed Script - Pharmacy Management System', 'blue');
    log('='.repeat(50), 'blue');

    // Connect to MongoDB
    const mongoUri = process.env.MONGODB_URI || process.env.USER_URL;
    if (!mongoUri) {
      throw new Error('MONGODB_URI or USER_URL not found in .env');
    }

    log('\n🔗 Connecting to MongoDB...', 'cyan');
    await mongoose.connect(mongoUri, {
      useNewUrlParser: true,
      useUnifiedTopology: true
    });
    log('✓ Connected to MongoDB Atlas', 'green');

    // Get database name
    const dbName = mongoose.connection.name;
    log(`✓ Using database: ${dbName}`, 'green');

    // Load all data
    const jsonSeedData = loadJsonSeedData();
    const excelFiles = parseExcelFiles();

    // Seed data
    const results = {
      users: await seedUsers(jsonSeedData.users),
      medicines: await seedMedicines(jsonSeedData.medicines)
    };

    // Seed orders with ID mappings
    results.orders = await seedOrders(jsonSeedData.orders, results.users.idMap, results.medicines.idMap);

    // Summary
    log('\n' + '='.repeat(50), 'blue');
    log('📊 Seeding Summary', 'blue');
    log('='.repeat(50), 'blue');
    log(`Users:     ${results.users.success} success, ${results.users.error} errors`, results.users.error > 0 ? 'yellow' : 'green');
    log(`Medicines: ${results.medicines.success} success, ${results.medicines.error} errors`, results.medicines.error > 0 ? 'yellow' : 'green');
    log(`Orders:    ${results.orders.success} success, ${results.orders.error} errors`, results.orders.error > 0 ? 'yellow' : 'green');
    log('='.repeat(50), 'blue');

    const totalSuccess = results.users.success + results.medicines.success + results.orders.success;
    log(`\n✅ Successfully seeded ${totalSuccess} records!`, 'green');

    // Disconnect
    await mongoose.disconnect();
    log('✓ Disconnected from MongoDB', 'green');

    process.exit(0);
  } catch (error) {
    log(`\n❌ Fatal Error: ${error.message}`, 'red');
    console.error(error);
    process.exit(1);
  }
};

// Run seeding if this is the main script
if (require.main === module) {
  seedDatabase();
}

module.exports = { seedDatabase, seedUsers, seedMedicines, seedOrders };
