import 'dotenv/config';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/User';
import { isStrongPassword } from '../utils/password';

async function createAdmin() {
  const { MONGODB_URI, ADMIN_SETUP_EMAIL, ADMIN_SETUP_PASSWORD, ADMIN_SETUP_FULL_NAME, ADMIN_SETUP_PHONE } = process.env;
  if (!MONGODB_URI) throw new Error('MONGODB_URI must be configured.');
  if (!ADMIN_SETUP_EMAIL || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_SETUP_EMAIL)) {
    throw new Error('Set a valid ADMIN_SETUP_EMAIL.');
  }
  if (!isStrongPassword(ADMIN_SETUP_PASSWORD)) {
    throw new Error('ADMIN_SETUP_PASSWORD must meet the password strength requirements.');
  }
  if (!ADMIN_SETUP_FULL_NAME?.trim() || !ADMIN_SETUP_PHONE?.trim()) {
    throw new Error('Set ADMIN_SETUP_FULL_NAME and ADMIN_SETUP_PHONE.');
  }

  await mongoose.connect(MONGODB_URI);
  const email = ADMIN_SETUP_EMAIL.trim().toLowerCase();
  const password = await bcrypt.hash(ADMIN_SETUP_PASSWORD, 12);
  await User.updateOne(
    { email },
    {
      $set: {
        fullName: ADMIN_SETUP_FULL_NAME.trim(),
        phone: ADMIN_SETUP_PHONE.trim(),
        password,
        role: 'admin',
        isActive: true,
      },
      $setOnInsert: { email, isEmailVerified: true },
    },
    { upsert: true, runValidators: true },
  );
  console.log(`Admin account provisioned for ${email}.`);
}

createAdmin()
  .catch(error => {
    console.error('[Admin Provisioning Error]', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  });
