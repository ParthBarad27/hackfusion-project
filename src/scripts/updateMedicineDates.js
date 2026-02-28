/**
 * Script to populate expiryDate, manufacturingDate, and batchNumber
 * for all medicines in the database
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');

async function updateMedicineDates() {
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected to MongoDB');

  const db = mongoose.connection.db;
  const col = db.collection('medicines');
  const meds = await col.find({}).toArray();
  console.log(`Found ${meds.length} medicines to update`);

  let updated = 0;
  for (const med of meds) {
    // Manufacturing date: 6-18 months ago
    const mfgMonthsAgo = Math.floor(Math.random() * 12) + 6;
    const mfgDate = new Date();
    mfgDate.setMonth(mfgDate.getMonth() - mfgMonthsAgo);
    mfgDate.setDate(Math.floor(Math.random() * 28) + 1);

    // Expiry: manufacturing + 24-36 months
    const expiryMonths = Math.floor(Math.random() * 12) + 24;
    const expiryDate = new Date(mfgDate);
    expiryDate.setMonth(expiryDate.getMonth() + expiryMonths);

    // Batch number: BT-YYYYMM-XXXX
    const batchNum = `BT-${mfgDate.getFullYear()}${String(mfgDate.getMonth() + 1).padStart(2, '0')}-${String(Math.floor(Math.random() * 9000) + 1000)}`;

    await col.updateOne({ _id: med._id }, {
      $set: {
        expiryDate: expiryDate,
        manufacturingDate: mfgDate,
        batchNumber: batchNum
      }
    });
    updated++;
  }

  console.log(`✅ Updated ${updated} medicines with expiry/manufacturing/batch data`);

  // Verify with sample
  const sample = await col.findOne({});
  console.log('\nSample verification:', sample.name);
  console.log('  Manufacturing:', sample.manufacturingDate?.toISOString().slice(0, 10));
  console.log('  Expiry:', sample.expiryDate?.toISOString().slice(0, 10));
  console.log('  Batch:', sample.batchNumber);

  await mongoose.disconnect();
}

updateMedicineDates().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
