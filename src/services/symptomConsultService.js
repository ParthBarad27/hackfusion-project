/**
 * Symptom Consultation Service
 * Flow: Symptoms + Age + Allergies → Ollama Medicine Suggestion → MongoDB Inventory Match
 * Used by the chatbot text-based symptom consultation feature.
 */

const axios = require('axios');
const Medicine = require('../models/Medicine');

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'mistral';

/**
 * Step 1: Get medicine suggestions from Ollama based on symptoms + age + allergies
 */
async function suggestMedicines(symptoms, age, allergies) {
  const allergyText = allergies && allergies.toLowerCase() !== 'none' && allergies.toLowerCase() !== 'no'
    ? `Patient has the following allergies: ${allergies}. Do NOT suggest any medicine that could trigger these allergies.`
    : 'Patient has no known allergies.';

  const prompt = `You are an experienced pharmacist assistant. A patient has come with the following details:

**Symptoms:** ${symptoms}
**Age:** ${age} years old
**Allergies:** ${allergyText}

Based on these symptoms and the patient's age, suggest appropriate over-the-counter medicines. Consider age-appropriate dosages.

Return ONLY valid JSON (no markdown, no backticks, no extra text):
{
  "assessment": "Brief 1-2 line assessment of the likely condition",
  "medicines": [
    {
      "name": "Generic medicine name (common brand name)",
      "dosage": "e.g. 500mg, 250mg",
      "form": "tablet/syrup/capsule/drops",
      "frequency": "e.g. twice daily, 1-0-1, three times a day",
      "duration": "e.g. 3 days, 5 days, 7 days",
      "when_to_eat": "before food / after food / with food",
      "purpose": "what this medicine does for the symptoms",
      "age_note": "any age-specific dosage adjustment if needed",
      "quantity": estimated total quantity needed based on frequency and duration
    }
  ],
  "general_advice": "2-3 lines of general health advice for the condition",
  "when_to_see_doctor": "when should the patient see a doctor instead"
}

Suggest 2-4 medicines maximum. Be practical and suggest commonly available medicines. Use generic names where possible (e.g., Paracetamol, Cetirizine, Azithromycin). For children under 12, prefer syrups over tablets. Adjust dosages for age.`;

  try {
    const response = await axios.post(`${OLLAMA_URL}/api/generate`, {
      model: OLLAMA_MODEL,
      prompt,
      stream: false,
      options: { temperature: 0.3, num_predict: 2048 },
    }, { timeout: 45000 });

    const text = (response.data?.response || '').trim();
    let cleanJson = text;
    if (cleanJson.startsWith('```')) {
      cleanJson = cleanJson.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
    }

    try {
      return JSON.parse(cleanJson);
    } catch {
      // Try to extract JSON from response
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          return JSON.parse(jsonMatch[0]);
        } catch {
          console.error('[SymptomConsult] Failed to parse Ollama suggestion JSON');
        }
      }
      // Return a minimal response
      return {
        assessment: 'Unable to generate a structured suggestion. Please consult a doctor.',
        medicines: [],
        general_advice: text.slice(0, 300),
        when_to_see_doctor: 'If symptoms persist for more than 2-3 days.',
      };
    }
  } catch (err) {
    console.error('[SymptomConsult] Ollama error:', err.message);
    throw new Error('AI consultation service is currently unavailable. Please try again later.');
  }
}

/**
 * Step 2: Match suggested medicines against MongoDB inventory
 */
async function matchInventory(suggestedMedicines) {
  const available = [];
  const unavailable = [];

  for (const med of suggestedMedicines) {
    const searchName = (med.name || '').trim();
    if (!searchName) continue;

    try {
      let dbMed = null;

      // Strategy 1: Exact case-insensitive match
      dbMed = await Medicine.findOne({
        name: { $regex: new RegExp(`^${escapeRegex(searchName)}$`, 'i') },
        isActive: true,
      }).lean();

      // Strategy 2: Contains match (partial name)
      if (!dbMed) {
        dbMed = await Medicine.findOne({
          name: { $regex: new RegExp(escapeRegex(searchName), 'i') },
          isActive: true,
        }).lean();
      }

      // Strategy 3: First word generic name matching
      if (!dbMed) {
        const firstWord = searchName.split(/[\s(]+/)[0]; // Split on space or parenthesis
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

      // Strategy 4: Search by generic name or category keywords
      if (!dbMed) {
        const words = searchName.split(/[\s()+,]+/).filter(w => w.length >= 4);
        for (const word of words) {
          dbMed = await Medicine.findOne({
            $or: [
              { name: { $regex: new RegExp(escapeRegex(word), 'i') } },
              { genericName: { $regex: new RegExp(escapeRegex(word), 'i') } },
              { description: { $regex: new RegExp(escapeRegex(word), 'i') } },
            ],
            isActive: true,
          }).lean();
          if (dbMed) break;
        }
      }

      if (dbMed) {
        const inStock = (dbMed.stockQuantity || 0) > 0;
        const entry = {
          suggestedName: searchName,
          matchedName: dbMed.name,
          medicineId: dbMed._id,
          price: dbMed.price,
          stockQuantity: dbMed.stockQuantity || 0,
          inStock,
          dosage: med.dosage || dbMed.dosage || '',
          frequency: med.frequency || '',
          duration: med.duration || '',
          when_to_eat: med.when_to_eat || '',
          purpose: med.purpose || '',
          age_note: med.age_note || '',
          quantity: parseQuantity(med.quantity),
          form: med.form || dbMed.form || 'tablet',
          genericName: dbMed.genericName || '',
          category: dbMed.category || '',
          prescriptionRequired: dbMed.prescriptionRequired || false,
        };
        if (inStock) {
          available.push(entry);
        } else {
          unavailable.push({ ...entry, reason: 'Out of stock' });
        }
      } else {
        unavailable.push({
          suggestedName: searchName,
          matchedName: null,
          medicineId: null,
          price: null,
          stockQuantity: 0,
          inStock: false,
          dosage: med.dosage || '',
          frequency: med.frequency || '',
          duration: med.duration || '',
          when_to_eat: med.when_to_eat || '',
          purpose: med.purpose || '',
          age_note: med.age_note || '',
          quantity: parseQuantity(med.quantity),
          form: med.form || '',
          reason: 'Not found in our inventory',
        });
      }
    } catch (err) {
      console.error(`[SymptomConsult] Inventory match error for "${searchName}":`, err.message);
      unavailable.push({
        suggestedName: searchName,
        reason: 'Error checking inventory',
      });
    }
  }

  return { available, unavailable };
}

/**
 * Main pipeline: Symptoms + Age + Allergies → Ollama Suggestion → Inventory Match
 */
async function processSymptomConsultation(symptoms, age, allergies) {
  // Step 1: Get medicine suggestions from Ollama
  const suggestion = await suggestMedicines(symptoms, age, allergies);

  if (!suggestion.medicines || suggestion.medicines.length === 0) {
    return {
      success: true,
      assessment: suggestion.assessment || 'Could not determine specific medicines for your symptoms.',
      medicines: [],
      available: [],
      unavailable: [],
      generalAdvice: suggestion.general_advice || '',
      whenToSeeDoctor: suggestion.when_to_see_doctor || '',
    };
  }

  // Step 2: Match against inventory
  const { available, unavailable } = await matchInventory(suggestion.medicines);

  return {
    success: true,
    assessment: suggestion.assessment || '',
    medicines: suggestion.medicines,
    available,
    unavailable,
    generalAdvice: suggestion.general_advice || '',
    whenToSeeDoctor: suggestion.when_to_see_doctor || '',
  };
}

/** Parse quantity from Ollama output — handles '5', 5, '5*500mg tablets', '10 tablets', etc. */
function parseQuantity(val) {
  if (typeof val === 'number' && !isNaN(val) && val > 0) return val;
  if (typeof val === 'string') {
    const match = val.match(/(\d+)/);
    if (match) return parseInt(match[1], 10) || 1;
  }
  return 1;
}

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  suggestMedicines,
  matchInventory,
  processSymptomConsultation,
};
