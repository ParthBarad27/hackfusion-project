const axios = require('axios');

const baseAPI = 'http://localhost:5000/api/v1';

async function runTests() {
  try {
    console.log('🧪 Testing with Admin Account\n');

    // Get admin token first
    console.log('1️⃣ Getting admin token...');
    const adminLogin = await axios.post(`${baseAPI}/auth/signin`, {
      email: 'admin@test.com',
      password: 'password123'
    });

    if (!adminLogin.data.data.accessToken) {
      throw new Error('No access token returned');
    }

    console.log('✅ Admin login successful');
    const adminToken = adminLogin.data.data.accessToken;
    const adminHeaders = { 'Authorization': `Bearer ${adminToken}` };

    // Test admin/users endpoint
    console.log('\n2️⃣ Testing Admin Users Endpoint...');
    try {
      const users = await axios.get(`${baseAPI}/admin/users`, { 
        headers: adminHeaders,
        params: { limit: 5 }
      });
      console.log('✅ Admin Users:', users.data.data ? users.data.data.length + ' users' : users.data);
    } catch (err) {
      console.log('❌ Error:', err.response?.status, err.response?.data?.error?.message || err.message);
    }

    // Test admin/analytics endpoint
    console.log('\n3️⃣ Testing Admin Analytics Endpoint...');
    try {
      const analytics = await axios.get(`${baseAPI}/admin/analytics`, { headers: adminHeaders });
      console.log('✅ Admin Analytics:', JSON.stringify(analytics.data.data, null, 2).substring(0, 300) + '...');
    } catch (err) {
      console.log('❌ Error:', err.response?.status, err.response?.data?.error?.message || err.message);
    }

    // Get pharmacist token
    console.log('\n4️⃣ Getting pharmacist token...');
    const pharmaLogin = await axios.post(`${baseAPI}/auth/signin`, {
      email: 'pharmacist@test.com',
      password: 'password123'
    });

    console.log('✅ Pharmacist login successful');
    const pharmaToken = pharmaLogin.data.data.accessToken;
    const pharmaHeaders = { 'Authorization': `Bearer ${pharmaToken}` };

    // Test pharmacist stats
    console.log('\n5️⃣ Testing Pharmacist Stats Endpoint...');
    try {
      const stats = await axios.get(`${baseAPI}/pharmacist/stats`, { headers: pharmaHeaders });
      console.log('✅ Pharmacist Stats:', stats.data.data);
    } catch (err) {
      console.log('❌ Error:', err.response?.status, err.response?.data?.error?.message || err.message);
    }

    // Test pharmacist activity
    console.log('\n6️⃣ Testing Pharmacist Activity Endpoint...');
    try {
      const activity = await axios.get(`${baseAPI}/pharmacist/activity`, { headers: pharmaHeaders });
      console.log('✅ Pharmacist Activity:', activity.data.data.length, 'items');
    } catch (err) {
      console.log('❌ Error:', err.response?.status, err.response?.data?.error?.message || err.message);
    }

    console.log('\n✅ All tests completed!');
  } catch (err) {
    console.error('❌ Fatal Error:');
    if (err.response) {
      console.error('Status:', err.response.status);
      console.error('Data:', err.response.data);
    } else {
      console.error('Message:', err.message);
    }
  }
}

runTests();
