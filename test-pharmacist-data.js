const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api/v1';

// Test login credentials
const PHARMACIST = {
  email: 'pharmacist@test.com',
  password: 'password123'
};

const USER = {
  email: 'user@test.com',
  password: 'password123'
};

let pharmacistToken = '';
let userToken = '';

async function login(credentials, role) {
  try {
    const response = await axios.post(`${BASE_URL}/auth/signin`, credentials);
    console.log(`✅ ${role} login successful`);
    return response.data.data.accessToken;
  } catch (error) {
    console.error(`❌ ${role} login failed:`, error.response?.data || error.message);
    throw error;
  }
}

async function getPharmacistStats(token) {
  try {
    const response = await axios.get(`${BASE_URL}/pharmacist/stats`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('\n📊 PHARMACIST DASHBOARD STATS:');
    console.log(JSON.stringify(response.data.data, null, 2));
    return response.data;
  } catch (error) {
    console.error('❌ Failed to get pharmacist stats:', error.response?.data || error.message);
    throw error;
  }
}

async function getPendingOrders(token) {
  try {
    const response = await axios.get(`${BASE_URL}/pharmacist/orders/pending`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('\n📦 PENDING ORDERS:');
    console.log(`Total: ${response.data.data.orders.length}`);
    response.data.data.orders.forEach((order, idx) => {
      console.log(`\nOrder ${idx + 1}:`);
      console.log(`  ID: ${order._id}`);
      console.log(`  User: ${order.userId?.name || 'N/A'}`);
      console.log(`  Status: ${order.status}`);
      console.log(`  Total: ₹${order.total}`);
      console.log(`  Items: ${order.items?.length || 0}`);
    });
    return response.data;
  } catch (error) {
    console.error('❌ Failed to get pending orders:', error.response?.data || error.message);
    throw error;
  }
}

async function getAllOrders(token) {
  try {
    const response = await axios.get(`${BASE_URL}/orders`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    console.log('\n📋 ALL ORDERS IN DATABASE:');
    console.log(`Total: ${response.data.data?.orders?.length || 0}`);
    return response.data;
  } catch (error) {
    console.error('❌ Failed to get all orders:', error.response?.data || error.message);
    return null;
  }
}

async function testOrderCreation(token) {
  try {
    // First, get available medicines
    const medicines = await axios.get(`${BASE_URL}/medicines?limit=2`);
    const medicine = medicines.data.data?.medicines?.[0];
    
    if (!medicine) {
      console.log('⚠️  No medicines available to create order');
      return null;
    }

    console.log(`\n🛒 Creating test order with medicine: ${medicine.name}`);

    // Create order
    const orderData = {
      items: [{
        medicineId: medicine._id,
        quantity: 1,
        price: medicine.price
      }],
      deliveryAddress: {
        street: '123 Test Street',
        city: 'Test City',
        state: 'Test State',
        zipCode: '123456',
        country: 'India'
      },
      deliveryOption: 'standard'
    };

    const response = await axios.post(`${BASE_URL}/orders`, orderData, {
      headers: { Authorization: `Bearer ${token}` }
    });

    console.log('✅ Order created successfully!');
    console.log(`  Order ID: ${response.data.data.order._id}`);
    console.log(`  Status: ${response.data.data.order.status}`);
    console.log(`  Total: ₹${response.data.data.order.total}`);

    return response.data.data.order;
  } catch (error) {
    console.error('❌ Failed to create order:', error.response?.data || error.message);
    return null;
  }
}

async function runTests() {
  console.log('🚀 Starting Pharmacist Data Tests...\n');
  console.log('='.repeat(60));

  try {
    // Step 1: Login as pharmacist
    console.log('\n1️⃣  LOGGING IN AS PHARMACIST...');
    pharmacistToken = await login(PHARMACIST, 'Pharmacist');

    // Step 2: Login as user
    console.log('\n2️⃣  LOGGING IN AS USER...');
    userToken = await login(USER, 'User');

    // Step 3: Get pharmacist stats
    console.log('\n3️⃣  FETCHING PHARMACIST DASHBOARD STATS...');
    await getPharmacistStats(pharmacistToken);

    // Step 4: Get pending orders
    console.log('\n4️⃣  FETCHING PENDING ORDERS...');
    await getPendingOrders(pharmacistToken);

    // Step 5: Get all orders
    console.log('\n5️⃣  FETCHING ALL ORDERS...');
    await getAllOrders(userToken);

    // Step 6: Create a test order
    console.log('\n6️⃣  CREATING TEST ORDER AS USER...');
    const newOrder = await testOrderCreation(userToken);

    if (newOrder) {
      // Step 7: Check if new order appears in pending orders
      console.log('\n7️⃣  VERIFYING NEW ORDER APPEARS IN PHARMACIST VIEW...');
      await new Promise(resolve => setTimeout(resolve, 1000)); // Wait 1 second
      await getPendingOrders(pharmacistToken);
    }

    console.log('\n' + '='.repeat(60));
    console.log('✅ ALL TESTS COMPLETED!');

  } catch (error) {
    console.error('\n❌ TEST FAILED:', error.message);
    process.exit(1);
  }
}

runTests();
