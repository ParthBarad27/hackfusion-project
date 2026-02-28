const axios = require('axios');

const baseAPI = 'http://localhost:5000/api/v1';

async function runTests() {
  try {
    console.log('🧪 Testing API Endpoints\n');

    // Test 1: Login
    console.log('1️⃣ Testing Login Endpoint...');
    const loginResponse = await axios.post(`${baseAPI}/auth/signin`, {
      email: 'user@test.com',
      password: 'password123'
    });

    console.log('✅ Login successful');
    const token = loginResponse.data.data.accessToken;
    console.log('Token received:', token.substring(0, 20) + '...\n');

    const headers = { 'Authorization': `Bearer ${token}` };

    // Test 2: Pharmacist Stats (login as pharmacist)
    console.log('\n2️⃣ Testing Pharmacist Stats Endpoint...');
    const pharmacistLoginResponse = await axios.post(`${baseAPI}/auth/signin`, {
      email: 'pharmacist@test.com',
      password: 'password123'
    });
    const pharmacistToken = pharmacistLoginResponse.data.data.accessToken;
    const pharmacistHeaders = { 'Authorization': `Bearer ${pharmacistToken}` };
    
    try {
      const pharmaStats = await axios.get(`${baseAPI}/pharmacist/stats`, { headers: pharmacistHeaders });
      console.log('✅ Pharmacist Stats:', pharmaStats.data.data);
    } catch (err) {
      console.log('⚠️ Pharmacist Stats Error:', err.response?.status, err.response?.data?.error?.message || err.response?.data);
    }

    // Test 3: Pharmacist Activity
    console.log('\n3️⃣ Testing Pharmacist Activity Endpoint...');
    try {
      const pharmaActivity = await axios.get(`${baseAPI}/pharmacist/activity`, { headers: pharmacistHeaders });
      console.log('✅ Pharmacist Activity:', pharmaActivity.data.data.length, 'items');
    } catch (err) {
      console.log('⚠️ Pharmacist Activity Error:', err.response?.status, err.response?.data?.error?.message || err.response?.data);
    }

    // Test 4: Admin Analytics (login as admin)
    console.log('\n4️⃣ Testing Admin Analytics Endpoint...');
    const adminLoginResponse = await axios.post(`${baseAPI}/auth/signin`, {
      email: 'admin@test.com',
      password: 'password123'
    });
    const adminToken = adminLoginResponse.data.data.accessToken;
    const adminHeaders = { 'Authorization': `Bearer ${adminToken}` };

    try {
      const adminAnalytics = await axios.get(`${baseAPI}/admin/analytics`, { headers: adminHeaders });
      console.log('✅ Admin Analytics:', adminAnalytics.data.data);
    } catch (err) {
      console.log('⚠️ Admin Analytics Error:', err.response?.status, err.response?.data?.error?.message);
    }

    console.log('\n✅ All API tests completed!');
  } catch (err) {
    console.error('❌ Test Error:');
    if (err.response) {
      console.error('Status:', err.response.status);
      console.error('Data:', err.response.data);
    } else {
      console.error('Message:', err.message);
    }
  }
}

runTests();
