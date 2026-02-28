import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, CheckCircle2, AlertTriangle, Clock } from 'lucide-react';
import { feedbackService } from '../../services/feedback.service';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Tabs } from '../../components/ui/Tabs';
import { Spinner } from '../../components/ui/Spinner';
import { EmptyState } from '../../components/ui/EmptyState';
import { formatDate } from '../../utils/format';
import toast from 'react-hot-toast';

const feelings = [
  { value: 'better', label: 'Better', emoji: '😊' },
  { value: 'same', label: 'Same', emoji: '😐' },
  { value: 'worse', label: 'Worse', emoji: '😞' },
];

const sideEffects = [
  'Nausea',
  'Drowsiness',
  'Headache',
  'Rash',
  'Stomach upset',
  'None',
];

export default function FeedbackPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState('pending');
  const [feedbackStates, setFeedbackStates] = useState({});

  // Fetch pending feedback
  const { data: pending, isLoading } = useQuery({
    queryKey: ['feedback-pending'],
    queryFn: feedbackService.getPending,
  });

  // Fetch history
  const { data: history } = useQuery({
    queryKey: ['feedback-history'],
    queryFn: feedbackService.getHistory,
  });

  // Submit feedback mutation
  const submitMutation = useMutation({
    mutationFn: feedbackService.submitMedicineFeedback,
    onSuccess: () => {
      queryClient.invalidateQueries(['feedback-pending']);
      queryClient.invalidateQueries(['feedback-history']);
      toast.success('Feedback submitted successfully');
    },
  });

  const tabs = [
    { id: 'pending', label: 'Pending', icon: Clock },
    { id: 'history', label: 'History', icon: CheckCircle2 },
  ];

  const pendingList = Array.isArray(pending?.data?.pendingFeedback)
    ? pending.data.pendingFeedback
    : Array.isArray(pending?.pendingFeedback)
      ? pending.pendingFeedback
      : [];
  const historyList = Array.isArray(history?.data?.feedbacks)
    ? history.data.feedbacks
    : Array.isArray(history?.feedbacks)
      ? history.feedbacks
      : [];

  const getFeedbackState = (id) => {
    return feedbackStates[id] || {
      feeling: null,
      sideEffects: [],
      notes: '',
    };
  };

  const updateFeedbackState = (id, updates) => {
    setFeedbackStates((prev) => ({
      ...prev,
      [id]: { ...getFeedbackState(id), ...updates },
    }));
  };

  const handleFeelingSelect = (itemId, feeling) => {
    updateFeedbackState(itemId, { feeling });
  };

  const handleSideEffectToggle = (itemId, effect) => {
    const state = getFeedbackState(itemId);
    const sideEffects = state.sideEffects.includes(effect)
      ? state.sideEffects.filter((e) => e !== effect)
      : effect === 'None'
      ? ['None']
      : [...state.sideEffects.filter((e) => e !== 'None'), effect];

    updateFeedbackState(itemId, { sideEffects });
  };

  const handleSubmit = async (item) => {
    const state = getFeedbackState(item._id);

    if (!state.feeling) {
      toast.error('Please select how you are feeling');
      return;
    }

    if (state.sideEffects.length === 0) {
      toast.error('Please select side effects or "None"');
      return;
    }

    try {
      // Submit main feedback
      await submitMutation.mutateAsync({
        orderId: item.order?._id || item.orderId,
        medicineId: item.medicine?._id || item.medicineId,
        feeling: state.feeling,
        sideEffects: state.sideEffects,
        notes: state.notes,
      });

      // If side effects reported, notify pharmacist
      if (!state.sideEffects.includes('None')) {
        await feedbackService.submitSideEffects({
          orderId: item.order?._id || item.orderId,
          medicineId: item.medicine?._id || item.medicineId,
          sideEffects: state.sideEffects,
          notes: state.notes,
        });
      }

      // Clear state
      setFeedbackStates((prev) => {
        const newState = { ...prev };
        delete newState[item._id];
        return newState;
      });
    } catch (error) {
      console.error(error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8">
      <h1 className="mb-6 font-['Fraunces'] text-3xl font-bold text-brand.blue border-b-4 border-brand.green pb-4">
        Medication Feedback
      </h1>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      <div className="mt-6">
        {/* PENDING TAB */}
        {activeTab === 'pending' && (
          <div className="space-y-6">
            {pendingList.length === 0 ? (
              <EmptyState
                icon={MessageCircle}
                title="No pending feedback"
                message="You don't have any medications to provide feedback for at the moment."
              />
            ) : (
              pendingList.map((item) => {
                const state = getFeedbackState(item._id);
                const hasSideEffects = state.sideEffects.length > 0 && !state.sideEffects.includes('None');

                return (
                  <Card key={item._id} className="p-5">
                    <div className="space-y-4">
                      {/* Medicine Info */}
                      <div>
                        <h3 className="font-semibold text-gray-900">
                          {item.medicine?.name || item.medicineName}
                        </h3>
                        <p className="text-sm text-gray-600">
                          Order: #{item.order?._id?.slice(-8) || item.orderId?.slice(-8)}
                        </p>
                      </div>

                      {/* Feeling Selector */}
                      <div>
                        <p className="mb-3 font-medium text-gray-900">
                          How are you feeling?
                        </p>
                        <div className="flex gap-3">
                          {feelings.map((feeling) => (
                            <button
                              key={feeling.value}
                              onClick={() => handleFeelingSelect(item._id, feeling.value)}
                              className={`flex-1 rounded-xl border-2 p-4 text-center transition-all ${
                                state.feeling === feeling.value
                                  ? 'border-brand-blue bg-brand-blue/5'
                                  : 'border-gray-200 hover:border-gray-300'
                              }`}
                            >
                              <div className="text-3xl">{feeling.emoji}</div>
                              <p className="mt-1 text-sm font-medium text-gray-700">
                                {feeling.label}
                              </p>
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Side Effects */}
                      <div>
                        <p className="mb-3 font-medium text-gray-900">
                          Any side effects?
                        </p>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {sideEffects.map((effect) => (
                            <label
                              key={effect}
                              className={`flex items-center gap-2 rounded-lg border p-3 cursor-pointer transition-all ${
                                state.sideEffects.includes(effect)
                                  ? 'border-brand-blue bg-brand-blue/5'
                                  : 'border-gray-200 hover:border-gray-300'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={state.sideEffects.includes(effect)}
                                onChange={() => handleSideEffectToggle(item._id, effect)}
                                className="h-4 w-4 rounded border-gray-300 text-brand-blue focus:ring-brand-blue"
                              />
                              <span className="text-sm font-medium text-gray-700">
                                {effect}
                              </span>
                            </label>
                          ))}
                        </div>
                      </div>

                      {/* Warning for side effects */}
                      {hasSideEffects && (
                        <div className="rounded-lg border border-yellow-200 bg-yellow-50 p-3">
                          <div className="flex items-start gap-2">
                            <AlertTriangle className="h-5 w-5 flex-shrink-0 text-yellow-600" />
                            <p className="text-sm text-yellow-800">
                              We'll notify our pharmacist about these side effects. They may contact you for follow-up.
                            </p>
                          </div>
                        </div>
                      )}

                      {/* Optional Notes */}
                      <div>
                        <label className="mb-2 block text-sm font-medium text-gray-700">
                          Additional notes (optional)
                        </label>
                        <textarea
                          value={state.notes}
                          onChange={(e) => updateFeedbackState(item._id, { notes: e.target.value })}
                          rows={3}
                          placeholder="Tell us more about your experience..."
                          className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-brand-blue focus:outline-none"
                        />
                      </div>

                      {/* Submit Button */}
                      <Button
                        variant="primary"
                        onClick={() => handleSubmit(item)}
                        loading={submitMutation.isPending}
                        disabled={!state.feeling || state.sideEffects.length === 0}
                      >
                        Submit Feedback
                      </Button>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        )}

        {/* HISTORY TAB */}
        {activeTab === 'history' && (
          <div className="space-y-4">
            {historyList.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No feedback history"
                message="Your feedback history will appear here once you start submitting feedback."
              />
            ) : (
              historyList.map((item) => (
                <Card key={item._id} className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="font-medium text-gray-900">
                        {item.medicine?.name || item.medicineName}
                      </h3>
                      <p className="text-sm text-gray-600">
                        Submitted on {formatDate(item.createdAt)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        <Badge variant={
                          item.feeling === 'better' ? 'success' :
                          item.feeling === 'worse' ? 'danger' : 'secondary'
                        }>
                          {item.feeling}
                        </Badge>
                        {item.sideEffects && item.sideEffects.map((effect) => (
                          <Badge key={effect} variant="secondary">
                            {effect}
                          </Badge>
                        ))}
                      </div>
                      {item.notes && (
                        <p className="mt-2 text-sm text-gray-600">{item.notes}</p>
                      )}
                    </div>
                    <CheckCircle2 className="h-5 w-5 text-green-500" />
                  </div>
                </Card>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

