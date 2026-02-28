require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
});

const seedTestAccounts = async () => {
  try {
    console.log('🌱 Seeding test accounts...');
    
    // Delete existing test accounts
    await User.deleteMany({ email: { $in: ['user@test.com', 'pharmacist@test.com', 'admin@test.com'] } });
    console.log('✓ Cleared existing test accounts');
    
    // Create test accounts with plain passwords (will be hashed by pre-save hook)
    const testAccounts = [
      {
        name: 'Test Patient',
        email: 'user@test.com',
        phone: '9307876845',
        password: 'password123', // Plain password - will be auto-hashed
        age: 30,
        gender: 'Male',
        role: 'user',
        address: '123 Test Street, Mumbai, India',
        preferredLanguage: 'english',
        isActive: true,
        isVerified: true
      },
      {
        name: 'Test Pharmacist',
        email: 'pharmacist@test.com',
          phone: '9876543211',
        password: 'password123', // Plain password - will be auto-hashed
        age: 35,
        gender: 'Female',
        role: 'pharmacist',
        address: '456 Pharmacy Lane, Delhi, India',
        preferredLanguage: 'english',
        isActive: true,
        isVerified: true,
        licenseNumber: 'PHARM12345',
        yearsOfExperience: 10
      },
      {
        name: 'Test Admin',
        email: 'admin@test.com',
          phone: '9876543212',
        password: 'password123', // Plain password - will be auto-hashed
        age: 40,
        gender: 'Male',
        role: 'admin',
        address: '789 Admin Tower, Bangalore, India',
        preferredLanguage: 'english',
        isActive: true,
        isVerified: true
      }
    ];
    
    // Create each user individually to trigger pre-save hooks
    for (const account of testAccounts) {
      try {
        const user = new User(account);
        await user.save();
        console.log(`✓ Created ${account.role}: ${account.email}`);
      } catch (error) {
        console.error(`✗ Error creating ${account.email}:`, error.message);
      }
    }
    
    console.log('\n✅ Test accounts seeded successfully!');
    console.log('\nLogin credentials:');
    console.log('Patient:    user@test.com / password123');
    console.log('Pharmacist: pharmacist@test.com / password123');
    console.log('Admin:      admin@test.com / password123');
    
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding test accounts:', error);
    process.exit(1);
  }
};

seedTestAccounts();
