/**
 * Cloudinary configuration utility
 * Used for prescription image uploads so they're accessible via public URL.
 */
const { v2: cloudinary } = require('cloudinary');

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

/**
 * Upload a file buffer (from multer memoryStorage) or file path to Cloudinary.
 * @param {string|Buffer} source - Absolute file path OR Buffer (from multer memoryStorage)
 * @param {object} options - Cloudinary upload options
 * @returns {Promise<object>} - Cloudinary upload result with { secure_url, public_id, ... }
 */
const uploadToCloudinary = (source, options = {}) => {
  return new Promise((resolve, reject) => {
    const opts = {
      folder: options.folder || 'klugmed/prescriptions',
      resource_type: options.resource_type || 'auto',
      ...options,
    };

    if (Buffer.isBuffer(source)) {
      // Upload from memory buffer (multer memoryStorage)
      const stream = cloudinary.uploader.upload_stream(opts, (error, result) => {
        if (error) return reject(error);
        resolve(result);
      });
      stream.end(source);
    } else {
      // Upload from disk file path
      cloudinary.uploader.upload(source, opts, (error, result) => {
        if (error) return reject(error);
        resolve(result);
      });
    }
  });
};

/**
 * Delete a file from Cloudinary by public_id.
 */
const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return null;
  try {
    return await cloudinary.uploader.destroy(publicId);
  } catch (err) {
    console.error('Cloudinary delete error:', err.message);
    return null;
  }
};

module.exports = { cloudinary, uploadToCloudinary, deleteFromCloudinary };
