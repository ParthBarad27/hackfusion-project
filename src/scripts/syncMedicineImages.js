const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(process.cwd(), '.env') });

const Medicine = require('../models/Medicine');

const imagesDir = path.join(process.cwd(), 'uploads', 'medicines');
const seedPath = path.join(process.cwd(), 'medicines_seed_data.json');
const uploadBase = process.env.UPLOADS_BASE_URL || 'http://localhost:5000/uploads/medicines/';

const phraseAliasMap = [];

const manualNameToFile = {
  'Centrum Vital+ Mental Performance': 'Multivitamin Fruchtgummibärchen vegan u zuckerfrei.jpg',
  'Bebopim NE': 'Augentropfen RedCare.jpg',
  'Wysolone 5mg Tablets': 'Paracetamol apodiscounter 500 mg Tabletten.jpg',
};

const tokenAliasMap = {
  acute: ['akut'],
  akut: ['acute'],
  tablets: ['tabletten'],
  tabletten: ['tablets'],
  tablet: ['tablette', 'tabletten'],
  kapseln: ['capsules', 'capsule'],
  capsules: ['kapseln'],
  capsule: ['kapseln'],
  drops: ['tropfen', 'augentropfen'],
  tropfen: ['drops', 'augentropfen'],
  creme: ['cream'],
  cream: ['creme'],
  lotion: ['lotion'],
};

const stopWords = new Set([
  'mg', 'ml', 'g', 'st', 'pcs', 'piece', 'tabletten', 'tablet', 'tablets',
  'kapseln', 'kapsel', 'capsules', 'capsule', 'creme', 'cream', 'gel', 'drops',
  'tropfen', 'zur', 'und', 'mit', 'ohne', 'fur', 'fuer', 'bei', 'von', 'zum',
  'pro', 'saft', 'einnehmen', 'anwendung'
]);

const normalize = (value = '') =>
  value
    .toString()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ß/g, 'ss')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

const tokenize = (value = '') =>
  normalize(value)
    .split(/\s+/)
    .filter(Boolean)
    .filter((t) => t.length > 2 && !stopWords.has(t));

function encodeUrlFileName(fileName) {
  return encodeURIComponent(fileName).replace(/%2F/g, '/');
}

function pickImage(name, indexedFiles) {
  const nameNorm = normalize(name);
  const baseTokens = tokenize(name);
  if (!nameNorm || baseTokens.length === 0) return null;

  const manualFile = manualNameToFile[name] || manualNameToFile[nameNorm];
  if (manualFile) {
    const manualMatch = indexedFiles.find((file) => file.file === manualFile);
    if (manualMatch) return manualMatch.file;
  }

  const expandedTokens = new Set(baseTokens);
  for (const token of baseTokens) {
    const aliases = tokenAliasMap[token] || [];
    for (const alias of aliases) expandedTokens.add(alias);
  }

  const aliasHit = phraseAliasMap.find((entry) =>
    entry.contains.every((word) => nameNorm.includes(normalize(word)))
  );
  if (aliasHit) {
    const byAlias = indexedFiles.find((file) =>
      aliasHit.fileContains.every((word) => file.norm.includes(normalize(word)))
    );
    if (byAlias) return byAlias.file;
  }

  const primaryBrandToken = baseTokens[0];
  const brandCandidates = indexedFiles.filter((file) =>
    primaryBrandToken ? file.tokens.has(primaryBrandToken) || file.norm.includes(primaryBrandToken) : false
  );

  const pool = brandCandidates.length > 0 ? brandCandidates : indexedFiles;

  let bestFile = null;
  let bestScore = -1;

  for (const file of pool) {
    let score = 0;

    if (file.norm.includes(nameNorm) || nameNorm.includes(file.norm)) {
      score += 6;
    }

    let overlap = 0;
    for (const token of expandedTokens) {
      if (file.tokens.has(token)) overlap += 1;
    }

    score += overlap * 2;
    score += overlap / Math.max(1, expandedTokens.size);

    if (primaryBrandToken && file.tokens.has(primaryBrandToken)) {
      score += 3;
    }

    if (score > bestScore) {
      bestScore = score;
      bestFile = file.file;
    }
  }

  if (bestScore < 5) return null;
  return bestFile;
}

async function run() {
  if (!fs.existsSync(imagesDir)) {
    throw new Error(`Images directory not found: ${imagesDir}`);
  }

  const imageFiles = fs
    .readdirSync(imagesDir)
    .filter((f) => fs.statSync(path.join(imagesDir, f)).isFile());

  const indexedFiles = imageFiles.map((file) => ({
    file,
    norm: normalize(path.parse(file).name),
    tokens: new Set(tokenize(path.parse(file).name)),
  }));

  // Update seed JSON
  const seedRaw = fs.readFileSync(seedPath, 'utf8');
  const seed = JSON.parse(seedRaw);

  let seedUpdated = 0;
  let seedUnmatched = 0;

  for (const medicine of seed) {
    const picked = pickImage(medicine.name || medicine.genericName || '', indexedFiles);
    if (!picked) {
      if (medicine.imageUrl && medicine.imageUrl.startsWith(uploadBase)) {
        medicine.imageUrl = '';
      }
      seedUnmatched += 1;
      continue;
    }

    medicine.imageUrl = `${uploadBase}${encodeUrlFileName(picked)}`;
    seedUpdated += 1;
  }

  fs.writeFileSync(seedPath, `${JSON.stringify(seed, null, 2)}\n`, 'utf8');

  // Update database medicines
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    console.log(
      JSON.stringify(
        {
          imageFiles: imageFiles.length,
          seedUpdated,
          seedUnmatched,
          dbUpdated: 0,
          dbUnmatched: 0,
          note: 'MONGODB_URI/MONGO_URI missing, skipped DB update',
        },
        null,
        2
      )
    );
    return;
  }

  await mongoose.connect(mongoUri);

  const medicines = await Medicine.find({}).select('_id name genericName imageUrl');
  let dbUpdated = 0;
  let dbUnmatched = 0;

  for (const medicine of medicines) {
    const picked = pickImage(medicine.name || medicine.genericName || '', indexedFiles);
    if (!picked) {
      if (medicine.imageUrl && medicine.imageUrl.startsWith(uploadBase)) {
        medicine.imageUrl = '';
        await medicine.save();
      }
      dbUnmatched += 1;
      continue;
    }

    const nextUrl = `${uploadBase}${encodeUrlFileName(picked)}`;
    if (medicine.imageUrl !== nextUrl) {
      medicine.imageUrl = nextUrl;
      await medicine.save();
      dbUpdated += 1;
    }
  }

  await mongoose.disconnect();

  console.log(
    JSON.stringify(
      {
        imageFiles: imageFiles.length,
        seedUpdated,
        seedUnmatched,
        dbUpdated,
        dbUnmatched,
      },
      null,
      2
    )
  );
}

run().catch(async (error) => {
  console.error(error);
  try {
    await mongoose.disconnect();
  } catch (_) {
    // ignore
  }
  process.exit(1);
});
