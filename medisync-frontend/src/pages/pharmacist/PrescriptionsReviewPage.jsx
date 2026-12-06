import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  CheckCircle,
  XCircle,
  ExternalLink,
  Calendar,
  User,
  AlertCircle,
} from 'lucide-react';
import { pharmacistService } from '../../services/pharmacist.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { Modal } from '../../components/ui/Modal';
import { Table } from '../../components/ui/Table';
import { formatDate } from '../../utils/format';
import { UPLOADS_BASE } from '../../lib/constants';
import toast from 'react-hot-toast';
import { useForm } from 'react-hook-form';

export default function PrescriptionsReviewPage() {
  const queryClient = useQueryClient();
  const [viewModalOpen, setViewModalOpen] = useState(false);
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedPrescription, setSelectedPrescription] = useState(null);

  const { register, handleSubmit, reset } = useForm({
    defaultValues: {
      reason: '',
      notes: '',
    },
  });

  // Fetch pending prescriptions
  const { data: prescriptions, isLoading } = useQuery({
    queryKey: ['pharmacist-pending-prescriptions'],
    queryFn: pharmacistService.getPendingPrescriptions,
    refetchInterval: 3000,
    refetchIntervalInBackground: true,
    refetchOnMount: true,
    refetchOnWindowFocus: true,
    staleTime: 0,
  });

  // Validate mutation
  const validateMutation = useMutation({
    mutationFn: ({ prescriptionId, notes }) =>
      pharmacistService.validatePrescription(prescriptionId, { validated: true, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-pending-prescriptions']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      toast.success('Prescription validated successfully');
    },
    onError: (error) => {
      toast.error(error?.response?.data?.error?.message || error?.message || 'Failed to validate prescription');
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: ({ prescriptionId, reason, notes }) =>
      pharmacistService.rejectPrescription(prescriptionId, { validated: false, reason, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries(['pharmacist-pending-prescriptions']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      toast.success('Prescription rejected');
      setRejectModalOpen(false);
      setSelectedPrescription(null);
      reset();
    },
    onError: (error) => {
      toast.error(error?.response?.data?.error?.message || error?.message || 'Failed to reject prescription');
    },
  });

  const prescriptionsList = Array.isArray(prescriptions?.prescriptions) ? prescriptions.prescriptions : [];

  const handleView = (prescription) => {
    setSelectedPrescription(prescription);
    setViewModalOpen(true);
  };

  const handleValidate = (prescriptionId) => {
    validateMutation.mutate({ prescriptionId, notes: '' });
  };

  const handleReject = (prescription) => {
    setSelectedPrescription(prescription);
    setRejectModalOpen(true);
  };

  const onRejectSubmit = (data) => {
    if (!selectedPrescription) return;
    rejectMutation.mutate({
      prescriptionId: selectedPrescription._id,
      reason: data.reason,
      notes: data.notes,
    });
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">
          Prescriptions Review
        </h1>
        <p className="mt-1 text-sm text-gray-600">
          Validate incoming prescription uploads
        </p>
      </div>

      {prescriptionsList.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No pending prescriptions"
          message="All prescriptions have been reviewed."
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {prescriptionsList.map((prescription) => {
            const extractedData = Array.isArray(prescription.extractedData)
              ? prescription.extractedData
              : (prescription.extractedData?.medicines || []);
            const confidenceRaw = Number(
              prescription.confidenceScore ?? prescription.confidence ?? 0
            );
            const confidence = confidenceRaw > 1 ? confidenceRaw / 100 : confidenceRaw;
            const doctorName = prescription.extractedData?.doctorName || prescription.doctorName;

            return (
              <Card key={prescription._id} className="overflow-hidden">
                {/* Prescription Image Preview */}
                <div className="relative bg-gray-100">
                  <img
                    src={(prescription.fileUrl || prescription.filePath)?.startsWith('http')
                      ? (prescription.fileUrl || prescription.filePath)
                      : `${UPLOADS_BASE}${prescription.fileUrl || prescription.filePath}`}
                    alt="Prescription"
                    className="h-48 w-full object-contain"
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="200" height="200" viewBox="0 0 24 24"%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dy=".3em" fill="%23999"%3E📄%3C/text%3E%3C/svg%3E';
                    }}
                  />
                  <button
                    onClick={() => handleView(prescription)}
                    className="absolute right-2 top-2 rounded-lg bg-white/90 p-2 shadow-md hover:bg-white"
                  >
                    <ExternalLink className="h-4 w-4 text-gray-700" />
                  </button>
                </div>

                {/* Prescription Details */}
                <div className="p-4">
                  <div className="space-y-3">
                    {/* Patient Info */}
                    <div className="flex items-start gap-2 text-sm">
                      <User className="h-4 w-4 flex-shrink-0 text-gray-500 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-gray-900 truncate">
                          {prescription.userId?.name || 'Unknown Patient'}
                        </p>
                        <p className="text-xs text-gray-600">
                          {prescription.userId?.phone || 'No phone'}
                        </p>
                      </div>
                    </div>

                    {/* Date */}
                    <div className="flex items-center gap-2 text-sm text-gray-600">
                      <Calendar className="h-4 w-4" />
                      <span>Uploaded {formatDate(prescription.uploadedAt || prescription.createdAt)}</span>
                    </div>

                    {/* Doctor */}
                    {doctorName && (
                      <div className="text-sm">
                        <span className="text-gray-600">Dr. </span>
                        <span className="font-medium text-gray-900">
                          {doctorName}
                        </span>
                      </div>
                    )}

                    {/* Confidence Bar */}
                    <div>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-gray-600">AI Confidence</span>
                        <span
                          className={`font-medium ${
                            confidence >= 0.8
                              ? 'text-green-600'
                              : confidence >= 0.6
                              ? 'text-yellow-600'
                              : 'text-red-600'
                          }`}
                        >
                          {Math.round(confidence * 100)}%
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                        <div
                          className={`h-full ${
                            confidence >= 0.8
                              ? 'bg-green-500'
                              : confidence >= 0.6
                              ? 'bg-yellow-500'
                              : 'bg-red-500'
                          }`}
                          style={{ width: `${confidence * 100}%` }}
                        />
                      </div>
                    </div>

                    {/* Extracted Medicines Count */}
                    {extractedData.length > 0 && (
                      <div className="rounded-lg bg-blue-50 px-3 py-2">
                        <p className="text-sm text-blue-800">
                          <FileText className="mr-1 inline h-4 w-4" />
                          {extractedData.length} medicine{extractedData.length !== 1 ? 's' : ''} detected
                        </p>
                      </div>
                    )}

                    {/* Warning for low confidence */}
                    {confidence < 0.6 && (
                      <div className="rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2">
                        <div className="flex items-start gap-2">
                          <AlertCircle className="h-4 w-4 flex-shrink-0 text-yellow-600 mt-0.5" />
                          <p className="text-xs text-yellow-800">
                            Low confidence - manual review recommended
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex gap-2 pt-2">
                      <Button
                        variant="primary"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleValidate(prescription._id)}
                        loading={validateMutation.isPending}
                        icon={CheckCircle}
                      >
                        Validate
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        className="flex-1"
                        onClick={() => handleReject(prescription)}
                        icon={XCircle}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* View Modal */}
      <Modal
        isOpen={viewModalOpen}
        onClose={() => {
          setViewModalOpen(false);
          setSelectedPrescription(null);
        }}
        title="Prescription Details"
        size="lg"
      >
        {selectedPrescription && (
          <div className="space-y-6">
            {/* Full Size Image */}
            <div className="overflow-hidden rounded-lg border bg-gray-100">
              <img
                src={(selectedPrescription.fileUrl || selectedPrescription.filePath)?.startsWith('http')
                  ? (selectedPrescription.fileUrl || selectedPrescription.filePath)
                  : `${UPLOADS_BASE}${selectedPrescription.fileUrl || selectedPrescription.filePath}`}
                alt="Prescription"
                className="w-full object-contain max-h-[600px]"
                onError={(e) => {
                  e.target.onerror = null;
                  e.target.src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 24 24"%3E%3Ctext x="50%25" y="50%25" text-anchor="middle" dy=".3em" fill="%23999" font-size="48"%3E📄%3C/text%3E%3C/svg%3E';
                }}
              />
            </div>

            {/* Patient Info */}
            <div>
              <h4 className="mb-3 font-semibold text-gray-900">Patient Information</h4>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <div>
                  <span className="text-gray-600">Name:</span>
                  <p className="font-medium text-gray-900">
                    {selectedPrescription.userId?.name || 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-gray-600">Phone:</span>
                  <p className="font-medium text-gray-900">
                    {selectedPrescription.userId?.phone || 'N/A'}
                  </p>
                </div>
                <div>
                  <span className="text-gray-600">Upload Date:</span>
                  <p className="font-medium text-gray-900">
                    {formatDate(selectedPrescription.uploadedAt || selectedPrescription.createdAt)}
                  </p>
                </div>
                {(selectedPrescription.extractedData?.doctorName || selectedPrescription.doctorName) && (
                  <div>
                    <span className="text-gray-600">Doctor:</span>
                    <p className="font-medium text-gray-900">
                      Dr. {selectedPrescription.extractedData?.doctorName || selectedPrescription.doctorName}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Extracted Data */}
            {(() => {
              const extractedMedicines = Array.isArray(selectedPrescription.extractedData)
                ? selectedPrescription.extractedData
                : (selectedPrescription.extractedData?.medicines || []);

              if (extractedMedicines.length === 0) return null;

              return (
              <div>
                <h4 className="mb-3 font-semibold text-gray-900">
                  Extracted Medications
                </h4>
                <Table
                  columns={[
                    { key: 'medicine', label: 'Medicine' },
                    { key: 'dosage', label: 'Dosage' },
                    { key: 'duration', label: 'Duration' },
                  ]}
                  data={extractedMedicines.map((item) => ({
                    medicine: item.medicine || item.name || 'Unknown',
                    dosage: item.dosage || 'N/A',
                    duration: item.duration || 'N/A',
                  }))}
                />
              </div>
              );
            })()}

            {/* Actions */}
            <div className="flex gap-3">
              <Button
                variant="primary"
                className="flex-1"
                onClick={() => {
                  handleValidate(selectedPrescription._id);
                  setViewModalOpen(false);
                  setSelectedPrescription(null);
                }}
                loading={validateMutation.isPending}
                icon={CheckCircle}
              >
                Validate Prescription
              </Button>
              <Button
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  setViewModalOpen(false);
                  handleReject(selectedPrescription);
                }}
              >
                Reject
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Reject Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => {
          setRejectModalOpen(false);
          setSelectedPrescription(null);
          reset();
        }}
        title="Reject Prescription"
      >
        <form onSubmit={handleSubmit(onRejectSubmit)} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Rejection Reason *
            </label>
            <select
              {...register('reason', { required: true })}
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
            >
              <option value="">Select a reason...</option>
              <option value="Invalid prescription">Invalid prescription</option>
              <option value="Expired prescription">Expired prescription</option>
              <option value="Illegible handwriting">Illegible handwriting</option>
              <option value="Missing information">Missing information</option>
              <option value="Unverified doctor">Unverified doctor</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-gray-700">
              Additional Notes
            </label>
            <textarea
              {...register('notes')}
              rows={4}
              placeholder="Provide detailed explanation..."
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
            />
          </div>

          <div className="flex gap-3">
            <Button
              type="button"
              variant="secondary"
              className="flex-1"
              onClick={() => {
                setRejectModalOpen(false);
                setSelectedPrescription(null);
                reset();
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="danger"
              className="flex-1"
              loading={rejectMutation.isPending}
            >
              Confirm Rejection
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

