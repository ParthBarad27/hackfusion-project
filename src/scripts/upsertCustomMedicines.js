const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '../../.env') });

const Medicine = require('../models/Medicine');

const customMedicines = [
  {
    name: 'Bebopim NE',
    genericName: 'Carboxymethylcellulose + Naphazoline (Eye Drops)',
    dosage: '10 ml',
    form: 'drops',
    stockQuantity: 120,
    unit: 'bottle',
    price: 89,
    prescriptionRequired: false,
    riskLevel: 'low',
    category: 'Eye Care',
    manufacturer: 'Generic Pharma',
    description:
      'Lubricating and decongestant eye drops used for dry, irritated, or mildly red eyes. Use as directed on product label.',
    sideEffects: ['Mild eye irritation', 'Temporary blurred vision'],
    contraindications: ['Use carefully with glaucoma', 'Do not use if allergic to ingredients'],
    activeIngredients: ['Carboxymethylcellulose', 'Naphazoline'],
    isActive: true,
    minStockLevel: 15,
  },
  {
    name: 'Wysolone 5mg Tablets',
    genericName: 'Prednisolone',
    dosage: '5 mg',
    form: 'tablet',
    stockQuantity: 150,
    unit: 'strip',
    price: 52,
    prescriptionRequired: true,
    riskLevel: 'high',
    category: 'Anti-inflammatory',
    manufacturer: 'Wyeth',
    description:
      'Corticosteroid medicine used for allergic and inflammatory conditions. Should be taken only under medical supervision.',
    sideEffects: ['Increased appetite', 'Mood changes', 'Indigestion'],
    contraindications: ['Untreated infections', 'Hypersensitivity to prednisolone'],
    activeIngredients: ['Prednisolone'],
    isActive: true,
    minStockLevel: 20,
  },
];

async function run() {
  try {
    if (!process.env.MONGODB_URI) {
      throw new Error('MONGODB_URI is missing in .env');
    }

    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    for (const med of customMedicines) {
      await Medicine.updateOne(
        { name: med.name },
        {
          $set: med,
          $setOnInsert: {
            createdAt: new Date(),
          },
        },
        { upsert: true }
      );
      console.log(`Upserted medicine: ${med.name}`);
    }

    const saved = await Medicine.find({
      name: { $in: customMedicines.map((m) => m.name) },
      isActive: true,
    })
      .select('name genericName dosage form price prescriptionRequired stockQuantity category manufacturer')
      .lean();

    console.log('Verification:', JSON.stringify(saved, null, 2));
  } catch (error) {
    console.error('Failed to upsert custom medicines:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();
