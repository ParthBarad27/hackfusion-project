const axios = require('axios');

async function debugAdmin() {
  try {
    // Login admin
    const loginRes = await axios.post('http://localhost:5000/api/v1/auth/signin', {
      email: 'admin@test.com',
      password: 'password123'
    });

    const token = loginRes.data.data.accessToken;
    console.log('✅ Admin logged in');

    // Test analytics with verbose error handling
    try {
      const analyticsRes = await axios.get('http://localhost:5000/api/v1/admin/analytics', {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      console.log('✅ Analytics response:', JSON.stringify(analyticsRes.data, null, 2));
    } catch (err) {
      console.error('❌ Analytics Error');
      console.error('Full Error:', err.toString());
      if (err.response) {
        console.error('Status:', err.response.status);
        console.error('StatusText:', err.response.statusText);
        console.error('Data:', err.response.data);
      } else if (err.request) {
        console.error('Request made but no response:', err.request);
      } else {
        console.error('Error message:', err.message);
      }
    }

  } catch (err) {
    console.error('Error:', err.message);
    if (err.response) {
      console.error('Response:', err.response.data);
    }
  }
}

debugAdmin();
