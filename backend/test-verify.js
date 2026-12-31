const { MongoClient } = require('mongodb');
const uri = 'mongodb+srv://singamff2021_db_user:vGqSSZBn1WcySyES@cluster0.zulmmgm.mongodb.net/';
const client = new MongoClient(uri);
async function run() {
  await client.connect();
  const db = client.db('test');
  
  // First, find the user
  const user = await db.collection('users').findOne({ email: 'upload-test2@example.com' });
  console.log('User before:', user ? JSON.stringify(user, null, 2) : 'Not found');
  
  if (user) {
    // Update the user to be verified
    await db.collection('users').updateOne(
      { _id: user._id },
      { $set: { emailVerified: true } }
    );
    console.log('User updated to verified');
  }
  
  await client.close();
}
run().catch(console.error);