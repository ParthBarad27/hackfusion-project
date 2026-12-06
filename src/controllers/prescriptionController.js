const Prescription = require('../models/Prescription');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const Medicine = require('../models/Medicine');
const path = require('path');
const fs = require('fs');
const axios = require('axios');
const { uploadToCloudinary } = require('../config/cloudinary');
const { GoogleGenerativeAI } = require('@google/generative-ai');

// Google Gemini API for prescription text extraction
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const genAI = new GoogleGenerativeAI(GEMINI_API_KEY);

function safeText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function hasMeaningfulText(value) {
  const normalized = safeText(value).toLowerCase();
  if (!normalized) return false;
  const invalid = ['n/a', 'na', 'none', 'null', 'not visible', 'unknown'];
  return !invalid.includes(normalized);
}

function evaluatePrescriptionValidity(ocrResult, medicines) {
  const doctorNameOk = hasMeaningfulText(ocrResult?.doctor_name);
  const doctorAddressOk = hasMeaningfulText(ocrResult?.doctor_address);
  const registrationOk = hasMeaningfulText(ocrResult?.registration_no);
  const hospitalOk = hasMeaningfulText(ocrResult?.hospital_name);
  const medicinesCount = Array.isArray(medicines) ? medicines.length : 0;
  const signaturePresent = Boolean(ocrResult?.signature_present);
  const stampPresent = Boolean(ocrResult?.stamp_present);
  const confidence = Number(ocrResult?.confidence_score || 0);
  const authenticity = Number(ocrResult?.authenticity_likelihood || 0);

  const missing = [];
  const flagged = [];

  if (!doctorNameOk) missing.push('Doctor name missing');
  if (!(doctorAddressOk || registrationOk || hospitalOk)) {
    missing.push('Doctor details missing (address/registration/hospital)');
  }
  if (medicinesCount === 0) missing.push('No medicines extracted');
  // Signature/stamp detection is not always reliable in low-quality uploads.
  if (!(signaturePresent || stampPresent)) flagged.push('No signature/stamp clearly detected');
  if (confidence < 0.35) flagged.push('Low OCR confidence');
  if (authenticity > 0 && authenticity < 0.35) flagged.push('Low authenticity likelihood');

  const hasCoreDoctorInfo = doctorNameOk && (doctorAddressOk || registrationOk || hospitalOk);
  const hasMedicines = medicinesCount > 0;
  const hardRisk = confidence < 0.2 || (authenticity > 0 && authenticity < 0.2);
  const confidenceScore = Math.round(Math.max(confidence, authenticity) * 100);
  // Business override requested: confidence above 50% should auto-approve.
  const autoApproveByConfidence = confidenceScore > 50;
  const requiredManualReview = autoApproveByConfidence ? false : (!hasCoreDoctorInfo || !hasMedicines || hardRisk);

  return {
    decision: requiredManualReview ? 'PENDING_PHARMACIST' : 'AUTO_VALIDATED',
    validationStatus: requiredManualReview ? 'manual_review_required' : 'validated',
    canProceedToNextStep: !requiredManualReview,
    requiredManualReview,
    confidenceScore,
    missing,
    flagged,
    doctorChecks: {
      doctorName: doctorNameOk,
      doctorAddress: doctorAddressOk,
      registrationNo: registrationOk,
      hospitalName: hospitalOk,
      signaturePresent,
      stampPresent,
    },
  };
}

/**
 * Auto-add extracted prescription medicines to user's cart.
 * Matches each medicine name against the DB inventory (fuzzy: case-insensitive contains).
 * Returns { added: [...], notFound: [...] }
 */
async function autoFillCart(userId, medicines) {
  const added = [];
  const notFound = [];

  for (const med of medicines) {
    const searchName = (med.medicine_name || med.name || '').trim();
    if (!searchName) continue;

    try {
      // Try exact match first, then case-insensitive partial
      let dbMed = await Medicine.findOne({
        name: { $regex: new RegExp(searchName, 'i') },
        isActive: true,
        stockQuantity: { $gt: 0 },
      });

      if (!dbMed && med.brand_name) {
        dbMed = await Medicine.findOne({
          name: { $regex: new RegExp(med.brand_name, 'i') },
          isActive: true,
          stockQuantity: { $gt: 0 },
        });
      }

      if (!dbMed) {
        notFound.push(searchName);
        continue;
      }

      const qty = med.quantity || 1;
      // Upsert cart item
      let cart = await Cart.findOne({ userId });
      if (!cart) {
        cart = new Cart({ userId, items: [] });
      }

      const existingIdx = cart.items.findIndex(
        (i) => i.medicineId.toString() === dbMed._id.toString()
      );
      if (existingIdx >= 0) {
        cart.items[existingIdx].quantity += qty;
      } else {
        cart.items.push({
          medicineId: dbMed._id,
          quantity: qty,
          price: dbMed.price,
          dosage: med.dosage || med.strength || '',
          frequency: med.dosage || '',
        });
      }
      await cart.save();
      added.push({ name: dbMed.name, qty, price: dbMed.price });
    } catch (err) {
      console.error(`Cart auto-fill error for ${searchName}:`, err.message);
    }
  }
  return { added, notFound };
}

// Prompt 32: Upload Prescription
const uploadPrescription = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'No file uploaded',
          code: 'NO_FILE'
        }
      });
    }

    let fileUrl = `/uploads/prescriptions/${req.file.filename}`;
    let cloudinary_public_id = null;

    // Upload to Cloudinary if configured
    if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
      try {
        const localPath = path.join(process.cwd(), req.file.path || `uploads/prescriptions/${req.file.filename}`);
        const result = await uploadToCloudinary(localPath, {
          folder: 'klugmed/prescriptions',
          resource_type: req.file.mimetype === 'application/pdf' ? 'raw' : 'image',
          public_id: `rx_${req.user.id}_${Date.now()}`,
        });
        fileUrl = result.secure_url;
        cloudinary_public_id = result.public_id;
        // Remove local file after successful Cloudinary upload
        try { fs.unlinkSync(localPath); } catch (_) {}
      } catch (cloudErr) {
        console.error('Cloudinary upload failed, using local fallback:', cloudErr.message);
        // Fall back to local URL — do NOT block the upload
      }
    }

    // Create prescription record
    const prescription = new Prescription({
      userId: req.user.id,
      fileUrl,
      cloudinary_public_id,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      validationStatus: 'pending'
    });

    await prescription.save();

    // Notify all pharmacists about new prescription (for real-time visibility)
    try {
      const pharmacists = await require('../models/User').find({ role: 'pharmacist' }).select('_id');
      const { createNotification } = require('../services/notificationService');
      for (const pharmacist of pharmacists) {
        await createNotification({
          userId: pharmacist._id,
          type: 'prescription_uploaded',
          title: 'New Prescription Uploaded',
          message: `A new prescription "${req.file.originalname}" has been uploaded and needs review.`,
          link: `/pharmacist/prescriptions`,
        });
      }
    } catch (notifErr) {
      console.error('Failed to notify pharmacists about prescription:', notifErr.message);
    }

    res.status(201).json({
      success: true,
      data: {
        prescriptionId: prescription._id,
        fileUrl: prescription.fileUrl,
        fileName: prescription.fileName,
        validationStatus: prescription.validationStatus,
        message: 'Prescription uploaded successfully'
      }
    });
  } catch (error) {
    // Clean up uploaded file if database save fails
    if (req.file) {
      const filePath = path.join('uploads/prescriptions', req.file.filename);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }

    res.status(500).json({
      success: false,
      error: {
        message: 'Error uploading prescription',
        details: error.message
      }
    });
  }
};

// Prompt 33: Get My Prescriptions
const getMyPrescriptions = async (req, res) => {
  try {
    const { validationStatus, page = 1, limit = 10 } = req.query;
    
    const query = { 
      userId: req.user.id,
      isActive: true 
    };

    if (validationStatus) {
      query.validationStatus = validationStatus;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const prescriptions = await Prescription.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit))
      .populate('validatedBy', 'name email role');

    const total = await Prescription.countDocuments(query);

    res.status(200).json({
      success: true,
      data: {
        prescriptions,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        message: 'Error fetching prescriptions',
        details: error.message
      }
    });
  }
};

// Prompt 33: Get Prescription By ID
const getPrescriptionById = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('validatedBy', 'name email role');

    if (!prescription) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Prescription not found',
          code: 'NOT_FOUND'
        }
      });
    }

    // Check if prescription belongs to current user
    if (prescription.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied. This prescription does not belong to you.',
          code: 'FORBIDDEN'
        }
      });
    }

    res.status(200).json({
      success: true,
      data: prescription
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        message: 'Error fetching prescription',
        details: error.message
      }
    });
  }
};

// Prompt 34: Analyze Prescription — Real OCR + Ollama Pipeline
const analyzePrescription = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        error: { message: 'Prescription not found', code: 'NOT_FOUND' },
      });
    }

    if (prescription.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: { message: 'Access denied', code: 'FORBIDDEN' },
      });
    }

    // ── Step 1: Get the image bytes ────────────────────────────────────────
    let imageBuffer = null;
    let fileName = prescription.fileName || 'prescription.jpg';

    // Try local file first
    const localPath = path.join(process.cwd(), 'uploads', 'prescriptions',
      path.basename(prescription.fileUrl));
    if (fs.existsSync(localPath)) {
      imageBuffer = fs.readFileSync(localPath);
    } else if (prescription.fileUrl && prescription.fileUrl.startsWith('http')) {
      // Cloudinary URL — download it
      try {
        const resp = await axios.get(prescription.fileUrl, { responseType: 'arraybuffer', timeout: 15000 });
        imageBuffer = Buffer.from(resp.data);
      } catch (dlErr) {
        console.error('Image download failed:', dlErr.message);
      }
    }

    // ── Step 2: Call Google Gemini API for text extraction ──────────────────
    let ocrResult = { medicines: [], raw_text: '', confidence_score: 0, validation_status: 'manual_review_required' };

    if (imageBuffer) {
      try {
        const model = genAI.getGenerativeModel({ model: 'gemini-2.0-flash' });

        const base64Image = imageBuffer.toString('base64');
        const mimeType = prescription.fileType || 'image/jpeg';

        const prompt = `You are a medical prescription analyzer. Analyze this prescription image and extract ALL information in the following JSON format. Be thorough and accurate.

Return ONLY valid JSON (no markdown, no backticks):
{
  "doctor_name": "string or null",
  "doctor_address": "string or null",
  "registration_no": "string or null",
  "hospital_name": "string or null",
  "issue_date": "YYYY-MM-DD or null",
  "signature_present": true or false,
  "stamp_present": true or false,
  "authenticity_likelihood": 0.0 to 1.0,
  "raw_text": "full text visible in the image",
  "confidence_score": 0.0 to 1.0,
  "validation_status": "validated" or "manual_review_required",
  "medicine_count": number,
  "medicines": [
    {
      "medicine_name": "string",
      "brand_name": "string or null",
      "dosage": "string",
      "strength": "string or null",
      "frequency": "string",
      "duration": "string",
      "quantity": number,
      "drug_class": "string or null",
      "medicine_category": "string or null",
      "prescription_type": "Prescription" or "OTC",
      "form": "tablet" or "capsule" or "syrup" or "injection" or "cream" or "drops" or other
    }
  ]
}`;

        const result = await model.generateContent([
          { text: prompt },
          { inlineData: { mimeType, data: base64Image } },
        ]);

        const responseText = result.response.text();
        // Parse the JSON — handle possible markdown wrapping
        let cleanJson = responseText.trim();
        if (cleanJson.startsWith('```')) {
          cleanJson = cleanJson.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
        }
        ocrResult = JSON.parse(cleanJson);
        console.log(`Gemini found ${ocrResult.medicine_count || ocrResult.medicines?.length || 0} medicines, confidence=${ocrResult.confidence_score}`);
      } catch (geminiErr) {
        console.error('Gemini API error:', geminiErr.message);
        // Do NOT fail the request — fall through with empty medicines
      }
    } else {
      console.warn('No image available for analysis; using empty result');
    }

    let medicines = ocrResult.medicines || [];

    // Filter low-quality medicine names
    medicines = medicines.filter((m) => {
      const name = (m.medicine_name || m.name || '').trim();
      if (name.length < 3) return false;
      const alphaCount = (name.match(/[a-zA-Z]/g) || []).length;
      if (alphaCount < name.length * 0.6) return false;
      const lower = name.toLowerCase();
      const noise = ['rx', 'r#x', 'prescription', 'doctor', 'patient', 'date', 'signature', 'cettt', 'alla'];
      if (noise.includes(lower) || noise.some((n) => lower.startsWith(n))) return false;
      return true;
    });

    // ── Step 3: Map to Prescription.extractedData schema ──────────────────
    const extractedData = {
      doctorName: ocrResult.doctor_name || null,
      registrationNo: ocrResult.registration_no || null,
      hospitalName: ocrResult.hospital_name || null,
      doctorAddress: ocrResult.doctor_address || null,
      date: new Date(),
      medicines: medicines.map((m) => ({
        name:      m.medicine_name || m.name || 'Unknown',
        dosage:    m.strength || m.dosage || '',
        frequency: m.dosage || '',
        duration:  m.duration || '',
        quantity:  m.quantity || 1,
        brandName:         m.brand_name || null,
        drugClass:         m.drug_class || null,
        medicineCategory:  m.medicine_category || null,
        prescriptionType:  m.prescription_type || 'Prescription',
        form:              m.form || 'tablet',
        strength:          m.strength || null,
      })),
      signaturePresent: Boolean(ocrResult.signature_present),
      stampPresent: Boolean(ocrResult.stamp_present),
      rawOcrText: ocrResult.raw_text || '',
    };

    const validation = evaluatePrescriptionValidity(ocrResult, medicines);

    // ── Step 4: Save to MongoDB ────────────────────────────────────────────
    prescription.extractedData    = extractedData;
    prescription.confidenceScore  = ocrResult.confidence_score || 0;
    prescription.validationStatus = validation.validationStatus;
    prescription.validated = validation.validationStatus === 'validated';

    if (extractedData.date) {
      const expiryDate = new Date(extractedData.date);
      expiryDate.setMonth(expiryDate.getMonth() + 6);
      prescription.expiresAt = expiryDate;
    }
    await prescription.save();

    // ── Step 5: Auto-fill user's cart ─────────────────────────────────────
    let cartResult = { added: [], notFound: [] };
    if (medicines.length > 0 && validation.canProceedToNextStep) {
      cartResult = await autoFillCart(req.user.id, medicines);
      console.log(`Cart auto-fill: added=${cartResult.added.length}, notFound=${cartResult.notFound.length}`);
    } else if (!validation.canProceedToNextStep) {
      console.log(`Prescription ${prescription._id} requires pharmacist review before cart auto-fill.`);
    }

    // ── Step 6: Log analysis result (no-op — cart auto-fill already handled above) ──
    // Previously attempted fire-and-forget to chat endpoint but used wrong body format.
    // Cart was already filled in Step 5 — no additional notification needed here.

    return res.status(200).json({
      success: true,
      data: {
        prescriptionId: prescription._id,
        extractedData: prescription.extractedData,
        rawOcrText: ocrResult.raw_text || '',
        confidenceScore: prescription.confidenceScore,
        validationStatus: prescription.validationStatus,
        validation,
        expiresAt: prescription.expiresAt,
        cartAutoFill: cartResult,
        message: !validation.canProceedToNextStep
          ? 'Prescription analyzed. Manual pharmacist approval is required before ordering.'
          : medicines.length > 0
          ? `Prescription analyzed. ${medicines.length} medicine(s) found. ${cartResult.added.length} added to cart.`
          : 'Prescription analyzed but no medicines could be extracted. Please review manually.',
      },
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: { message: 'Error analyzing prescription', details: error.message },
    });
  }
};

// Prompt 35: Get Prescription Validation
const getPrescriptionValidation = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id)
      .populate('validatedBy', 'name email role');

    if (!prescription) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Prescription not found',
          code: 'NOT_FOUND'
        }
      });
    }

    // Check if prescription belongs to current user
    if (prescription.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    res.status(200).json({
      success: true,
      data: {
        validationStatus: prescription.validationStatus,
        validated: prescription.validated,
        confidenceScore: prescription.confidenceScore,
        extractedData: prescription.extractedData,
        validatedBy: prescription.validatedBy,
        rejectionReason: prescription.rejectionReason,
        isExpired: prescription.isExpired,
        expiresAt: prescription.expiresAt
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        message: 'Error fetching validation status',
        details: error.message
      }
    });
  }
};

// Prompt 35: Delete Prescription
const deletePrescription = async (req, res) => {
  try {
    const prescription = await Prescription.findById(req.params.id);

    if (!prescription) {
      return res.status(404).json({
        success: false,
        error: {
          message: 'Prescription not found',
          code: 'NOT_FOUND'
        }
      });
    }

    // Check if prescription belongs to current user
    if (prescription.userId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: {
          message: 'Access denied',
          code: 'FORBIDDEN'
        }
      });
    }

    // Check if prescription is associated with any approved orders
    const associatedOrders = await Order.find({
      prescriptionId: prescription._id,
      status: { $in: ['approved', 'preparing', 'dispatched', 'delivered'] }
    });

    if (associatedOrders.length > 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Cannot delete prescription associated with approved orders',
          code: 'HAS_ACTIVE_ORDERS'
        }
      });
    }

    // Soft delete by setting isActive to false
    prescription.isActive = false;
    await prescription.save();

    res.status(200).json({
      success: true,
      data: {
        message: 'Prescription deleted successfully'
      }
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      error: {
        message: 'Error deleting prescription',
        details: error.message
      }
    });
  }
};

module.exports = {
  uploadPrescription,
  getMyPrescriptions,
  getPrescriptionById,
  analyzePrescription,
  getPrescriptionValidation,
  deletePrescription
};
