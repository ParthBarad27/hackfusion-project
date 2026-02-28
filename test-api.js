const http = require('http');

// Test login endpoint
const testLogin = () => {
  const postData = JSON.stringify({
    email: 'user@test.com',
    password: 'password123'
  });

  const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/auth/signin',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(postData)
    }
  };

  const req = http.request(options, (res) => {
    let data = '';

    res.on('data', (chunk) => {
      data += chunk;
    });

    res.on('end', () => {
      console.log('\n✓ Login Endpoint Response:');
      console.log(`Status: ${res.statusCode}`);
      try {
        const json = JSON.parse(data);
        console.log('Response:', JSON.stringify(json, null, 2));
        
        if (json.data && json.data.accessToken) {
          console.log('\n✓ Token received successfully!');
          testPharmacistDashboard(json.data.accessToken);
        }
      } catch (e) {
        console.log('Raw Response:', data);
      }
    });
  });

  req.on('error', (e) => {
    console.error('✗ Error:', e.message);
  });

  req.write(postData);
  req.end();
};

// Test pharmacist dashboard stats
const testPharmacistDashboard = (token) => {
  const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/pharmacist/stats',
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  };

  const req = http.request(options, (res) => {
    let data = '';

    res.on('data', (chunk) => {
      data += chunk;
    });

    res.on('end', () => {
      console.log('\n✓ Pharmacist Stats Endpoint Response:');
      console.log(`Status: ${res.statusCode}`);
      try {
        const json = JSON.parse(data);
        console.log('Response:', JSON.stringify(json, null, 2));
      } catch (e) {
        console.log('Raw Response:', data);
      }
      
      // Test admin analytics
      testAdminAnalytics(token);
    });
  });

  req.on('error', (e) => {
    console.error('✗ Error:', e.message);
  });

  req.end();
};

// Test admin analytics
const testAdminAnalytics = (token) => {
  const options = {
    hostname: 'localhost',
    port: 5000,
    path: '/api/v1/admin/analytics',
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    }
  };

  const req = http.request(options, (res) => {
    let data = '';

    res.on('data', (chunk) => {
      data += chunk;
    });

    res.on('end', () => {
      console.log('\n✓ Admin Analytics Endpoint Response:');
      console.log(`Status: ${res.statusCode}`);
      try {
        const json = JSON.parse(data);
        console.log('Response:', JSON.stringify(json, null, 2).substring(0, 500) + '...');
      } catch (e) {
        console.log('Raw Response:', data.substring(0, 500) + '...');
      }
      
      console.log('\n✓ All API tests completed!')
    });
  });

  req.on('error', (e) => {
    console.error('✗ Error:', e.message);
  });

  req.end();
};

console.log('Starting API Tests...\n');
testLogin();
