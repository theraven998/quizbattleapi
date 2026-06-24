import '../config/env';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import { User } from '../models/User';

// Dev-only helper: creates/updates a test user, bypassing the register zod rules
// (password>=6, username>=3) so quick creds like "1"/"1" work for manual testing.
// Login is by EMAIL, so use email + password to sign in.
async function run(): Promise<void> {
  const email = process.argv[2] ?? '1@1.com';
  const password = process.argv[3] ?? '1';
  const username = process.argv[4] ?? '1';

  const uri = process.env['MONGO_URI'];
  if (!uri) throw new Error('MONGO_URI not set');
  await mongoose.connect(uri);

  const passwordHash = await bcrypt.hash(password, 10);
  const user = await User.findOneAndUpdate(
    { email },
    { email, username, passwordHash },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  console.log('Test user ready:');
  console.log(`  email:    ${user.email}`);
  console.log(`  username: ${user.username}`);
  console.log(`  password: ${password}`);
  console.log(`  id:       ${user._id}`);
  await mongoose.disconnect();
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
