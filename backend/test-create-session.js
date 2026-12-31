const { MongoClient } = require('mongodb');
const { ObjectId } = require('mongodb');
const jwt = require('jsonwebtoken');
const { randomUUID } = require('crypto');
const uri = 'mongodb+srv://singamff2021_db_user:vGqSSZBn1WcySyES@cluster0.zulmmgm.mongodb.net/';
const client = new MongoClient(uri);
async function run() {
  await client.connect();
  const db = client.db('test');
  
  // Find the user
  const user = await db.collection('users').findOne({ email: 'test-avatar@example.com' });
  console.log('User:', user ? JSON.stringify(user, null, 2) : 'Not found');
  
  if (user) {
    // Delete old session
    await db.collection('authsessions').deleteMany({ userId: user._id.toString() });
    
    // Create a JWT token
    const tokenId = randomUUID();
    const secret = '941d9092d946b32c67e4a030fabb92502e909006e8b70c4ff937c2fc3cfbda2875c1ef7e104d9ea4c90247df9b1538f9';
    const token = jwt.sign(
      { sub: user._id.toString(), email: user.email, name: user.name, jti: tokenId },
      secret,
      { expiresIn: '7d' }
    );
    console.log('Token:', token);
    
    // Create an auth session with ObjectId for userId
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    await db.collection('authsessions').insertOne({
      userId: user._id,  // Use ObjectId
      tokenId,
      userAgent: 'Test',
      ip: '127.0.0.1',
      expiresAt,
      lastUsedAt: new Date(),
      revokedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log('Session created with ObjectId');
    console.log('Token ID:', tokenId);
  }
  
  await client.close();
}
run().catch(console.error);