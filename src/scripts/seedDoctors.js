const dotenv = require('dotenv');
dotenv.config({ path: require('path').join(__dirname, '../../.env') });

const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Doctor = require('../models/Doctor');

async function seedDoctors() {
  const mongoUri = process.env.MONGODB_URI || process.env.USER_URL;
  if (!mongoUri) {
    throw new Error('MONGODB_URI or USER_URL not found in .env');
  }

  const seedPath = path.join(__dirname, '../../doctors_seed_data.json');
  if (!fs.existsSync(seedPath)) {
    throw new Error(`Seed file not found: ${seedPath}`);
  }

  const raw = fs.readFileSync(seedPath, 'utf8');
  const doctors = JSON.parse(raw);
  if (!Array.isArray(doctors) || doctors.length === 0) {
    throw new Error('doctors_seed_data.json must contain a non-empty array');
  }

  await mongoose.connect(mongoUri);

  let upserted = 0;
  for (const doc of doctors) {
    await Doctor.updateOne(
      { contactNumber: doc.contactNumber },
      { $set: { ...doc, isActive: doc.isActive !== false } },
      { upsert: true }
    );
    upserted += 1;
  }

  const totalDoctors = await Doctor.countDocuments();
  console.log(`Seeded/updated ${upserted} doctors. Total doctors in DB: ${totalDoctors}`);

  await mongoose.disconnect();
}

if (require.main === module) {
  seedDoctors()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Doctor seed failed:', err.message);
      process.exit(1);
    });
}

module.exports = { seedDoctors };
