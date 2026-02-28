/**
 * Update medicine names to clean English in Atlas database
 * Run: node src/scripts/update-medicine-names-english.js
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// ── Name mapping: old German/mixed name → clean English name + genericName ──
const NAME_MAP = [
  {
    match: 'Panthenol Spray, 46,3 mg/g Schaum zur Anwendung auf der Haut',
    name: 'Panthenol Skin Foam Spray 46.3mg/g',
    genericName: 'Panthenol Spray',
  },
  {
    match: 'NORSAN Omega-3 Kapseln',
    name: 'NORSAN Omega-3 Capsules',
    genericName: 'NORSAN Omega-3 Capsules',
  },
  {
    match: 'Vividrin® iso EDO® antiallergische Augentropfen',
    name: 'Vividrin Antiallergic Eye Drops',
    genericName: 'Vividrin Antiallergic Eye Drops',
  },
  {
    match: 'Aqualibra 80 mg/90 mg/180 mg Filmtabletten',
    name: 'Aqualibra Film-coated Tablets 80mg/90mg/180mg',
    genericName: 'Aqualibra Tablets',
  },
  {
    match: 'Vitasprint Pro Energie',
    name: 'Vitasprint Pro Energy',
    genericName: 'Vitasprint Pro Energy',
  },
  {
    match: 'Cystinol akut®',
    name: 'Cystinol Acute',
    genericName: 'Cystinol Acute',
  },
  {
    match: 'Cromo-ratiopharm® Augentropfen Einzeldosis',
    name: 'Cromo-ratiopharm Eye Drops Single Dose',
    genericName: 'Cromoglicic Acid Eye Drops',
  },
  {
    match: 'Kijimea Reizdarm PRO',
    name: 'Kijimea IBS PRO',
    genericName: 'Kijimea IBS PRO',
  },
  {
    match: 'Mucosolvan 1 mal täglich Retardkapseln',
    name: 'Mucosolvan Once Daily Extended Release Capsules',
    genericName: 'Ambroxol Extended Release',
  },
  {
    match: 'OMNi-BiOTiC SR-9 mit B-Vitaminen',
    name: 'OMNi-BiOTiC SR-9 with B Vitamins',
    genericName: 'OMNi-BiOTiC SR-9',
  },
  {
    match: 'Osa Schorf Spray',
    name: 'Osa Scab Relief Spray',
    genericName: 'Osa Scab Relief Spray',
  },
  {
    match: 'Multivitamin Fruchtgummibärchen vegan u zuckerfrei',
    name: 'Multivitamin Gummies Vegan Sugar Free',
    genericName: 'Multivitamin Gummies',
  },
  {
    match: 'Iberogast® Classic, Flüssigkeit zum Einnehmen',
    name: 'Iberogast Classic Oral Liquid',
    genericName: 'Iberogast Classic',
  },
  {
    match: 'Augentropfen RedCare',
    name: 'RedCare Eye Drops',
    genericName: 'RedCare Eye Drops',
  },
  {
    match: 'MULTILAC Darmsynbiotikum',
    name: 'MULTILAC Gut Synbiotic',
    genericName: 'MULTILAC Gut Synbiotic',
  },
  {
    match: 'SAW PALMETO (SÄGEPALME) 350 mg',
    name: 'Saw Palmetto 350mg Capsules',
    genericName: 'Saw Palmetto Extract',
  },
  {
    match: 'Paracetamol apodiscounter 500 mg Tabletten',
    name: 'Paracetamol 500mg Tablets',
    genericName: 'Paracetamol',
  },
  {
    match: 'Prostata Men Kapseln',
    name: 'Prostate Men Capsules',
    genericName: 'Prostate Support Capsules',
  },
  {
    match: 'Natural Intimate Creme',
    name: 'Natural Intimate Cream',
    genericName: 'Natural Intimate Cream',
  },
  {
    match: 'proBIO 6 Probiotik Kapseln APOMIA',
    name: 'proBIO 6 Probiotic Capsules',
    genericName: 'Probiotic Capsules 6 strains',
  },
  {
    match: 'Eucerin DERMOPURE Triple Effect Reinigungsgel',
    name: 'Eucerin DERMOPURE Triple Effect Cleansing Gel',
    genericName: 'Eucerin DERMOPURE Cleanser',
  },
  {
    match: 'Vitasprint Duo Energie',
    name: 'Vitasprint Duo Energy',
    genericName: 'Vitasprint Duo Energy',
  },
  {
    match: 'Bepanthen WUND- UND HEILSALBE, 50 mg/g Salbe',
    name: 'Bepanthen Wound Healing Ointment 50mg/g',
    genericName: 'Bepanthen Ointment',
  },
  {
    match: 'Centrum Vital+ Mentale Leistung',
    name: 'Centrum Vital+ Mental Performance',
    genericName: 'Centrum Multivitamin',
  },
  {
    match: 'Redcare Wundschutzcreme',
    name: 'Redcare Wound Protection Cream',
    genericName: 'Wound Protection Cream',
  },
  {
    match: 'Cetaphil Sanft glättende SA Reinigung',
    name: 'Cetaphil Gentle Smoothing SA Cleanser',
    genericName: 'Cetaphil SA Cleanser',
  },
  {
    match: 'Magnesium Verla® N Dragées, magensaftresistente Tabletten',
    name: 'Magnesium Verla N Enteric Coated Tablets',
    genericName: 'Magnesium Verla',
  },
  {
    match: 'Livocab® direkt Augentropfen, 0,05 % Augentropfen, Suspension',
    name: 'Livocab Direct Eye Drops 0.05% Suspension',
    genericName: 'Levocabastine Eye Drops',
  },
  {
    match: 'Cetirizin HEXAL® Tropfen bei Allergien, 10 mg/ml Tropfen zum Einnehmen, Lösung',
    name: 'Cetirizin HEXAL Allergy Drops 10mg/ml',
    genericName: 'Cetirizine Allergy Drops',
  },
  {
    match: 'Loperamid akut - 1 A Pharma®, 2 mg Hartkapseln',
    name: 'Loperamide Acute 2mg Hard Capsules',
    genericName: 'Loperamide',
  },
  {
    match: 'Ramipril - 1 A Pharma® 10 mg Tabletten',
    name: 'Ramipril 10mg Tablets',
    genericName: 'Ramipril',
  },
  {
    match: 'GRANU FINK® femina, Hartkapseln',
    name: 'GRANU FINK Femina Hard Capsules',
    genericName: 'GRANU FINK Femina',
  },
  {
    match: 'Vitasprint B12 Kapseln',
    name: 'Vitasprint B12 Capsules',
    genericName: 'Vitamin B12 Capsules',
  },
  {
    match: 'Sinupret® Saft',
    name: 'Sinupret Herbal Syrup',
    genericName: 'Sinupret Syrup',
  },
  {
    match: 'Nurofen 200 mg Schmelztabletten Lemon',
    name: 'Nurofen 200mg Lemon Melt Tablets',
    genericName: 'Ibuprofen 200mg',
  },
  {
    match: 'Vitamin B-Komplex-ratiopharm',
    name: 'Vitamin B Complex ratiopharm',
    genericName: 'Vitamin B Complex',
  },
  {
    match: 'Calmvalera Hevert Tropfen',
    name: 'Calmvalera Hevert Calming Drops',
    genericName: 'Calmvalera Drops',
  },
  {
    match: 'femiLoges® 4 mg magensaftresistente Tabletten',
    name: 'femiLoges 4mg Enteric Coated Tablets',
    genericName: 'femiLoges Tablets',
  },
  {
    match: 'Umckaloabo® Saft für Kinder',
    name: 'Umckaloabo Pelargonium Syrup for Children',
    genericName: 'Pelargonium Syrup',
  },
  {
    match: 'DulcoLax® Dragées, 5 mg magensaftresistente Tabletten',
    name: 'DulcoLax 5mg Enteric Coated Tablets',
    genericName: 'Bisacodyl 5mg',
  },
  {
    match: 'Diclo-ratiopharm Schmerzgel',
    name: 'Diclofenac ratiopharm Pain Gel',
    genericName: 'Diclofenac Gel',
  },
  {
    match: 'Minoxidil BIO-H-TIN-Pharma 20 mg/ml Spray zur Anwendung auf der Haut (Kopfhaut), Lösung',
    name: 'Minoxidil 20mg/ml Scalp Spray Solution',
    genericName: 'Minoxidil Scalp Spray',
  },
  {
    match: 'Hyaluron-ratiopharm® Augentropfen',
    name: 'Hyaluron ratiopharm Eye Drops',
    genericName: 'Hyaluronic Acid Eye Drops',
  },
  {
    match: 'FeniHydrocort Creme 0,25 %',
    name: 'FeniHydrocort Cream 0.25%',
    genericName: 'Hydrocortisone Cream 0.25%',
  },
  {
    match: 'Vigantolvit 2000 I.E. Vitamin D3',
    name: 'Vigantolvit 2000 IU Vitamin D3',
    genericName: 'Vitamin D3 2000 IU',
  },
  // Also update genericNames that are German on these brands
  {
    match: 'Vividrin® iso EDO® antiallergische Augentropfen',
    name: 'Vividrin Antiallergic Eye Drops',
    genericName: 'Vividrin Antiallergic Eye Drops',
  },
];

// Deduplicate by match key
const UNIQUE_MAPS = NAME_MAP.filter(
  (v, i, self) => self.findIndex(m => m.match === v.match) === i
);

const MEDICINE_SCHEMA = new mongoose.Schema({
  name: String,
  genericName: String,
  description: String,
}, { strict: false, collection: 'medicines' });
const Medicine = mongoose.model('Medicine', MEDICINE_SCHEMA);

async function run() {
  console.log('Connecting to Atlas...');
  await mongoose.connect(process.env.MONGODB_URI);
  console.log('Connected ✓\n');

  let updated = 0;
  let notFound = [];

  for (const entry of UNIQUE_MAPS) {
    // Find by exact name match
    const doc = await Medicine.findOne({ name: entry.match });
    if (!doc) {
      notFound.push(entry.match);
      continue;
    }
    await Medicine.updateOne(
      { _id: doc._id },
      {
        $set: {
          name: entry.name,
          genericName: entry.genericName,
          description: entry.name, // also update description field
        },
      }
    );
    console.log(`✓ "${entry.match}"\n  → "${entry.name}"`);
    updated++;
  }

  console.log(`\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`);
  console.log(`Updated: ${updated} medicines`);
  if (notFound.length) {
    console.log(`Not found in DB (${notFound.length}):`);
    notFound.forEach(n => console.log(`  - ${n}`));
  }

  await mongoose.disconnect();
  console.log('\nDone. Atlas database updated ✓');
}

run().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});
