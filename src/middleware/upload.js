const multer = require('multer');
const path = require('path');
const fs = require('fs');

// Ensure upload directory exists
const uploadDir = 'uploads/prescriptions';
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Configure storage
const storage = multer.diskStorage({
  destination: function(req, file, cb) {
    cb(null, uploadDir);
  },
  filename: function(req, file, cb) {
    // Generate unique filename: userId_timestamp_originalname
    const userId = req.user ? req.user.id : 'anonymous';
    const timestamp = Date.now();
    const ext = path.extname(file.originalname);
    const basename = path.basename(file.originalname, ext);
    const uniqueFilename = `${userId}_${timestamp}_${basename}${ext}`;
    cb(null, uniqueFilename);
  }
});

// File filter to accept only images and PDFs
const fileFilter = (req, file, cb) => {
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
  
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error(`Invalid file type: ${file.mimetype}. Only JPG, JPEG, PNG, WEBP, and PDF files are allowed.`), false);
  }
};

// Configure multer
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 50 * 1024 * 1024 // 50MB limit
  },
  fileFilter: fileFilter
});

// Error handling middleware for multer errors
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({
        success: false,
        error: {
          message: 'File size too large. Maximum size is 50MB.',
          code: 'FILE_TOO_LARGE'
        }
      });
    }
    return res.status(400).json({
      success: false,
      error: {
        message: err.message,
        code: 'UPLOAD_ERROR'
      }
    });
  } else if (err) {
    return res.status(400).json({
      success: false,
      error: {
        message: err.message,
        code: 'INVALID_FILE'
      }
    });
  }
  next();
};

// Wrapper to handle multer errors properly
const uploadPrescriptionWrapper = (req, res, next) => {
  upload.single('prescription')(req, res, (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          return res.status(400).json({
            success: false,
            error: {
              message: 'File size too large. Maximum size is 50MB.',
              code: 'FILE_TOO_LARGE'
            }
          });
        }
        return res.status(400).json({
          success: false,
          error: {
            message: err.message,
            code: 'UPLOAD_ERROR'
          }
        });
      } else if (err.message) {
        // Custom file filter error
        return res.status(400).json({
          success: false,
          error: {
            message: err.message,
            code: 'INVALID_FILE'
          }
        });
      }
    }
    next();
  });
};

module.exports = {
  upload,
  uploadPrescription: uploadPrescriptionWrapper,
  handleMulterError
};
