const { MongoClient } = require('mongodb');
const bcrypt = require('bcryptjs');
const uri = 'mongodb+srv://singamff2021_db_user:vGqSSZBn1WcySyES@cluster0.zulmmgm.mongodb.net/';
const client = new MongoClient(uri);
async function run() {
  await client.connect();
  const db = client.db('test');
  
  // Create a test user
  const passwordHash = await bcrypt.hash('password123', 12);
  const user = {
    name: 'Test User',
    email: 'test-avatar@example.com',
    passwordHash: passwordHash,
    emailVerified: true,
    timezone: 'UTC',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  
  const result = await db.collection('users').insertOne(user);
  console.log('User created:', result.insertedId);
  
  await client.close();
}
run().catch(console.error);