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

async function testAvatarUpload() {
  const token = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI2YjM2MzkxMTI5MWIzNWE0YjAyOWJiZjAiLCJlbWFpbCI6InRlc3QtYXZhdGFyQGV4YW1wbGUuY29tIiwibmFtZSI6IlRlc3QgVXNlciIsImp0aSI6Ijk3MTA1MzkwLTJkZDgtNGRmMy1iMGMyLTNiODA4ZmRjOTZkZiIsImlhdCI6MTc5ODcxNTg0NiwiZXhwIjoxNzk5MzIwNjQ2fQ.v1iYSg_KNF7DPuUR-Rl8Y6qadeGgGgXC0jyt90v9syw';
  
  // Create a test image file
  const pngHeader = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const ihdr = Buffer.from([0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53, 0xDE]);
  const idat = Buffer.from([0x00, 0x00, 0x00, 0x0C, 0x49, 0x44, 0x41, 0x54, 0x08, 0xD7, 0x63, 0xF8, 0x0F, 0x00, 0x00, 0x01, 0x01, 0x00, 0x05, 0x00, 0x1F, 0x1D, 0x2F, 0x8A]);
  const iend = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82]);
  const testPng = Buffer.concat([pngHeader, ihdr, idat, iend]);
  
  fs.writeFileSync('test-avatar-upload.png', testPng);
  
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
  console.log('Set-Cookie:', getResponse.headers['set-cookie']);
  console.log('X-CSRF-Token header:', getResponse.headers['x-csrf-token']);
  
  // Extract CSRF token from cookie
  let csrfToken = null;
  const setCookie = getResponse.headers['set-cookie'];
  if (setCookie) {
    for (const cookie of setCookie) {
      console.log('Cookie:', cookie);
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
  
  if (!csrfToken) {
    console.log('No CSRF token found, trying without...');
  }
  
  // Now make the POST request with CSRF token
  const form = new FormData();
  form.append('image', fs.createReadStream('test-avatar-upload.png'), {
    filename: 'test-avatar-upload.png',
    contentType: 'image/png',
  });
  
  const headers = form.getHeaders();
  headers['Cookie'] = `dayline_token=${token}; dayline_csrf=${csrfToken}`;
  if (csrfToken) {
    headers['X-CSRF-Token'] = csrfToken;
  }
  
  console.log('Uploading avatar...');
  const postResponse = await makeRequest({
    hostname: 'localhost',
    port: 4000,
    path: '/api/avatar/upload',
    method: 'POST',
    headers: headers,
  }, form);
  
  console.log('POST Response:', postResponse.statusCode);
  console.log('Result:', JSON.stringify(postResponse.data, null, 2));
}

testAvatarUpload().catch(console.error);