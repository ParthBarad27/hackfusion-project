/**
 * ChatSymptomFlow — Text-based symptom consultation flow inside ChatPage
 *
 * Steps:
 * 1. User mentions symptoms (detected automatically) → confirm & collect details
 * 2. Ask age
 * 3. Ask allergies
 * 4. Call backend: Ollama suggestion → MongoDB inventory match
 * 5. Show results: available/unavailable medicines with dosage info
 * 6. Auto-add available medicines to cart → hand off to order flow
 */
import { useState, useCallback } from 'react';
import {
  Stethoscope, User, AlertTriangle, Pill, ShoppingCart,
  CheckCircle2, XCircle, Heart, PhoneCall, MapPin,
} from 'lucide-react';
import { chatService } from '../../services/chat.service';

// ── Step Constants ───────────────────────────────────────────────────────
const SYMPTOM_STEPS = {
  IDLE: 'idle',
  ASK_SYMPTOMS: 'ask_symptoms',
  ASK_AGE: 'ask_age',
  ASK_ALLERGIES: 'ask_allergies',
  PROCESSING: 'processing',
  SHOW_RESULTS: 'show_results',
};

// ── Symptom detection keywords ──────────────────────────────────────────
const SYMPTOM_KEYWORDS = [
  'fever', 'headache', 'cold', 'cough', 'flu', 'pain', 'ache', 'sore',
  'throat', 'stomach', 'nausea', 'vomit', 'diarrhea', 'diarrhoea',
  'allergy', 'allergic', 'rash', 'itch', 'sneeze', 'runny nose',
  'body pain', 'back pain', 'joint pain', 'muscle pain',
  'acidity', 'gas', 'bloating', 'indigestion', 'heartburn',
  'infection', 'swelling', 'inflammation', 'wound',
  'tired', 'fatigue', 'weakness', 'dizzy', 'dizziness',
  'insomnia', 'sleep', 'anxiety', 'stress',
  'burn', 'cut', 'bruise', 'sprain',
  'eye pain', 'ear pain', 'tooth', 'dental',
  'breathing', 'asthma', 'wheeze', 'congestion', 'chest',
  'sugar', 'diabetes', 'bp', 'blood pressure', 'hypertension',
  'feeling unwell', 'not feeling well', 'feeling sick', 'i am sick',
  'symptom', 'symptoms', 'suffering', 'problem', 'issue',
  'temperature', 'chills', 'cramp', 'cramps',
];

/**
 * Check if a text message contains symptom-related keywords
 */
export function isSymptomRelated(text) {
  const lower = text.toLowerCase();
  // Don't trigger on order-specific messages
  if (/^(order|buy|purchase|checkout|cart|add to cart|proceed)\b/i.test(lower)) return false;
  // Don't trigger on very short messages that might be greetings
  if (lower.length < 8) return false;
  return SYMPTOM_KEYWORDS.some((kw) => lower.includes(kw));
}

// ── Symptom Prompt Component ─────────────────────────────────────────────
export function SymptomPrompt({ detectedText, onConfirm, onDismiss }) {
  return (
    <div className="space-y-2 mt-3">
      <div className="rounded-xl border-2 border-purple-200 bg-gradient-to-r from-purple-50 to-indigo-50 p-4">
        <div className="flex items-center gap-2 mb-2">
          <Stethoscope className="h-5 w-5 text-purple-600" />
          <p className="font-bold text-purple-800 text-sm">Health Consultation Detected</p>
        </div>
        <p className="text-sm text-gray-700 mb-3">
          It seems like you're describing symptoms. Would you like me to suggest medicines based on your condition?
        </p>
        <div className="flex gap-2">
          <button
            onClick={onConfirm}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 text-white font-medium text-sm shadow-md hover:shadow-lg transition-all transform hover:scale-[1.02] active:scale-95"
          >
            <Pill className="h-4 w-4" />
            Yes, Suggest Medicine
          </button>
          <button
            onClick={onDismiss}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 border-gray-200 bg-white text-gray-700 font-medium text-sm hover:bg-gray-50 transition-all"
          >
            No, Just Chat
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Ask Age Component ────────────────────────────────────────────────────
export function AskAgePrompt() {
  return (
    <div className="mt-3 rounded-xl border-2 border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 p-4">
      <div className="flex items-center gap-2 mb-2">
        <User className="h-5 w-5 text-blue-600" />
        <p className="font-bold text-blue-800 text-sm">What is your age?</p>
      </div>
      <p className="text-sm text-gray-600">
        This helps me suggest age-appropriate medicines and dosages. Please type your age (e.g., "25" or "8").
      </p>
    </div>
  );
}

// ── Ask Allergies Component ──────────────────────────────────────────────
export function AskAllergiesPrompt() {
  return (
    <div className="mt-3 rounded-xl border-2 border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 p-4">
      <div className="flex items-center gap-2 mb-2">
        <AlertTriangle className="h-5 w-5 text-amber-600" />
        <p className="font-bold text-amber-800 text-sm">Do you have any allergies?</p>
      </div>
      <p className="text-sm text-gray-600">
        Please mention any medicine or substance allergies (e.g., "penicillin", "aspirin", "sulfa drugs"). Type <strong>"none"</strong> if you don't have any.
      </p>
    </div>
  );
}

// ── Processing Indicator ─────────────────────────────────────────────────
export function SymptomProcessing() {
  return (
    <div className="mt-3 rounded-xl border-2 border-indigo-200 bg-gradient-to-r from-indigo-50 to-purple-50 p-4">
      <div className="flex items-center gap-3">
        <div className="animate-spin h-5 w-5 border-2 border-indigo-600 border-t-transparent rounded-full" />
        <div>
          <p className="font-bold text-indigo-800 text-sm">Analyzing your symptoms...</p>
          <p className="text-xs text-gray-500 mt-1">Consulting AI for medicine suggestions & checking inventory</p>
        </div>
      </div>
    </div>
  );
}

// ── Results Component ────────────────────────────────────────────────────
export function SymptomResults({ data, onAddToCart, onDismiss }) {
  if (!data) return null;

  const { assessment, available, unavailable, generalAdvice, whenToSeeDoctor, doctors, doctorContext } = data;

  const requestedCity = doctorContext?.requestedCity;
  const doctorTitle = requestedCity
    ? `Suggested Doctors for Consultation${doctorContext?.foundInRequestedCity ? ` in ${requestedCity}` : ''}`
    : 'Suggested Doctors for Consultation';

  return (
    <div className="mt-3 space-y-3">
      {/* Assessment */}
      {assessment && (
        <div className="rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-purple-50 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Stethoscope className="h-5 w-5 text-indigo-600" />
            <p className="font-bold text-indigo-800 text-sm">Assessment</p>
          </div>
          <p className="text-sm text-gray-700">{assessment}</p>
        </div>
      )}

      {/* Available Medicines */}
      {available && available.length > 0 && (
        <div className="rounded-xl border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-4">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle2 className="h-5 w-5 text-green-600" />
            <p className="font-bold text-green-800 text-sm">Available in Stock ({available.length})</p>
          </div>
          <div className="space-y-3">
            {available.map((med, i) => (
              <div key={i} className="rounded-lg bg-white border border-green-100 p-3 shadow-sm">
                <div className="flex items-center justify-between mb-1">
                  <p className="font-bold text-gray-900 text-sm">{i + 1}. {med.matchedName}</p>
                  <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">₹{med.price}</span>
                </div>
                {med.purpose && <p className="text-xs text-gray-600 mb-1">💊 <strong>For:</strong> {med.purpose}</p>}
                {med.dosage && <p className="text-xs text-gray-600">📏 <strong>Dosage:</strong> {med.dosage}</p>}
                {med.frequency && <p className="text-xs text-gray-600">⏰ <strong>Frequency:</strong> {med.frequency}</p>}
                {med.when_to_eat && <p className="text-xs text-gray-600">🍽️ <strong>When:</strong> {med.when_to_eat}</p>}
                {med.duration && <p className="text-xs text-gray-600">📅 <strong>Duration:</strong> {med.duration}</p>}
                {med.age_note && <p className="text-xs text-amber-600">👤 <strong>Age note:</strong> {med.age_note}</p>}
                <p className="text-xs text-gray-500">📦 Stock: {med.stockQuantity} | Qty needed: {med.quantity}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unavailable Medicines */}
      {unavailable && unavailable.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-gradient-to-r from-red-50 to-orange-50 p-4">
          <div className="flex items-center gap-2 mb-3">
            <XCircle className="h-5 w-5 text-red-600" />
            <p className="font-bold text-red-800 text-sm">Not Available ({unavailable.length})</p>
          </div>
          <div className="space-y-2">
            {unavailable.map((med, i) => (
              <div key={i} className="rounded-lg bg-white border border-red-100 p-3 shadow-sm">
                <p className="font-bold text-gray-900 text-sm">{med.suggestedName}</p>
                <p className="text-xs text-red-600">{med.reason}</p>
                {med.purpose && <p className="text-xs text-gray-600 mt-1">💊 {med.purpose}</p>}
                {med.when_to_eat && <p className="text-xs text-gray-600">🍽️ When: {med.when_to_eat}</p>}
                {med.frequency && <p className="text-xs text-gray-600">⏰ Frequency: {med.frequency}</p>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* General Advice */}
      {generalAdvice && (
        <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 p-4">
          <div className="flex items-center gap-2 mb-2">
            <Heart className="h-4 w-4 text-blue-600" />
            <p className="font-bold text-blue-800 text-sm">General Advice</p>
          </div>
          <p className="text-sm text-gray-700">{generalAdvice}</p>
        </div>
      )}

      {/* When to see doctor */}
      {whenToSeeDoctor && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
          <p className="text-xs text-amber-800">⚠️ <strong>See a doctor if:</strong> {whenToSeeDoctor}</p>
        </div>
      )}

      {/* Suggested Doctors */}
      {doctors && doctors.length > 0 && (
        <div className="rounded-xl border border-violet-200 bg-gradient-to-r from-violet-50 to-fuchsia-50 p-4">
          <div className="flex items-center gap-2 mb-3">
            <Stethoscope className="h-5 w-5 text-violet-700" />
            <p className="font-bold text-violet-900 text-sm">{doctorTitle}</p>
          </div>
          <div className="space-y-2">
            {doctors.map((doc, i) => (
              <div key={doc.id || i} className="rounded-lg border border-violet-100 bg-white p-3 shadow-sm">
                <div className="flex items-start justify-between gap-2 mb-1">
                  <p className="font-bold text-gray-900 text-sm">{i + 1}. {doc.name}</p>
                  <div className="flex items-center gap-1">
                    {doc.isInUserCity ? (
                      <span className="text-xs rounded-full bg-emerald-100 px-2 py-0.5 font-semibold text-emerald-700">
                        Nearby
                      </span>
                    ) : null}
                    {doc.rating ? (
                      <span className="text-xs rounded-full bg-violet-100 px-2 py-0.5 font-semibold text-violet-700">
                        {Number(doc.rating).toFixed(1)}★
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="text-xs text-violet-800 font-medium">{doc.specialization}</p>
                {doc.qualification && <p className="text-xs text-gray-600">🎓 {doc.qualification}</p>}
                {doc.experienceYears ? <p className="text-xs text-gray-600">🩺 {doc.experienceYears} years experience</p> : null}
                <p className="text-xs text-gray-600 flex items-center gap-1">
                  <PhoneCall className="h-3.5 w-3.5" />
                  {doc.contactNumber}
                </p>
                <p className="text-xs text-gray-600 flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {[doc.clinicName, doc.location, doc.city].filter(Boolean).join(', ')}
                </p>
                {(doc.consultationFee || doc.availableTime || (doc.availableDays && doc.availableDays.length)) && (
                  <p className="text-xs text-gray-600 mt-1">
                    {doc.consultationFee ? `Fee: ₹${doc.consultationFee}` : 'Fee: N/A'}
                    {doc.availableTime ? ` | Time: ${doc.availableTime}` : ''}
                    {doc.availableDays && doc.availableDays.length ? ` | Days: ${doc.availableDays.join(', ')}` : ''}
                  </p>
                )}
                <div className="mt-2 flex gap-2">
                  <a
                    href={`tel:${doc.contactNumber}`}
                    className="inline-flex items-center justify-center rounded-lg bg-violet-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-700 transition-colors"
                  >
                    Call Now
                  </a>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([doc.clinicName, doc.location, doc.city, doc.state].filter(Boolean).join(', '))}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center rounded-lg border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50 transition-colors"
                  >
                    Book Consultation
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Action Buttons */}
      {available && available.length > 0 && (
        <div className="flex gap-2">
          <button
            onClick={onAddToCart}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-gradient-to-r from-green-500 to-emerald-600 text-white font-bold text-sm shadow-md hover:shadow-lg transition-all transform hover:scale-[1.02] active:scale-95"
          >
            <ShoppingCart className="h-4 w-4" />
            Add to Cart & Order ({available.length} medicines)
          </button>
          <button
            onClick={onDismiss}
            className="px-4 py-3 rounded-xl border-2 border-gray-200 bg-white text-gray-600 font-medium text-sm hover:bg-gray-50 transition-all"
          >
            Skip
          </button>
        </div>
      )}

      {/* Disclaimer */}
      <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
        <p className="text-xs text-gray-500">
          ⚠️ <strong>Disclaimer:</strong> AI-generated suggestions are for informational purposes only. Always consult a qualified healthcare professional before taking any medicine.
        </p>
      </div>
    </div>
  );
}

// ── Symptom Flow Hook ─────────────────────────────────────────────────────
export function useSymptomFlow() {
  const [symptomStep, setSymptomStep] = useState(SYMPTOM_STEPS.IDLE);
  const [symptoms, setSymptoms] = useState('');
  const [age, setAge] = useState('');
  const [allergies, setAllergies] = useState('');
  const [consultResult, setConsultResult] = useState(null);
  const [isConsulting, setIsConsulting] = useState(false);

  // Start the symptom flow with detected symptom text
  const startSymptomFlow = useCallback((detectedSymptoms) => {
    setSymptoms(detectedSymptoms);
    setSymptomStep(SYMPTOM_STEPS.ASK_AGE);
  }, []);

  // Process user input during symptom flow steps
  const processSymptomInput = useCallback(async (text) => {
    const currentStep = symptomStep;

    if (currentStep === SYMPTOM_STEPS.ASK_AGE) {
      // Extract age from text
      const ageMatch = text.match(/\d+/);
      if (ageMatch) {
        const parsedAge = parseInt(ageMatch[0]);
        if (parsedAge > 0 && parsedAge < 150) {
          setAge(String(parsedAge));
          setSymptomStep(SYMPTOM_STEPS.ASK_ALLERGIES);
          return {
            handled: true,
            botMessage: null, // AskAllergiesPrompt component renders instead
          };
        }
      }
      return {
        handled: true,
        botMessage: 'Please enter a valid age (a number between 1 and 150).',
      };
    }

    if (currentStep === SYMPTOM_STEPS.ASK_ALLERGIES) {
      setAllergies(text);
      setSymptomStep(SYMPTOM_STEPS.PROCESSING);
      setIsConsulting(true);

      try {
        const result = await chatService.symptomSuggest(symptoms, age || '25', text);
        if (!result || !result.success) {
          throw new Error(result?.error || 'Consultation failed');
        }
        setConsultResult(result);
        setSymptomStep(SYMPTOM_STEPS.SHOW_RESULTS);
        return { handled: true, result };
      } catch (err) {
        console.error('Symptom consultation error:', err);
        setSymptomStep(SYMPTOM_STEPS.IDLE);
        return {
          handled: true,
          botMessage: `❌ Failed to get medicine suggestions: ${err.message || 'Unknown error'}. Please try again.`,
        };
      } finally {
        setIsConsulting(false);
      }
    }

    return { handled: false };
  }, [symptomStep, symptoms, age]);

  // Reset the symptom flow
  const resetSymptomFlow = useCallback(() => {
    setSymptomStep(SYMPTOM_STEPS.IDLE);
    setSymptoms('');
    setAge('');
    setAllergies('');
    setConsultResult(null);
    setIsConsulting(false);
  }, []);

  return {
    symptomStep,
    setSymptomStep,
    symptoms,
    age,
    allergies,
    consultResult,
    isConsulting,
    startSymptomFlow,
    processSymptomInput,
    resetSymptomFlow,
    SYMPTOM_STEPS: SYMPTOM_STEPS,
  };
}
