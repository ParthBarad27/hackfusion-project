/**
 * Quick API Test Suite
 * Run with: node quick-api-test.js
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:5000/api/v1';
let testResultsCounter = { passed: 0, failed: 0 };

// Helper function to print results
function testResult(testName, passed, details = '') {
  if (passed) {
    console.log(`\n✅ ${testName}`);
    testResultsCounter.passed++;
  } else {
    console.log(`\n❌ ${testName}`);
    if (details) console.log(`   Details: ${details}`);
    testResultsCounter.failed++;
  }
}

// Test Suite
async function runTests() {
  console.log('🧪 Pharmacy Management System - API Test Suite\n');
  console.log('===============================================\n');

  try {
    // ===== TEST 1: USER AUTHENTICATION =====
    console.log('📋 TEST 1: Authentication\n');

    // Login user
    const userLoginRes = await axios.post(`${BASE_URL}/auth/signin`, {
      email: 'user@test.com',
      password: 'password123'
    });
    const userToken = userLoginRes.data.data.accessToken;
    testResult('User Login', !!userToken, userToken ? 'Token received' : 'No token');

    // Login pharmacist
    const pharmaLoginRes = await axios.post(`${BASE_URL}/auth/signin`, {
      email: 'pharmacist@test.com',
      password: 'password123'
    });
    const pharmaToken = pharmaLoginRes.data.data.accessToken;
    testResult('Pharmacist Login', !!pharmaToken, pharmaToken ? 'Token received' : 'No token');

    // Login admin
    const adminLoginRes = await axios.post(`${BASE_URL}/auth/signin`, {
      email: 'admin@test.com',
      password: 'password123'
    });
    const adminToken = adminLoginRes.data.data.accessToken;
    testResult('Admin Login', !!adminToken, adminToken ? 'Token received' : 'No token');

    // ===== TEST 2: USER ENDPOINTS =====
    console.log('\n📋 TEST 2: User Endpoints\n');

    try {
      const profileRes = await axios.get(`${BASE_URL}/users/me`, {
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      testResult('Get User Profile', 
        profileRes.data.data && profileRes.data.data.name,
        `User: ${profileRes.data.data?.name}`
      );
    } catch (err) {
      testResult('Get User Profile', false, err.response?.data?.error?.message);
    }

    // ===== TEST 3: PHARMACIST ENDPOINTS =====
    console.log('\n📋 TEST 3: Pharmacist Endpoints\n');

    try {
      const statsRes = await axios.get(`${BASE_URL}/pharmacist/stats`, {
        headers: { 'Authorization': `Bearer ${pharmaToken}` }
      });
      testResult('Get Pharmacist Stats',
        statsRes.data.data && statsRes.data.data.pendingOrders !== undefined,
        `Pending Orders: ${statsRes.data.data?.pendingOrders}`
      );
    } catch (err) {
      testResult('Get Pharmacist Stats', false, err.response?.data?.error?.message);
    }

    try {
      const activityRes = await axios.get(`${BASE_URL}/pharmacist/activity`, {
        headers: { 'Authorization': `Bearer ${pharmaToken}` }
      });
      testResult('Get Pharmacist Activity',
        Array.isArray(activityRes.data.data),
        `Activities: ${activityRes.data.data?.length || 0} items`
      );
    } catch (err) {
      testResult('Get Pharmacist Activity', false, err.response?.data?.error?.message);
    }

    try {
      const ordersRes = await axios.get(`${BASE_URL}/pharmacist/orders/pending`, {
        headers: { 'Authorization': `Bearer ${pharmaToken}` }
      });
      testResult('Get Pending Orders',
        ordersRes.data.data && Array.isArray(ordersRes.data.data.orders),
        `Orders: ${ordersRes.data.data?.orders?.length || 0} items`
      );
    } catch (err) {
      testResult('Get Pending Orders', false, err.response?.data?.error?.message);
    }

    try {
      const inventoryRes = await axios.get(`${BASE_URL}/pharmacist/inventory`, {
        headers: { 'Authorization': `Bearer ${pharmaToken}` }
      });
      testResult('Get Inventory',
        inventoryRes.data.data && Array.isArray(inventoryRes.data.data),
        `Medicines: ${inventoryRes.data.data?.length || 0} items`
      );
    } catch (err) {
      testResult('Get Inventory', false, err.response?.data?.error?.message);
    }

    // ===== TEST 4: ADMIN ENDPOINTS =====
    console.log('\n📋 TEST 4: Admin Endpoints\n');

    try {
      const analyticsRes = await axios.get(`${BASE_URL}/admin/analytics`, {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      const hasData = analyticsRes.data.data && (
        analyticsRes.data.data.totalUsers !== undefined ||
        analyticsRes.data.data.users !== undefined ||
        analyticsRes.data.data.orders !== undefined
      );
      testResult('Get Admin Analytics',
        hasData,
        `Analytics: ${JSON.stringify(analyticsRes.data.data).substring(0, 100)}`
      );
    } catch (err) {
      testResult('Get Admin Analytics', false, `Status: ${err.response?.status}, ${err.response?.data?.error?.message}`);
    }

    try {
      const usersRes = await axios.get(`${BASE_URL}/admin/users`, {
        headers: { 'Authorization': `Bearer ${adminToken}` },
        params: { limit: 5 }
      });
      testResult('Get All Users',
        usersRes.data.data && Array.isArray(usersRes.data.data),
        `Users: ${usersRes.data.data?.length || 0} items`
      );
    } catch (err) {
      testResult('Get All Users', false, err.response?.data?.error?.message);
    }

    try {
      const pharmacistsRes = await axios.get(`${BASE_URL}/admin/pharmacists`, {
        headers: { 'Authorization': `Bearer ${adminToken}` }
      });
      testResult('Get All Pharmacists',
        pharmacistsRes.data.data && Array.isArray(pharmacistsRes.data.data),
        `Pharmacists: ${pharmacistsRes.data.data?.length || 0} items`
      );
    } catch (err) {
      testResult('Get All Pharmacists', false, err.response?.data?.error?.message);
    }

    // ===== TEST 5: MEDICINE ENDPOINTS =====
    console.log('\n📋 TEST 5: Medicine Endpoints\n');

    try {
      const medicinesRes = await axios.get(`${BASE_URL}/medicines`, {
        params: { limit: 10 }
      });
      testResult('Get Medicines',
        medicinesRes.data.data && medicinesRes.data.data.length > 0,
        `Medicines: ${medicinesRes.data.data?.length || 0} items`
      );
    } catch (err) {
      testResult('Get Medicines', false, err.response?.data?.error?.message);
    }

    // ===== TEST 6: ORDER ENDPOINTS =====
    console.log('\n📋 TEST 6: User Order Endpoints\n');

    try {
      const myOrdersRes = await axios.get(`${BASE_URL}/orders`, {
        headers: { 'Authorization': `Bearer ${userToken}` }
      });
      testResult('Get My Orders',
        myOrdersRes.data.data && Array.isArray(myOrdersRes.data.data),
        `Orders: ${myOrdersRes.data.data?.length || 0} items`
      );
    } catch (err) {
      testResult('Get My Orders', false, err.response?.data?.error?.message);
    }

    // ===== FINAL RESULTS =====
    console.log('\n===============================================');
    console.log('📊 TEST RESULTS');
    console.log('===============================================');
    console.log(`✅ Passed: ${testResultsCounter.passed}`);
    console.log(`❌ Failed: ${testResultsCounter.failed}`);
    console.log(`📈 Total: ${testResultsCounter.passed + testResultsCounter.failed}`);
    console.log(`🎯 Success Rate: ${((testResultsCounter.passed / (testResultsCounter.passed + testResultsCounter.failed)) * 100).toFixed(1)}%`);
    console.log('===============================================\n');

    if (testResultsCounter.failed === 0) {
      console.log('🎉 All tests passed! Application is working correctly.\n');
      process.exit(0);
    } else {
      console.log('⚠️  Some tests failed. Please check the logs above.\n');
      process.exit(1);
    }
  } catch (err) {
    console.error('❌ Fatal Error:', err.message);
    process.exit(1);
  }
}

// Run tests
runTests();
