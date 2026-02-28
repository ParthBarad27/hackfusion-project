import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Upload, FileText, Eye, Trash2, Activity, Calendar, User as UserIcon
} from 'lucide-react';
import { prescriptionService } from '../../services/prescription.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { FileUpload } from '../../components/ui/FileUpload';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Spinner } from '../../components/ui/Spinner';
import { Table } from '../../components/ui/Table';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDate } from '../../utils/format';
import toast from 'react-hot-toast';
import { UPLOADS_BASE } from '../../lib/constants';

const statusBadgeMap = {
  pending: 'warning',
  analyzed: 'success',
  verified: 'success',
  rejected: 'danger',
};

export default function PrescriptionsPage() {
  const queryClient = useQueryClient();
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [analyzeModalOpen, setAnalyzeModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState(null);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [analyzingId, setAnalyzingId] = useState(null);

  // Fetch prescriptions
  const { data: prescriptions, isLoading } = useQuery({
    queryKey: ['prescriptions'],
    queryFn: prescriptionService.list,
  });

  // Upload mutation
  const uploadMutation = useMutation({
    mutationFn: prescriptionService.upload,
    onSuccess: () => {
      queryClient.invalidateQueries(['prescriptions']);
      setUploadModalOpen(false);
      setUploadedFile(null);
      toast.success('Prescription uploaded successfully');
    },
    onError: () => {
      toast.error('Failed to upload prescription');
    },
  });

  // Analyze mutation
  const analyzeMutation = useMutation({
    mutationFn: prescriptionService.analyze,
    onSuccess: (data) => {
      queryClient.invalidateQueries(['prescriptions']);
      setSelectedPrescription(data);
      setAnalyzingId(null);
      setAnalyzeModalOpen(true);
      toast.success('Analysis complete');
    },
    onError: () => {
      setAnalyzingId(null);
      toast.error('Failed to analyze prescription');
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: prescriptionService.delete,
    onSuccess: () => {
      queryClient.invalidateQueries(['prescriptions']);
      setDeleteConfirmOpen(false);
      setSelectedPrescription(null);
      toast.success('Prescription deleted');
    },
  });

  const handleFileSelect = (file) => {
    // Handle both single file and array
    if (file) {
      setUploadedFile(Array.isArray(file) ? file[0] : file);
    }
  };

  const handleUpload = () => {
    if (!uploadedFile) {
      toast.error('Please select a file');
      return;
    }
    
    // Validate file is not empty
    if (uploadedFile.size === 0) {
      toast.error('File is empty. Please select a valid prescription image or PDF.');
      setUploadedFile(null);
      return;
    }
    
    // Validate file type
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf', 'image/webp'];
    if (!validTypes.includes(uploadedFile.type)) {
      toast.error('Invalid file type. Please upload JPG, PNG, WEBP, or PDF.');
      setUploadedFile(null);
      return;
    }
    
    const formData = new FormData();
    formData.append('prescription', uploadedFile);
    uploadMutation.mutate(formData);
  };

  const handleView = (prescription) => {
    setSelectedPrescription(prescription);
    setViewModalOpen(true);
  };

  const handleAnalyze = (id) => {
    setAnalyzingId(id);
    analyzeMutation.mutate(id);
  };

  const handleDelete = (prescription) => {
    setSelectedPrescription(prescription);
    setDeleteConfirmOpen(true);
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  const prescriptionsList = Array.isArray(prescriptions?.data) ? prescriptions.data : Array.isArray(prescriptions) ? prescriptions : [];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">
          My Prescriptions
        </h1>
        <Button
          variant="primary"
          icon={Upload}
          onClick={() => setUploadModalOpen(true)}
        >
          Upload Prescription
        </Button>
      </div>

      {prescriptionsList.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No prescriptions uploaded"
          message="Upload your prescriptions to get them analyzed and validated by our AI system."
          action={{
            label: 'Upload Prescription',
            onClick: () => setUploadModalOpen(true),
          }}
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {prescriptionsList.map((prescription) => (
            <Card key={prescription._id} hoverable className="p-4">
              {/* Thumbnail */}
              <div className="mb-3 aspect-video overflow-hidden rounded-lg bg-gray-100">
                {prescription.fileUrl ? (
                  <img
                    src={prescription.fileUrl.startsWith('http') ? prescription.fileUrl : `${UPLOADS_BASE}${prescription.fileUrl}`}
                    alt="Prescription"
                    className="h-full w-full object-cover"
                    onError={(e) => { e.target.style.display='none'; }}
                  />
                ) : (
                  <div className="flex h-full items-center justify-center">
                    <FileText className="h-12 w-12 text-gray-300" />
                  </div>
                )}
              </div>

              {/* Analyze Button */}
              <button
                onClick={() => handleAnalyze(prescription._id)}
                disabled={analyzingId === prescription._id || prescription.status === 'analyzed'}
                className="w-full mb-3 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-400 text-white rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors duration-200"
              >
                <Activity className="h-4 w-4" />
                {analyzingId === prescription._id ? 'Analyzing...' : 'Analyze Prescription'}
              </button>

              {/* Info */}
              <div className="space-y-2">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    {prescription.doctorName && (
                      <div className="flex items-center gap-1 text-sm text-gray-600">
                        <UserIcon className="h-3 w-3" />
                        <span>{prescription.doctorName}</span>
                      </div>
                    )}
                    <div className="flex items-center gap-1 text-xs text-gray-500">
                      <Calendar className="h-3 w-3" />
                      <span>{formatDate(prescription.createdAt)}</span>
                    </div>
                  </div>
                  <Badge variant={statusBadgeMap[prescription.status] || 'secondary'}>
                    {prescription.status}
                  </Badge>
                </div>

                {/* Confidence Bar */}
                {prescription.confidence && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="text-gray-600">Confidence</span>
                      <span className="font-medium text-green-600">
                        {Math.round(prescription.confidence * 100)}%
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-200">
                      <div
                        className="h-full bg-green-500"
                        style={{ width: `${prescription.confidence * 100}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Actions */}
                <div className="flex gap-2">
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={Eye}
                    onClick={() => handleView(prescription)}
                    className="flex-1"
                  >
                    View
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleDelete(prescription)}
                    className="rounded-lg p-2 text-gray-400 hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Upload Modal */}
      <Modal
        isOpen={uploadModalOpen}
        onClose={() => {
          setUploadModalOpen(false);
          setUploadedFile(null);
        }}
        title="Upload Prescription"
      >
        <div className="space-y-4 p-6">
          <FileUpload
            label="Select prescription image or PDF"
            onFileSelect={handleFileSelect}
            accept="image/*,.pdf"
            maxSizeMB={50}
          />
          {uploadedFile && (
            <p className="text-sm text-gray-600">
              Selected: {uploadedFile.name}
            </p>
          )}
          <div className="flex gap-3">
            <Button
              variant="ghost"
              onClick={() => {
                setUploadModalOpen(false);
                setUploadedFile(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleUpload}
              disabled={!uploadedFile}
              loading={uploadMutation.isPending}
            >
              Upload
            </Button>
          </div>
        </div>
      </Modal>

      {/* View Modal */}
      <Modal
        isOpen={viewModalOpen}
        onClose={() => setViewModalOpen(false)}
        title="Prescription Details"
        size="xl"
      >
        {selectedPrescription && (
          <div className="p-6">
            <div className="mb-4">
              <img
                src={`${UPLOADS_BASE}/${selectedPrescription.fileUrl}`}
                alt="Prescription"
                className="w-full rounded-lg"
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-gray-600">Doctor</p>
                <p className="font-medium">{selectedPrescription.doctorName || 'N/A'}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Date</p>
                <p className="font-medium">{formatDate(selectedPrescription.createdAt)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Status</p>
                <Badge variant={statusBadgeMap[selectedPrescription.status]}>
                  {selectedPrescription.status}
                </Badge>
              </div>
              {selectedPrescription.confidence && (
                <div>
                  <p className="text-sm text-gray-600">Confidence</p>
                  <p className="font-medium text-green-600">
                    {Math.round(selectedPrescription.confidence * 100)}%
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Analyze Results Modal */}
      <Modal
        isOpen={analyzeModalOpen}
        onClose={() => setAnalyzeModalOpen(false)}
        title="Analysis Results"
        size="lg"
      >
        {selectedPrescription && (
          <div className="space-y-4 p-6">
            <div className="rounded-lg bg-green-50 p-4">
              <p className="font-semibold text-green-900">Analysis Complete</p>
            </div>

            {selectedPrescription.extractedData && (
              <div>
                <h3 className="mb-3 font-semibold text-gray-900">Extracted Information</h3>
                <Table
                  columns={[
                    { key: 'field', label: 'Field' },
                    { key: 'value', label: 'Value' },
                  ]}
                  data={Object.entries(selectedPrescription.extractedData).map(([field, value]) => ({
                    field: field.charAt(0).toUpperCase() + field.slice(1),
                    value: value || 'N/A',
                  }))}
                />
              </div>
            )}

            <div className="rounded-lg border border-blue-200 bg-blue-50 p-4">
              <p className="text-sm text-blue-900">
                <strong>Validation Status:</strong> {selectedPrescription.validationStatus || 'Pending'}
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => deleteMutation.mutate(selectedPrescription._id)}
        title="Delete Prescription"
        message="Are you sure you want to delete this prescription? This action cannot be undone."
        confirmLabel="Delete"
        confirmVariant="danger"
      />
    </div>
  );
}

