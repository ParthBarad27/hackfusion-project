const http = require('http');
const User = require('./src/models/User');
const Medicine = require('./src/models/Medicine');
const jwt = require('jsonwebtoken');

// Test order creation with string medicine IDs
async function testOrderCreation() {
  try {
    console.log('🧪 Testing order creation with string medicine IDs...\n');

    // Get a test user
    const user = await User.findOne({ role: 'user' }).lean();
    if (!user) {
      console.error('❌ No test user found. Please create a user first.');
      return;
    }

    console.log(`✅ Found test user: ${user.email}`);

    // Get a medicine with string ID
    const medicine = await Medicine.findOne({ isActive: true }).lean();
    if (!medicine) {
      console.error('❌ No medicines found in database');
      return;
    }

    console.log(`✅ Found medicine: ${medicine.name} (ID: ${medicine._id})`);

    // Create a JWT token for the user
    const token = jwt.sign(
      { id: user._id, email: user.email, role: user.role },
      process.env.JWT_SECRET || 'test_secret_key_12345678901234567890123456',
      { expiresIn: '7d' }
    );

    console.log(`✅ Generated JWT token`);

    // Prepare order data
    const orderData = {
      items: [
        {
          medicineId: medicine._id,
          quantity: 1,
          price: medicine.price
        }
      ],
      shippingAddress: {
        street: '123 Test St',
        city: 'Test City',
        state: 'Test State',
        pincode: '12345'
      },
      contactPhone: '1234567890',
      deliveryOption: 'standard',
      paymentMethod: 'cod'
    };

    console.log('\n📦 Order data to send:');
    console.log(JSON.stringify(orderData, null, 2));

    // Make the API request
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: '/api/v1/orders',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      }
    };

    const request = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        console.log(`\n📊 Response Status: ${res.statusCode}`);
        try {
          const response = JSON.parse(data);
          console.log('📋 Response Body:');
          console.log(JSON.stringify(response, null, 2));

          if (res.statusCode === 201) {
            console.log('\n✅ Order creation successful!');
          } else if (res.statusCode >= 400) {
            console.log('\n❌ Order creation failed!');
          }
        } catch (err) {
          console.log(`\nResponse (raw):\n${data}`);
        }
      });
    });

    request.on('error', (err) => {
      console.error('❌ Request error:', err.message);
    });

    request.write(JSON.stringify(orderData));
    request.end();

  } catch (error) {
    console.error('❌ Error during test:', error);
  }
}

// Import mongoose and run test
require('./src/config/database');
setTimeout(() => {
  testOrderCreation().then(() => {
    console.log('\n✅ Test completed. Exiting...');
    process.exit(0);
  }).catch((err) => {
    console.error('Error:', err);
    process.exit(1);
  });
}, 2000);
