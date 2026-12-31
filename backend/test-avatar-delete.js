const fs = require('fs');
const FormData = require('form-data');
const http = require('http');

function makeRequest(options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        try {
          const result = JSON.parse(data);
          resolve({ statusCode: res.statusCode, headers: res.headers, data: result });
        } catch (e) {
          resolve({ statusCode: res.statusCode, headers: res.headers, data });
        }
      });
    });
    
    req.on('error', reject);
    
    if (body) {
      if (typeof body.pipe === 'function') {
        body.pipe(req);
      } else {
        req.write(body);
        req.end();
      }
    } else {
      req.end();
    }
  });
}

async function testAvatarDelete() {
  const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjM2MzkxMTI5MWIzNWE0YjAyOWJiZjAiLCJlbWFpbCI6InRlc3QtYXZhdGFyQGV4YW1wbGUuY29tIiwibmFtZSI6IlRlc3QgVXNlciIsImp0aSI6Ijk3MTA1MzkwLTJkZDgtNGRmMy1iMGMyLTNiODA4ZmRjOTZkZiIsImlhdCI6MTc5ODcxNTg0NiwiZXhwIjoxNzk5MzIwNjQ2fQ.v1iYSg_KNF7DPuUR-Rl8Y6qadeGgGgXC0jyt90v9syw';
  
  // First, get the CSRF token by making a GET request
  console.log('Getting CSRF token...');
  const getResponse = await makeRequest({
    hostname: 'localhost',
    port: 4000,
    path: '/api/health',
    method: 'GET',
    headers: {
      'Cookie': `dayline_token=${token}`,
    },
  });
  
  console.log('GET Response:', getResponse.statusCode);
  
  // Extract CSRF token from cookie
  let csrfToken = null;
  const setCookie = getResponse.headers['set-cookie'];
  if (setCookie) {
    for (const cookie of setCookie) {
      if (cookie.startsWith('dayline_csrf=')) {
        csrfToken = cookie.split(';')[0].split('=')[1];
        break;
      }
    }
  }
  
  // Also check the response header
  if (!csrfToken && getResponse.headers['x-csrf-token']) {
    csrfToken = getResponse.headers['x-csrf-token'];
  }
  
  console.log('CSRF Token:', csrfToken);
  
  // Now make the DELETE request with CSRF token
  const headers = {
    'Content-Type': 'application/json',
    'Cookie': `dayline_token=${token}; dayline_csrf=${csrfToken}`,
  };
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  
  console.log('Deleting avatar...');
  const deleteResponse = await makeRequest({
    hostname: 'localhost',
    port: 4000,
    path: '/api/avatar',
    method: 'DELETE',
    headers: headers,
  });
  
  console.log('DELETE Response:', deleteResponse.statusCode);
  console.log('Result:', JSON.stringify(deleteResponse.data, null, 2));
}

testAvatarDelete().catch(console.error);