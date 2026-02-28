import { useState } from 'react';
import { X, Upload, FileText, AlertCircle } from 'lucide-react';
import { Button } from './Button';
import { Modal } from './Modal';
import { toast } from 'react-hot-toast';
import useCartStore from '../../stores/cartStore';

export function PrescriptionUploadModal({ isOpen, onClose, onUpload, medicineName, medicineId }) {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [uploading, setUploading] = useState(false);
  const { setPrescriptionUploaded } = useCartStore();

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!validTypes.includes(file.type)) {
      toast.error('Please upload a valid image (JPG, PNG, WEBP) or PDF file');
      return;
    }

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File size must be less than 5MB');
      return;
    }

    setSelectedFile(file);

    // Create preview for images
    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPreviewUrl(reader.result);
      };
      reader.readAsDataURL(file);
    } else {
      setPreviewUrl(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) {
      toast.error('Please select a file to upload');
      return;
    }

    setUploading(true);
    try {
      // Call the onUpload callback with the file
      
      // Mark prescription as uploaded for this medicine
      if (medicineId) {
        setPrescriptionUploaded(medicineId, true);
      }
      
      await onUpload(selectedFile);
      toast.success('Prescription uploaded successfully!');
      handleClose();
    } catch (error) {
      toast.error('Failed to upload prescription');
      console.error('Upload error:', error);
    } finally {
      setUploading(false);
    }
  };

  const handleClose = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploading(false);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Prescription Required">
      <div className="space-y-4">
        {/* Info Alert */}
        <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-amber-600 flex-shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-amber-900">Prescription Required</p>
            <p className="text-amber-700 mt-1">
              <strong>{medicineName}</strong> requires a valid prescription. Please upload your prescription to proceed.
            </p>
          </div>
        </div>

        {/* File Upload Area */}
        <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-brand.blue transition-colors">
          <input
            type="file"
            id="prescription-file"
            accept="image/jpeg,image/jpg,image/png,image/webp,application/pdf"
            onChange={handleFileSelect}
            className="hidden"
          />
          <label
            htmlFor="prescription-file"
            className="cursor-pointer flex flex-col items-center gap-3"
          >
            <div className="rounded-full bg-brand.blue/10 p-4">
              <Upload className="h-8 w-8 text-brand.blue" />
            </div>
            <div>
              <p className="font-semibold text-gray-900">Upload Prescription</p>
              <p className="text-sm text-gray-500 mt-1">
                Click to browse or drag and drop
              </p>
              <p className="text-xs text-gray-400 mt-1">
                JPG, PNG, WEBP or PDF (max 5MB)
              </p>
            </div>
          </label>
        </div>

        {/* File Preview */}
        {selectedFile && (
          <div className="rounded-lg bg-gray-50 p-4 border border-gray-200">
            <div className="flex items-start gap-3">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt="Prescription preview"
                  className="h-20 w-20 rounded-lg object-cover"
                />
              ) : (
                <div className="h-20 w-20 rounded-lg bg-gray-200 flex items-center justify-center">
                  <FileText className="h-8 w-8 text-gray-500" />
                </div>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900 truncate">{selectedFile.name}</p>
                <p className="text-sm text-gray-500">
                  {(selectedFile.size / 1024).toFixed(2)} KB
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedFile(null);
                  setPreviewUrl(null);
                }}
                className="text-gray-400 hover:text-gray-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex gap-3 pt-2">
          <Button
            variant="secondary"
            fullWidth
            onClick={handleClose}
            disabled={uploading}
          >
            Cancel
          </Button>
          <Button
            variant="primary"
            fullWidth
            onClick={handleUpload}
            disabled={!selectedFile || uploading}
            loading={uploading}
          >
            {uploading ? 'Uploading...' : 'Upload & Add to Cart'}
          </Button>
        </div>

        <p className="text-xs text-gray-500 text-center">
          Your prescription will be verified by our pharmacist before order approval.
        </p>
      </div>
    </Modal>
  );
}
