const Medicine = require('../models/Medicine');
const medicineExtractionAgent = require('../services/medicineExtractionAgent');
const safetyAgent = require('../services/safetyAgent');
const { successResponse, errorResponse, paginate, getPaginationMeta } = require('../utils/responseHandler');

const parseFrequencyPerDay = (frequency = '') => {
  const lower = frequency.toLowerCase();

  if (lower.includes('once')) return 1;
  if (lower.includes('twice')) return 2;
  if (lower.includes('thrice')) return 3;

  const match = lower.match(/(\d+)\s*(x|times)\s*(a|per)?\s*day/);
  if (match) {
    return parseInt(match[1], 10);
  }

  const timesMatch = lower.match(/(\d+)\s*(x|times)/);
  if (timesMatch) {
    return parseInt(timesMatch[1], 10);
  }

  return null;
};

const parseDurationDays = (frequency = '') => {
  const lower = frequency.toLowerCase();
  const match = lower.match(/(\d+)\s*(day|days)/);
  if (match) {
    return parseInt(match[1], 10);
  }

  const forMatch = lower.match(/for\s*(\d+)/);
  if (forMatch) {
    return parseInt(forMatch[1], 10);
  }

  return null;
};

const deriveQuantity = (medicine) => {
  if (medicine.quantity !== null && medicine.quantity !== undefined) {
    return medicine;
  }

  const perDay = parseFrequencyPerDay(medicine.frequency || '');
  const days = parseDurationDays(medicine.frequency || '');

  if (perDay && days) {
    return {
      ...medicine,
      quantity: perDay * days,
      quantitySource: 'derived_from_frequency'
    };
  }

  return medicine;
};

/**
 * @desc    Get all medicines with pagination and filters
 * @route   GET /api/v1/medicines
 * @access  Private
 */
exports.getAllMedicines = async (req, res) => {
  try {
    const { page = 1, limit = 10, category, prescriptionRequired } = req.query;

    // Build query
    const query = { isActive: true };

    if (category) {
      query.category = category;
    }

    if (prescriptionRequired !== undefined) {
      query.prescriptionRequired = prescriptionRequired === 'true';
    }

    // Pagination
    const { skip, limit: pageLimit } = paginate(page, limit);

    // Get medicines
    const medicines = await Medicine.find(query)
      .sort({ name: 1 })
      .skip(skip)
      .limit(pageLimit)
      .select('-__v');

    // Get total count
    const total = await Medicine.countDocuments(query);

    // Get pagination metadata
    const pagination = getPaginationMeta(total, parseInt(page), parseInt(limit));

    successResponse(res, {
      medicines,
      pagination
    }, 'Medicines fetched successfully');
  } catch (error) {
    errorResponse(res, 'Error fetching medicines', 500, error.message);
  }
};

/**
 * @desc    Get single medicine by ID
 * @route   GET /api/v1/medicines/:id
 * @access  Private
 */
exports.getMedicineById = async (req, res) => {
  try {
    const { id } = req.params;

    const medicine = await Medicine.findById(id);

    if (!medicine) {
      return errorResponse(res, 'Medicine not found', 404);
    }

    if (!medicine.isActive) {
      return errorResponse(res, 'Medicine is not available', 404);
    }

    successResponse(res, medicine, 'Medicine details fetched successfully');
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return errorResponse(res, 'Invalid medicine ID', 400);
    }
    errorResponse(res, 'Error fetching medicine', 500, error.message);
  }
};

/**
 * @desc    Search medicines by name or generic name
 * @route   GET /api/v1/medicines/search
 * @access  Private
 */
exports.searchMedicines = async (req, res) => {
  try {
    const { q, page = 1, limit = 10 } = req.query;

    if (!q || q.trim().length === 0) {
      return errorResponse(res, 'Please provide a search query', 400);
    }

    // Build search query
    const searchQuery = {
      isActive: true,
      $or: [
        { name: { $regex: q, $options: 'i' } },
        { genericName: { $regex: q, $options: 'i' } },
        { description: { $regex: q, $options: 'i' } }
      ]
    };

    // Pagination
    const { skip, limit: pageLimit } = paginate(page, limit);

    // Search medicines
    const medicines = await Medicine.find(searchQuery)
      .skip(skip)
      .limit(pageLimit)
      .select('-__v');

    // Get total count
    const total = await Medicine.countDocuments(searchQuery);

    // Get pagination metadata
    const pagination = getPaginationMeta(total, parseInt(page), parseInt(limit));

    successResponse(res, {
      medicines,
      pagination,
      searchQuery: q
    }, `Found ${total} medicines matching "${q}"`);
  } catch (error) {
    errorResponse(res, 'Error searching medicines', 500, error.message);
  }
};

/**
 * @desc    Get alternative medicines
 * @route   GET /api/v1/medicines/:id/alternatives
 * @access  Private
 */
exports.getAlternatives = async (req, res) => {
  try {
    const { id } = req.params;

    // Get current medicine
    const currentMedicine = await Medicine.findById(id);

    if (!currentMedicine) {
      return errorResponse(res, 'Medicine not found', 404);
    }

    // Build query for alternatives
    const query = {
      _id: { $ne: id },
      isActive: true,
      $or: []
    };

    // Find by same generic name
    if (currentMedicine.genericName) {
      query.$or.push({ genericName: currentMedicine.genericName });
    }

    // Find by same active ingredients
    if (currentMedicine.activeIngredients && currentMedicine.activeIngredients.length > 0) {
      query.$or.push({
        activeIngredients: { $in: currentMedicine.activeIngredients }
      });
    }

    // If no criteria, return empty array
    if (query.$or.length === 0) {
      return successResponse(res, [], 'No alternatives found for this medicine');
    }

    // Get alternatives
    const alternatives = await Medicine.find(query)
      .select('-__v')
      .limit(10);

    successResponse(res, alternatives, `Found ${alternatives.length} alternative medicines`);
  } catch (error) {
    if (error.kind === 'ObjectId') {
      return errorResponse(res, 'Invalid medicine ID', 400);
    }
    errorResponse(res, 'Error fetching alternatives', 500, error.message);
  }
};

/**
 * @desc    Check drug interactions
 * @route   POST /api/v1/medicines/check-interactions
 * @access  Private
 */
exports.checkInteractions = async (req, res) => {
  try {
    const { medicineIds, medicines: inputMedicines, userId, sessionId } = req.body;

    if ((!medicineIds || medicineIds.length === 0) && (!inputMedicines || inputMedicines.length === 0)) {
      return errorResponse(res, 'Please provide medicineIds or medicines array', 400);
    }

    let medicines = [];

    if (medicineIds && Array.isArray(medicineIds) && medicineIds.length > 0) {
      const dbMedicines = await Medicine.find({
        _id: { $in: medicineIds },
        isActive: true
      });

      if (dbMedicines.length !== medicineIds.length) {
        return errorResponse(res, 'One or more medicines not found', 404);
      }

      medicines = dbMedicines.map(med => ({
        medicineId: med._id,
        name: med.name,
        genericName: med.genericName,
        dosage: med.dosage,
        quantity: 1,
        requiresPrescription: med.prescriptionRequired,
        stockQuantity: med.stockQuantity
      }));
    } else if (Array.isArray(inputMedicines)) {
      medicines = await Promise.all(inputMedicines.map(async (item) => {
        if (item.medicineId) {
          const dbMedicine = await Medicine.findById(item.medicineId);
          if (!dbMedicine) {
            return { ...item, matched: false };
          }

          return {
            ...item,
            medicineId: dbMedicine._id,
            name: dbMedicine.name,
            genericName: dbMedicine.genericName,
            requiresPrescription: dbMedicine.prescriptionRequired,
            stockQuantity: dbMedicine.stockQuantity,
            matched: true
          };
        }

        if (item.name) {
          const dbMedicine = await Medicine.findOne({
            isActive: true,
            $or: [
              { name: new RegExp(item.name, 'i') },
              { genericName: new RegExp(item.name, 'i') }
            ]
          });

          if (!dbMedicine) {
            return { ...item, matched: false };
          }

          return {
            ...item,
            medicineId: dbMedicine._id,
            name: dbMedicine.name,
            genericName: dbMedicine.genericName,
            requiresPrescription: dbMedicine.prescriptionRequired,
            stockQuantity: dbMedicine.stockQuantity,
            matched: true
          };
        }

        return { ...item, matched: false };
      }));
    }

    const stockItems = medicines.map(med => ({
      medicineId: med.medicineId,
      name: med.name || med.matchedName,
      requestedQuantity: med.quantity || 1,
      availableQuantity: med.stockQuantity ?? null,
      inStock: typeof med.stockQuantity === 'number'
        ? med.stockQuantity >= (med.quantity || 1)
        : null
    }));

    const stockCheckResults = {
      ok: stockItems.every(item => item.inStock !== false),
      items: stockItems
    };

    const prescriptionCheckResults = await safetyAgent.verifyPrescriptionNeeded(medicines);
    const drugInteractionResults = await safetyAgent.checkInteractions(medicines, sessionId, userId);

    const userContext = userId ? await safetyAgent.getUserContext(userId) : {};
    const safetyAssessmentResult = await safetyAgent.checkOrderSafety(
      medicines,
      userContext,
      sessionId,
      userId
    );

    const safetyAssessment = safetyAssessmentResult.assessment || null;
    const hasDosageConcern = safetyAssessment?.concerns?.some(concern => concern.type === 'dosage');
    const dosageSafetyResults = {
      ok: !hasDosageConcern,
      concerns: safetyAssessment?.concerns?.filter(concern => concern.type === 'dosage') || []
    };

    let decision = 'AUTO_APPROVE';
    if (prescriptionCheckResults.requiresPrescription) {
      decision = 'REQUEST_PRESCRIPTION';
    } else if (safetyAssessment?.requiresPharmacistReview) {
      decision = 'PENDING_PHARMACIST';
    } else if (safetyAssessment?.overallRisk && ['high', 'critical'].includes(safetyAssessment.overallRisk)) {
      decision = 'PENDING_PHARMACIST';
    }

    successResponse(res, {
      medicines,
      stockCheckResults,
      prescriptionCheckResults,
      drugInteractionResults: {
        hasInteraction: drugInteractionResults.hasInteractions,
        interactions: drugInteractionResults.interactions
      },
      dosageSafetyResults,
      safetyAssessment,
      riskLevel: safetyAssessment?.overallRisk || 'unknown',
      decision
    }, 'Safety policy check completed');
  } catch (error) {
    errorResponse(res, 'Error checking interactions', 500, error.message);
  }
};

/**
 * @desc    Extract medicines from natural language text
 * @route   POST /api/v1/medicines/extract
 * @access  Private
 */
exports.extractFromText = async (req, res) => {
  try {
    const { text, message, sessionId, userId } = req.body;
    const inputText = (text || message || '').trim();

    if (!inputText) {
      return errorResponse(res, 'Please provide text to extract medicines from', 400);
    }

    const extraction = await medicineExtractionAgent.extractFromText(
      inputText,
      sessionId,
      userId
    );

    const enrichedMedicines = (extraction.medicines || []).map(deriveQuantity);
    const needsClarification = enrichedMedicines.some(med => (med.confidence || 0) < 0.6);

    successResponse(res, {
      medicines: enrichedMedicines,
      needsClarification,
      originalText: inputText
    }, 'Text processing completed');
  } catch (error) {
    errorResponse(res, 'Error extracting medicines from text', 500, error.message);
  }
};

/**
 * @desc    Extract medicines from message with pre-extracted names (Agent API)
 * @route   POST /api/v1/medicines/extract-from-message
 * @access  Private
 * @purpose Called by n8n agent after NLP extraction to get full medicine details
 */
exports.extractMedicinesFromMessage = async (req, res) => {
  try {
    const { message, userId, sessionId, extractedEntities } = req.body;

    if (!extractedEntities || !Array.isArray(extractedEntities.medicines) || extractedEntities.medicines.length === 0) {
      return errorResponse(res, 'Please provide extractedEntities with medicines array', 400);
    }

    // Search for medicines by name or generic name
    const medicineNames = extractedEntities.medicines;
    
    const medicines = await Medicine.find({
      isActive: true,
      $or: [
        { name: { $in: medicineNames.map(m => new RegExp(m, 'i')) } },
        { genericName: { $in: medicineNames.map(m => new RegExp(m, 'i')) } }
      ]
    }).select('_id name genericName dosage category price prescriptionRequired stockQuantity description activeIngredients expiryDate manufacturingDate batchNumber manufacturer form');

    if (medicines.length === 0) {
      return successResponse(res, {
        medicines: [],
        matchedCount: 0,
        requestedCount: medicineNames.length,
        unmatched: medicineNames
      }, 'No medicines found for the given names');
    }

    // Format response for agent
    const formattedMedicines = medicines.map(med => ({
      id: med._id,
      name: med.name,
      displayName: med.name.split(' ').slice(0, 2).join(' '), // Extract base name
      genericName: med.genericName,
      category: med.category,
      price: med.price,
      quantity: 1,
      dosage: med.dosage || '',
      timing: 'as prescribed',
      prescriptionRequired: med.prescriptionRequired,
      inStock: med.stockQuantity > 0,
      stockQuantity: med.stockQuantity,
      description: med.description,
      activeIngredients: med.activeIngredients || []
    }));

    successResponse(res, {
      medicines: formattedMedicines,
      matchedCount: formattedMedicines.length,
      requestedCount: medicineNames.length,
      unmatched: medicineNames.filter(
        name => !formattedMedicines.some(m => 
          m.name.toLowerCase().includes(name.toLowerCase()) || 
          m.genericName?.toLowerCase().includes(name.toLowerCase())
        )
      )
    }, 'Medicines extracted successfully');
  } catch (error) {
    errorResponse(res, 'Error extracting medicines from message', 500, error.message);
  }
};
