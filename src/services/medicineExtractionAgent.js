// Prompt 79: Medicine Extraction Agent
const groqService = require('../services/groqService');
const { logAgentAction } = require('../utils/agentLogger');
const Medicine = require('../models/Medicine');

class MedicineExtractionAgent {
  constructor() {
    this.agentName = 'medicine_extraction_agent';
    this.systemPrompt = `You are a medicine extraction specialist. Your job is to extract medicine information from user messages or prescription images.

Extract the following information for each medicine:
1. Medicine name (generic or brand name)
2. Dosage/strength (e.g., 500mg, 10mg)
3. Quantity needed
4. Form (tablet, capsule, syrup, etc.)
5. Frequency/duration if mentioned (e.g., "twice daily for 7 days")

Output Format:
Return your response as a JSON array of medicine objects. Each object should have:
{
  "name": "medicine name",
  "dosage": "strength/dosage",
  "quantity": number,
  "form": "tablet/capsule/syrup/etc",
  "frequency": "dosage instructions if provided",
  "confidence": 0.0-1.0 (how confident you are in this extraction)
}

Important rules:
- If quantity is not specified, set it to null
- If dosage is not mentioned, set it to null
- Always normalize medicine names (e.g., "paracetamol" instead of "para")
- Confidence should be:
  - 0.9-1.0: Clear, unambiguous mention
  - 0.7-0.89: Likely correct but some ambiguity
  - 0.5-0.69: Uncertain, needs verification
  - Below 0.5: Very uncertain, likely needs clarification

Examples:
Input: "I need Paracetamol 500mg, 20 tablets"
Output: [{"name": "Paracetamol", "dosage": "500mg", "quantity": 20, "form": "tablet", "frequency": null, "confidence": 0.95}]

Input: "Can I get some cough syrup and headache medicine?"
Output: [
  {"name": "Cough Syrup", "dosage": null, "quantity": null, "form": "syrup", "frequency": null, "confidence": 0.6},
  {"name": "Headache Medicine", "dosage": null, "quantity": null, "form": null, "frequency": null, "confidence": 0.5}
]

Only output valid JSON, no additional text.`;
  }

  // Extract medicines from text
  async extractFromText(text, sessionId = null, userId = null) {
    const startTime = Date.now();

    try {
      const response = await groqService.sendPrompt(
        text,
        this.systemPrompt,
        {
          sessionId,
          userId,
          model: 'llama-3.1-8b-instant', // fast small model — extraction doesn't need 70b
          temperature: 0.3, // Lower temperature for more consistent extraction
          maxTokens: 512  // extraction output is a small JSON array
        }
      );

      const extractedText = groqService.extractText(response);

      // Parse JSON response
      let medicines = [];
      try {
        // Extract JSON from response (model might add some extra text)
        const jsonMatch = extractedText.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          medicines = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON array found in response');
        }
      } catch (parseError) {
        console.error('Failed to parse medicine extraction:', parseError);
        // Return empty array if parsing fails
        medicines = [];
      }

      // Validate and match against database
      const validatedMedicines = await this.validateMedicines(medicines);

      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: this.agentName,
        action: 'extract_from_text',
        input: { text },
        output: { medicines: validatedMedicines },
        sessionId,
        userId,
        duration,
        success: true,
        metadata: {
          extractedCount: validatedMedicines.length,
          avgConfidence: validatedMedicines.reduce((sum, m) => sum + m.confidence, 0) / validatedMedicines.length
        }
      });

      return {
        success: true,
        medicines: validatedMedicines,
        rawExtraction: medicines
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: this.agentName,
        action: 'extract_from_text',
        input: { text },
        output: null,
        sessionId,
        userId,
        duration,
        success: false,
        error: error.message
      });

      throw error;
    }
  }

  // Extract medicines from prescription image (OCR text)
  async extractFromPrescription(ocrText, prescriptionId = null, sessionId = null, userId = null) {
    const startTime = Date.now();

    try {
      const enhancedPrompt = `The following text was extracted from a medical prescription using OCR. Extract all medicines mentioned:

${ocrText}

Remember to extract:
- Medicine names
- Dosages/strengths
- Quantities or duration
- Form (tablet, capsule, syrup, etc.)
- Any dosage instructions`;

      const response = await groqService.sendPrompt(
        enhancedPrompt,
        this.systemPrompt,
        {
          sessionId,
          userId,
          model: 'llama-3.1-8b-instant', // fast small model for extraction
          temperature: 0.2, // Very low temperature for prescription extraction
          maxTokens: 512
        }
      );

      const extractedText = groqService.extractText(response);

      let medicines = [];
      try {
        const jsonMatch = extractedText.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          medicines = JSON.parse(jsonMatch[0]);
        }
      } catch (parseError) {
        console.error('Failed to parse prescription extraction:', parseError);
        medicines = [];
      }

      const validatedMedicines = await this.validateMedicines(medicines);

      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: this.agentName,
        action: 'extract_from_prescription',
        input: { ocrText, prescriptionId },
        output: { medicines: validatedMedicines },
        sessionId,
        userId,
        duration,
        success: true,
        metadata: {
          prescriptionId,
          extractedCount: validatedMedicines.length
        }
      });

      return {
        success: true,
        medicines: validatedMedicines,
        rawExtraction: medicines,
        prescriptionId
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: this.agentName,
        action: 'extract_from_prescription',
        input: { ocrText, prescriptionId },
        output: null,
        sessionId,
        userId,
        duration,
        success: false,
        error: error.message
      });

      throw error;
    }
  }

  // Validate extracted medicines against database
  async validateMedicines(extractedMedicines) {
    const validated = [];

    for (const extracted of extractedMedicines) {
      // Search for medicine in database
      const searchQuery = {
        $or: [
          { name: new RegExp(extracted.name, 'i') },
          { genericName: new RegExp(extracted.name, 'i') }
        ],
        isActive: true
      };

      const foundMedicines = await Medicine.find(searchQuery).limit(5);

      if (foundMedicines.length > 0) {
        // Found exact or close match
        const bestMatch = foundMedicines[0];
        
        validated.push({
          ...extracted,
          medicineId: bestMatch._id,
          matchedName: bestMatch.name,
          genericName: bestMatch.genericName,
          available: bestMatch.stock > 0,
          requiresPrescription: bestMatch.requiresPrescription,
          price: bestMatch.price,
          stock: bestMatch.stock,
          matchConfidence: 'high',
          alternatives: foundMedicines.slice(1, 3).map(m => ({
            id: m._id,
            name: m.name,
            price: m.price
          }))
        });
      } else {
        // No match found
        validated.push({
          ...extracted,
          medicineId: null,
          matchedName: null,
          available: false,
          matchConfidence: 'none',
          needsVerification: true,
          alternatives: []
        });
      }
    }

    return validated;
  }

  // Clarify ambiguous medicine extraction
  async clarifyMedicine(medicineName, context = '', sessionId = null, userId = null) {
    const prompt = `A user mentioned "${medicineName}" in the context: "${context}".

This is ambiguous. Please:
1. List the most likely medicines they could be referring to
2. Suggest clarifying questions to ask the user

Format your response as JSON:
{
  "likelyMedicines": ["medicine1", "medicine2"],
  "clarifyingQuestions": ["question1", "question2"]
}`;

    const response = await groqService.sendPrompt(
      prompt,
      'You are a medicine clarification assistant.',
      { sessionId, userId, temperature: 0.5 }
    );

    const text = groqService.extractText(response);
    
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (error) {
      console.error('Failed to parse clarification:', error);
    }

    return {
      likelyMedicines: [],
      clarifyingQuestions: [`Could you provide more details about "${medicineName}"? Like the dosage or what it's used for?`]
    };
  }
}

module.exports = new MedicineExtractionAgent();
