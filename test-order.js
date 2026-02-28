const axios = require('axios');

async function test() {
  try {
    const baseAPI = 'http://localhost:5000/api/v1';
    
    // Login
    const loginRes = await axios.post(baseAPI + '/auth/signin', {
      email: 'user@test.com',
      password: 'password123'
    });
    
    const token = loginRes.data.data.accessToken;
    const headers = { 'Authorization': 'Bearer ' + token };
    
    console.log('✅ Logged in');
    
    // Get medicines
    const medsRes = await axios.get(baseAPI + '/medicines', { headers });
    const medicine = medsRes.data.data.medicines[0];
    if (!medicine) {
      console.error('❌ No medicines available!');
      process.exit(1);
    }
    console.log('✅ Got medicine:', medicine._id, medicine.name);
    
    // Create order
    console.log('\n📤 Creating order...');
    const orderRes = await axios.post(baseAPI + '/orders', {
      items: [{ medicineId: medicine._id, quantity: 1 }],
      shippingAddress: {
        street: '123 Main St',
        city: 'Test City',
        state: 'Test State',
        pincode: '12345'
      },
      contactPhone: '9876543210',
      deliveryOption: 'standard',
      paymentMethod: 'cod'
    }, { headers });
    
    console.log('✅ Order created:', orderRes.data.data._id);
  } catch (err) {
    console.error('\n❌ ERROR:');
    console.error('Status:', err.response?.status);
    console.error('Message:', err.message);
    if (err.response?.data) {
      console.error('Response Data:', JSON.stringify(err.response.data, null, 2).substring(0, 800));
    }
    if (err.stack) {
      console.error('Stack:', err.stack.substring(0, 500));
    }
  }
}

test();
