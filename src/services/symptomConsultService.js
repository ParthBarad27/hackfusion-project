/**
 * Symptom Consultation Service
 * Flow: Symptoms + Age + Allergies → Ollama Medicine Suggestion → MongoDB Inventory Match
 * Used by the chatbot text-based symptom consultation feature.
 */

const axios = require('axios');
const Medicine = require('../models/Medicine');
const Doctor = require('../models/Doctor');

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://localhost:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'mistral';

function toSafeString(value) {
  if (typeof value === 'string') return value.trim();
  if (value === null || value === undefined) return '';
  return String(value).trim();
}

function parseAge(age) {
  const n = Number.parseInt(age, 10);
  if (!Number.isFinite(n) || n <= 0) return 25;
  return n;
}

function normalizeCity(value) {
  return toSafeString(value).toLowerCase();
}

function inferSpecializations(symptoms) {
  const text = toSafeString(symptoms).toLowerCase();
  const map = [
    { re: /skin|rash|itch|eczema|acne/, spec: 'Dermatologist' },
    { re: /cough|cold|flu|fever|infection|throat/, spec: 'General Physician' },
    { re: /chest|breathing|asthma|wheeze|lung/, spec: 'Pulmonologist' },
    { re: /stomach|acidity|gas|bloating|vomit|diarr/, spec: 'Gastroenterologist' },
    { re: /joint|back pain|muscle pain|bone|sprain/, spec: 'Orthopedic' },
    { re: /anxiety|stress|sleep|insomnia|depression/, spec: 'Psychiatrist' },
    { re: /tooth|dental|gum|teeth/, spec: 'Dentist' },
    { re: /eye|vision|blur/, spec: 'Ophthalmologist' },
    { re: /ear|hearing/, spec: 'ENT Specialist' },
  ];

  const matches = map.filter((m) => m.re.test(text)).map((m) => m.spec);
  if (matches.length === 0) return ['General Physician'];
  return Array.from(new Set(matches)).slice(0, 2);
}

async function suggestDoctors(symptoms, options = {}) {
  try {
    const requestedCity = normalizeCity(options.userCity);
    const preferredSpecializations = inferSpecializations(symptoms);

    let doctors = await Doctor.find({
      isActive: true,
      ...(requestedCity ? { city: { $regex: new RegExp(`^${escapeRegex(requestedCity)}$`, 'i') } } : {}),
      specialization: { $in: preferredSpecializations },
    })
      .sort({ rating: -1, experienceYears: -1 })
      .limit(4)
      .lean();

    if (!doctors.length && requestedCity) {
      doctors = await Doctor.find({
        isActive: true,
        city: { $regex: new RegExp(`^${escapeRegex(requestedCity)}$`, 'i') },
      })
        .sort({ rating: -1, experienceYears: -1 })
        .limit(4)
        .lean();
    }

    if (!doctors.length) {
      doctors = await Doctor.find({
        isActive: true,
        specialization: { $in: preferredSpecializations },
      })
        .sort({ rating: -1, experienceYears: -1 })
        .limit(4)
        .lean();
    }

    if (!doctors.length) {
      doctors = await Doctor.find({ isActive: true })
        .sort({ rating: -1, experienceYears: -1 })
        .limit(4)
        .lean();
    }

    const mapped = doctors.map((doc) => ({
      id: doc._id,
      name: doc.name,
      specialization: doc.specialization,
      qualification: doc.qualification,
      experienceYears: doc.experienceYears,
      contactNumber: doc.contactNumber,
      clinicName: doc.clinicName,
      location: doc.location,
      city: doc.city,
      state: doc.state,
      consultationFee: doc.consultationFee,
      availableDays: doc.availableDays || [],
      availableTime: doc.availableTime || '',
      rating: doc.rating,
      isInUserCity: requestedCity && normalizeCity(doc.city) === requestedCity,
    }));

    return {
      doctors: mapped,
      doctorContext: {
        requestedCity: requestedCity || null,
        foundInRequestedCity: mapped.some((d) => d.isInUserCity),
      },
    };
  } catch (err) {
    console.error('[SymptomConsult] Doctor suggestion error:', err.message);
    return {
      doctors: [],
      doctorContext: {
        requestedCity: normalizeCity(options.userCity) || null,
        foundInRequestedCity: false,
      },
    };
  }
}

function buildRuleBasedSuggestion(symptoms, age, allergies) {
  const text = toSafeString(symptoms).toLowerCase();
  const allergyText = toSafeString(allergies).toLowerCase();
  const isChild = age < 12;

  const suggestions = [];

  if (/fever|temperature|headache|body pain|pain/.test(text)) {
    suggestions.push({
      name: 'Paracetamol',
      dosage: isChild ? '120mg/5ml' : '500mg',
      form: isChild ? 'syrup' : 'tablet',
      frequency: 'twice daily',
      duration: '3 days',
      when_to_eat: 'after food',
      purpose: 'Helps reduce fever and body pain',
      age_note: isChild ? 'Use pediatric syrup dosing by age/weight.' : 'Use standard adult dose.',
      quantity: isChild ? 1 : 6,
    });
  }

  if (/cold|cough|sneez|runny nose|allergy|throat/.test(text)) {
    suggestions.push({
      name: 'Cetirizine',
      dosage: isChild ? '5mg' : '10mg',
      form: isChild ? 'syrup' : 'tablet',
      frequency: 'once daily at night',
      duration: '3 days',
      when_to_eat: 'after food',
      purpose: 'Helps with cold-related allergy symptoms and sneezing',
      age_note: isChild ? 'Use pediatric formulation.' : 'May cause mild drowsiness.',
      quantity: isChild ? 1 : 3,
    });
  }

  if (/acidity|gas|gastric|heartburn/.test(text)) {
    suggestions.push({
      name: 'Antacid',
      dosage: '10ml',
      form: 'syrup',
      frequency: 'twice daily',
      duration: '3 days',
      when_to_eat: 'after food',
      purpose: 'Relieves acidity and heartburn',
      age_note: 'Use as directed on label.',
      quantity: 1,
    });
  }

  const filtered = suggestions.filter((med) => {
    const medName = (med.name || '').toLowerCase();
    return !(allergyText && allergyText !== 'none' && allergyText !== 'no' && medName.includes(allergyText));
  });

  if (filtered.length === 0) {
    return {
      assessment: 'Could not confidently suggest medicines from symptoms alone.',
      medicines: [],
      general_advice: 'Please stay hydrated, rest, and consult a doctor for a proper diagnosis.',
      when_to_see_doctor: 'See a doctor if symptoms are severe, worsen, or continue beyond 2-3 days.',
    };
  }

  return {
    assessment: 'Temporary suggestions generated in fallback mode based on symptom keywords.',
    medicines: filtered.slice(0, 3),
    general_advice: 'Monitor symptoms, drink fluids, and avoid self-medication for severe conditions.',
    when_to_see_doctor: 'Consult a doctor immediately for high fever, breathing issues, chest pain, or persistent symptoms.',
  };
}

/**
 * Step 1: Get medicine suggestions from Ollama based on symptoms + age + allergies
 */
async function suggestMedicines(symptoms, age, allergies) {
  const safeSymptoms = toSafeString(symptoms);
  const safeAllergies = toSafeString(allergies);
  const safeAge = parseAge(age);

  const allergyText = safeAllergies && safeAllergies.toLowerCase() !== 'none' && safeAllergies.toLowerCase() !== 'no'
    ? `Patient has the following allergies: ${safeAllergies}. Do NOT suggest any medicine that could trigger these allergies.`
    : 'Patient has no known allergies.';

  const prompt = `You are an experienced pharmacist assistant. A patient has come with the following details:

**Symptoms:** ${safeSymptoms}
**Age:** ${safeAge} years old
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
    return buildRuleBasedSuggestion(safeSymptoms, safeAge, safeAllergies);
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
async function processSymptomConsultation(symptoms, age, allergies, options = {}) {
  // Step 1: Get medicine suggestions from Ollama
  const suggestion = await suggestMedicines(symptoms, age, allergies);
  const { doctors, doctorContext } = await suggestDoctors(symptoms, options);

  if (!suggestion.medicines || suggestion.medicines.length === 0) {
    return {
      success: true,
      assessment: suggestion.assessment || 'Could not determine specific medicines for your symptoms.',
      medicines: [],
      available: [],
      unavailable: [],
      generalAdvice: suggestion.general_advice || '',
      whenToSeeDoctor: suggestion.when_to_see_doctor || '',
      doctors,
      doctorContext,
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
    doctors,
    doctorContext,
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
  suggestDoctors,
  processSymptomConsultation,
};
