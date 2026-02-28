/**
 * Prescription OCR Service for Chatbot
 * Handles: Image → Gemini OCR → Inventory Matching → Ollama Dosage Info
 * Used exclusively by the chatbot inline prescription feature.
 * Includes Gemini model fallback chain & medical abbreviation explanations.
 */

const axios = require('axios');
const Medicine = require('../models/Medicine');

const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';
const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'mistral';

// Model fallback chain — tries each in order if one fails with rate limit/error
const GEMINI_MODELS = [
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-2.0-flash-001',
  'gemini-2.0-flash-lite',
  'gemini-2.0-flash-lite-001',
];

// ── Gemini API call with model fallback chain ───────────────────────────
async function callGeminiWithFallback(payload) {
  let lastError = null;

  for (const model of GEMINI_MODELS) {
    try {
      console.log(`[PrescriptionOCR] Trying model: ${model}`);
      const response = await axios.post(
        `${GEMINI_BASE_URL}/${model}:generateContent?key=${GEMINI_API_KEY}`,
        payload,
        { headers: { 'Content-Type': 'application/json' }, timeout: 60000 }
      );

      const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!rawText) {
        console.warn(`[PrescriptionOCR] Empty response from ${model}, trying next...`);
        continue;
      }
      console.log(`[PrescriptionOCR] Success with model: ${model}`);
      return rawText;
    } catch (err) {
      const status = err.response?.status;
      const errMsg = err.response?.data?.error?.message || err.message;
      console.warn(`[PrescriptionOCR] ${model} failed (${status}): ${errMsg}`);
      lastError = err;

      // If it's a 429 rate limit with a retry-after hint, wait and retry same model once
      if (status === 429) {
        const retryMatch = errMsg.match(/retry in (\d+(?:\.\d+)?)s/i);
        if (retryMatch) {
          const waitSecs = Math.ceil(parseFloat(retryMatch[1]));
          console.log(`[PrescriptionOCR] Waiting ${waitSecs}s for ${model} cooldown...`);
          await new Promise((r) => setTimeout(r, waitSecs * 1000));
          try {
            const response = await axios.post(
              `${GEMINI_BASE_URL}/${model}:generateContent?key=${GEMINI_API_KEY}`,
              payload,
              { headers: { 'Content-Type': 'application/json' }, timeout: 60000 }
            );
            const rawText = response.data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
            if (rawText) {
              console.log(`[PrescriptionOCR] Success with ${model} after retry`);
              return rawText;
            }
          } catch (retryErr) {
            console.warn(`[PrescriptionOCR] ${model} retry also failed`);
          }
        }
        // If quota is 0 (hard limit), skip to next model immediately
        if (errMsg.includes('limit: 0') || errMsg.includes('QUOTA_EXCEEDED')) continue;
      }

      // API key invalid — no point trying more models
      if (status === 400 && errMsg.includes('API_KEY_INVALID')) {
        throw new Error('Gemini API key is invalid or expired. Please update GEMINI_API_KEY in .env');
      }

      // Other errors — try next model
    }
  }

  throw new Error(
    `All Gemini models failed. Last error: ${lastError?.response?.data?.error?.message || lastError?.message || 'Unknown'}`
  );
}

// ── Step 1: Extract medicines from prescription image via Gemini ────────
async function extractFromImage(base64Image, mimeType = 'image/jpeg') {
  const prompt = `You are a medical prescription analyzer. Analyze this prescription image carefully and extract ALL medicines mentioned.

Return ONLY valid JSON (no markdown, no backticks, no extra text):
{
  "patient_name": "string or null",
  "doctor_name": "string or null",
  "medicines": [
    {
      "name": "medicine name exactly as written",
      "dosage": "e.g. 500mg, 250mg",
      "frequency": "e.g. twice daily, 1-0-1",
      "duration": "e.g. 5 days, 7 days",
      "quantity": number (infer from frequency x duration if not specified, default 1),
      "form": "tablet/capsule/syrup/cream/drops/injection/other",
      "notes": "any special instructions like before food, after food, etc."
    }
  ],
  "abbreviations": {
    "ABBR": "full meaning"
  },
  "diagnosis": "string or null",
  "doctor_notes": "any additional notes from the prescription"
}

Also extract and explain ALL medical abbreviations found (e.g. BD=Twice daily, OD=Once daily, TDS=Three times daily, SOS=As needed, AC=Before food, PC=After food, HS=At bedtime, STAT=Immediately, PRN=As needed).
Be thorough. Extract every medicine name. Use "N/A" for missing fields. Infer quantity from frequency x duration where possible.`;

  const payload = {
    contents: [{
      parts: [
        { text: prompt },
        { inline_data: { mime_type: mimeType, data: base64Image } },
      ],
    }],
    generationConfig: { temperature: 0.1, maxOutputTokens: 2048 },
  };

  const rawText = await callGeminiWithFallback(payload);

  let cleanJson = rawText.trim();
  if (cleanJson.startsWith('```')) {
    cleanJson = cleanJson.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
  }

  try {
    const parsed = JSON.parse(cleanJson);
    // Filter out noisy/invalid medicine names
    if (parsed.medicines && Array.isArray(parsed.medicines)) {
      parsed.medicines = parsed.medicines.filter((m) => {
        const name = (m.name || '').trim();
        if (name.length < 2) return false;
        const alphaCount = (name.match(/[a-zA-Z]/g) || []).length;
        if (alphaCount < name.length * 0.5) return false;
        const noise = ['rx', 'prescription', 'doctor', 'patient', 'date', 'signature', 'n/a', 'null', 'none'];
        return !noise.includes(name.toLowerCase());
      });
    }
    return parsed;
  } catch {
    // If Gemini returned a human-readable message instead of JSON (e.g. "can't read image")
    // Return empty result so the pipeline handles it gracefully
    console.warn('[PrescriptionOCR] Non-JSON Gemini response:', rawText.slice(0, 200));
    return {
      patient_name: null,
      doctor_name: null,
      medicines: [],
      abbreviations: {},
      diagnosis: null,
      doctor_notes: rawText.slice(0, 300),
    };
  }
}

// ── Step 2: Match extracted medicine names against MongoDB inventory ─────
async function matchInventory(extractedMedicines) {
  const available = [];
  const unavailable = [];

  for (const med of extractedMedicines) {
    const searchName = (med.name || '').trim();
    if (!searchName) continue;

    try {
      // Try multiple search strategies
      let dbMed = null;

      // 1) Exact case-insensitive match
      dbMed = await Medicine.findOne({
        name: { $regex: new RegExp(`^${escapeRegex(searchName)}$`, 'i') },
        isActive: true,
      }).lean();

      // 2) Contains match (partial name)
      if (!dbMed) {
        dbMed = await Medicine.findOne({
          name: { $regex: new RegExp(escapeRegex(searchName), 'i') },
          isActive: true,
        }).lean();
      }

      // 3) Try first word (generic name matching)
      if (!dbMed) {
        const firstWord = searchName.split(/\s+/)[0];
        if (firstWord.length >= 3) {
          dbMed = await Medicine.findOne({
            $or: [
              { name: { $regex: new RegExp(escapeRegex(firstWord), 'i') } },
              { genericName: { $regex: new RegExp(escapeRegex(firstWord), 'i') } },
            ],
            isActive: true,
          }).lean();
        }
      }

      if (dbMed) {
        const inStock = (dbMed.stockQuantity || 0) > 0;
        const entry = {
          prescriptionName: searchName,
          matchedName: dbMed.name,
          medicineId: dbMed._id,
          price: dbMed.price,
          stockQuantity: dbMed.stockQuantity || 0,
          inStock,
          dosage: med.dosage || dbMed.dosage || '',
          frequency: med.frequency || '',
          duration: med.duration || '',
          quantity: med.quantity || 1,
          form: med.form || dbMed.form || 'tablet',
          notes: med.notes || '',
          prescriptionRequired: dbMed.prescriptionRequired || false,
          genericName: dbMed.genericName || '',
          category: dbMed.category || '',
        };
        if (inStock) {
          available.push(entry);
        } else {
          unavailable.push({ ...entry, reason: 'Out of stock' });
        }
      } else {
        unavailable.push({
          prescriptionName: searchName,
          matchedName: null,
          medicineId: null,
          price: null,
          stockQuantity: 0,
          inStock: false,
          dosage: med.dosage || '',
          frequency: med.frequency || '',
          duration: med.duration || '',
          quantity: med.quantity || 1,
          form: med.form || '',
          notes: med.notes || '',
          reason: 'Not found in inventory',
        });
      }
    } catch (err) {
      console.error(`Inventory match error for "${searchName}":`, err.message);
      unavailable.push({
        prescriptionName: searchName,
        reason: 'Error checking inventory',
      });
    }
  }

  return { available, unavailable };
}

// ── Step 3: Get dosage/usage info from Ollama for each medicine ──────────
async function getDosageInfo(medicines) {
  const medicineNames = medicines.map((m) => m.prescriptionName || m.matchedName || m.name).filter(Boolean);
  if (medicineNames.length === 0) return {};

  const prompt = `You are a helpful pharmacist assistant. For each of the following medicines, provide brief practical information. Be concise but helpful.

Medicines: ${medicineNames.join(', ')}

For EACH medicine, provide:
1. What it is used for (1 line)
2. When to take it (before food / after food / with food)
3. Common dosage schedule (e.g., morning-afternoon-night)
4. Important precautions (1-2 lines)
5. Common side effects (1 line)

Return ONLY valid JSON (no markdown, no backticks):
{
  "medicines": {
    "MedicineName": {
      "usage": "what it treats",
      "when_to_eat": "before food / after food / with food",
      "schedule": "e.g. Take 1 tablet in the morning and 1 at night",
      "precautions": "important warnings",
      "side_effects": "common side effects"
    }
  }
}

Use the exact medicine names as keys. Be accurate and practical.`;

  try {
    const response = await axios.post(`${OLLAMA_URL}/api/generate`, {
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
      options: { temperature: 0.3, num_predict: 2048 },
    }, { timeout: 30000 });

    const text = (response.data?.response || '').trim();
    let cleanJson = text;
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
    }

    try {
      const parsed = JSON.parse(cleanJson);
      return parsed.medicines || parsed;
    } catch {
      // Try to extract JSON from the response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          return parsed.medicines || parsed;
        } catch {
          console.error('Failed to parse Ollama dosage JSON');
        }
      }
      return {};
    }
  } catch (err) {
    console.error('Ollama dosage info error:', err.message);
    return {};
  }
}

// ── Main pipeline: Image → OCR → Inventory → Dosage ────────────────────
async function processPrescriptionImage(base64Image, mimeType) {
  // Step 1: OCR extraction via Gemini
  const extracted = await extractFromImage(base64Image, mimeType);

  if (!extracted.medicines || extracted.medicines.length === 0) {
    return {
      success: true,
      medicinesFound: 0,
      available: [],
      unavailable: [],
      dosageInfo: {},
      abbreviations: extracted.abbreviations || {},
      patient: extracted.patient_name || null,
      doctor: extracted.doctor_name || null,
      diagnosis: extracted.diagnosis || null,
      doctorNotes: extracted.doctor_notes || null,
    };
  }

  // Step 2: Match against inventory
  const { available, unavailable } = await matchInventory(extracted.medicines);

  // Step 3: Get dosage info from Ollama for ALL extracted medicines
  const allMedicines = [...extracted.medicines];
  const dosageInfo = await getDosageInfo(allMedicines);

  return {
    success: true,
    medicinesFound: extracted.medicines.length,
    available,
    unavailable,
    dosageInfo,
    abbreviations: extracted.abbreviations || {},
    patient: extracted.patient_name || null,
    doctor: extracted.doctor_name || null,
    diagnosis: extracted.diagnosis || null,
    doctorNotes: extracted.doctor_notes || null,
  };
}

// Escape special regex characters
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  extractFromImage,
  matchInventory,
  getDosageInfo,
  processPrescriptionImage,
};
