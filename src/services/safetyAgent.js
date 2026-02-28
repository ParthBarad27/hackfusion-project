// Prompt 80: Safety Agent
const groqService = require('../services/groqService');
const { logAgentAction } = require('../utils/agentLogger');
const User = require('../models/User');
const Order = require('../models/Order');

class SafetyAgent {
  constructor() {
    this.agentName = 'safety_agent';
    this.systemPrompt = `You are a medication safety specialist. Your role is to check for potential safety issues with medicine orders.

Check for the following safety concerns:
1. Drug interactions - medicines that shouldn't be taken together
2. Common contraindications - conditions/situations where a medicine is unsafe
3. Dosage warnings - unusually high or dangerous dosages
4. Duplicate medications - same medicine or active ingredient ordered multiple times
5. Age-related concerns - medicines not suitable for certain age groups
6. Prescription requirements - medicines that require a prescription

Output Format:
Return your response as JSON:
{
  "safetyScore": 0-100 (100 = completely safe, 0 = dangerous),
  "overallRisk": "safe|low|medium|high|critical",
  "concerns": [
    {
      "type": "drug_interaction|contraindication|dosage|duplicate|age|prescription",
      "severity": "info|warning|severe|critical",
      "medicines": ["medicine1", "medicine2"],
      "description": "detailed description of the concern",
      "recommendation": "what action to take"
    }
  ],
  "requiresPharmacistReview": true/false,
  "requiresPrescription": true/false,
  "canFulfill": true/false,
  "reasoning": "brief explanation of the assessment"
}

Risk level guidelines:
- safe: No concerns, can proceed
- low: Minor concerns, inform user but can proceed
- medium: Moderate concerns, suggest pharmacist consult
- high: Serious concerns, require pharmacist approval
- critical: Dangerous, should not fulfill

Always err on the side of caution. When in doubt, recommend pharmacist review.`;
  }

  // Check safety of medicine order
  async checkOrderSafety(medicines, userContext = {}, sessionId = null, userId = null) {
    const startTime = Date.now();

    try {
      // Build context for safety check
      const contextStr = this.buildSafetyContext(medicines, userContext);

      const prompt = `Please assess the safety of the following medicine order:

${contextStr}

Analyze for potential safety concerns including drug interactions, contraindications, dosage issues, duplicates, age concerns, and prescription requirements.`;

      const response = await groqService.sendPrompt(
        prompt,
        this.systemPrompt,
        {
          sessionId,
          userId,
          temperature: 0.1, // Very low temperature for safety checks
          maxTokens: 3072
        }
      );

      const extractedText = groqService.extractText(response);

      let safetyAssessment = null;
      try {
        const jsonMatch = extractedText.match(/\{[\s\S]*\}/);
        if (jsonMatch) {
          safetyAssessment = JSON.parse(jsonMatch[0]);
        } else {
          throw new Error('No JSON found in safety assessment');
        }
      } catch (parseError) {
        console.error('Failed to parse safety assessment:', parseError);
        // Default to requiring review if parsing fails
        safetyAssessment = {
          safetyScore: 50,
          overallRisk: 'medium',
          concerns: [{
            type: 'parsing_error',
            severity: 'warning',
            description: 'Unable to complete automated safety check',
            recommendation: 'Require pharmacist review'
          }],
          requiresPharmacistReview: true,
          canFulfill: false,
          reasoning: 'Safety check parsing failed, defaulting to manual review'
        };
      }

      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: this.agentName,
        action: 'check_order_safety',
        input: { medicines, userContext },
        output: safetyAssessment,
        sessionId,
        userId,
        duration,
        success: true,
        metadata: {
          safetyScore: safetyAssessment.safetyScore,
          overallRisk: safetyAssessment.overallRisk,
          concernCount: safetyAssessment.concerns?.length || 0
        }
      });

      return {
        success: true,
        assessment: safetyAssessment
      };
    } catch (error) {
      const duration = Date.now() - startTime;

      await logAgentAction({
        agentName: this.agentName,
        action: 'check_order_safety',
        input: { medicines, userContext },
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

  // Build context string for safety check
  buildSafetyContext(medicines, userContext) {
    let context = 'Medicines in order:\n';
    
    medicines.forEach((med, idx) => {
      context += `${idx + 1}. ${med.name || med.matchedName}`;
      if (med.dosage) context += ` - ${med.dosage}`;
      if (med.quantity) context += ` - Quantity: ${med.quantity}`;
      if (med.frequency) context += ` - ${med.frequency}`;
      if (med.requiresPrescription) context += ' [Requires Prescription]';
      context += '\n';
    });

    if (userContext.age) {
      context += `\nUser age: ${userContext.age}`;
    }

    if (userContext.gender) {
      context += `\nUser gender: ${userContext.gender}`;
    }

    if (userContext.medicalHistory && userContext.medicalHistory.length > 0) {
      context += `\nMedical history: ${userContext.medicalHistory.join(', ')}`;
    }

    if (userContext.allergies && userContext.allergies.length > 0) {
      context += `\nKnown allergies: ${userContext.allergies.join(', ')}`;
    }

    if (userContext.currentMedications && userContext.currentMedications.length > 0) {
      context += `\nCurrent medications: ${userContext.currentMedications.join(', ')}`;
    }

    if (userContext.isPregnant) {
      context += '\nPatient is pregnant';
    }

    if (userContext.isBreastfeeding) {
      context += '\nPatient is breastfeeding';
    }

    return context;
  }

  // Check for drug interactions
  async checkInteractions(medicines, sessionId = null, userId = null) {
    const prompt = `Check for drug interactions between these medicines:
${medicines.map((m, i) => `${i + 1}. ${m.name || m.matchedName}${m.dosage ? ' - ' + m.dosage : ''}`).join('\n')}

Return JSON:
{
  "hasInteractions": true/false,
  "interactions": [
    {
      "medicines": ["med1", "med2"],
      "severity": "minor|moderate|major|severe",
      "description": "description of interaction",
      "recommendation": "what to do"
    }
  ]
}`;

    const response = await groqService.sendPrompt(
      prompt,
      'You are a drug interaction specialist. Check for interactions between medicines.',
      { sessionId, userId, temperature: 0.1 }
    );

    const text = groqService.extractText(response);
    
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
    } catch (error) {
      console.error('Failed to parse interactions:', error);
    }

    return {
      hasInteractions: false,
      interactions: []
    };
  }

  // Verify prescription requirement
  async verifyPrescriptionNeeded(medicines) {
    const prescriptionMedicines = medicines.filter(m => m.requiresPrescription);
    
    return {
      requiresPrescription: prescriptionMedicines.length > 0,
      prescriptionMedicines: prescriptionMedicines.map(m => ({
        name: m.name || m.matchedName,
        dosage: m.dosage
      })),
      otcMedicines: medicines.filter(m => !m.requiresPrescription).length
    };
  }

  // Get user's medical context
  async getUserContext(userId) {
    try {
      const user = await User.findById(userId).select('name age gender medicalHistory allergies');
      
      if (!user) {
        return {};
      }

      // Get recent orders to check current medications
      const recentOrders = await Order.find({
        user: userId,
        status: { $in: ['delivered', 'processing'] },
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Last 30 days
      }).populate('medicines.medicine', 'name genericName');

      const currentMedications = [];
      recentOrders.forEach(order => {
        order.medicines.forEach(item => {
          if (item.medicine) {
            currentMedications.push(item.medicine.name);
          }
        });
      });

      return {
        age: user.age,
        gender: user.gender,
        medicalHistory: user.medicalHistory || [],
        allergies: user.allergies || [],
        currentMedications: [...new Set(currentMedications)] // Remove duplicates
      };
    } catch (error) {
      console.error('Error getting user context:', error);
      return {};
    }
  }

  // Assess if order can be fulfilled
  async assessFulfillment(medicines, safetyAssessment, hasPrescription = false) {
    const prescriptionCheck = await this.verifyPrescriptionNeeded(medicines);

    let canFulfill = true;
    let reasons = [];

    // Check safety assessment
    if (safetyAssessment.overallRisk === 'critical') {
      canFulfill = false;
      reasons.push('Critical safety concerns identified');
    }

    if (safetyAssessment.overallRisk === 'high' && !safetyAssessment.requiresPharmacistReview) {
      canFulfill = false;
      reasons.push('High risk order requires pharmacist review');
    }

    // Check prescription requirement
    if (prescriptionCheck.requiresPrescription && !hasPrescription) {
      canFulfill = false;
      reasons.push('Prescription required but not provided');
    }

    // Check stock availability
    const unavailableMeds = medicines.filter(m => !m.available);
    if (unavailableMeds.length > 0) {
      canFulfill = false;
      reasons.push(`${unavailableMeds.length} medicine(s) out of stock`);
    }

    return {
      canFulfill,
      reasons,
      requiresPharmacistReview: safetyAssessment.requiresPharmacistReview || safetyAssessment.overallRisk === 'high',
      requiresPrescription: prescriptionCheck.requiresPrescription,
      hasPrescription
    };
  }
}

module.exports = new SafetyAgent();
