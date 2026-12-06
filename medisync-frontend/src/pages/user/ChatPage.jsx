import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, Link } from 'react-router-dom';
import {
  Bot,
  Send,
  Plus,
  Pill,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Package,
  CreditCard,
  MessageCircle,
  FileText,
  User,
  Mic,
  Upload,
  Save,
  Search,
  Paperclip,
  Image as ImageIcon,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import { chatService } from '../../services/chat.service';
import { prescriptionService } from '../../services/prescription.service';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { FileUpload } from '../../components/ui/FileUpload';
import { Spinner } from '../../components/ui/Spinner';
import { Table } from '../../components/ui/Table';
import { Modal } from '../../components/ui/Modal';
import useAuthStore from '../../stores/authStore';
import useChatStore from '../../stores/chatStore';
import { ChatHistoryPanel } from '../../components/chat/ChatHistoryPanel';
import { formatDate } from '../../utils/format';
import {
  GreetingOptions,
  MedicineSelectOptions,
  MedicineSearchResults,
  QuantitySelector,
  CartReview,
  AddressForm,
  DeliveryOptionSelector,
  PaymentMethodSelector,
  OrderSummary,
  PostOrderActions,
  useOrderFlow,
} from '../../components/chat/ChatOrderFlow';
import {
  isSymptomRelated,
  SymptomPrompt,
  AskAgePrompt,
  AskAllergiesPrompt,
  SymptomProcessing,
  SymptomResults,
  useSymptomFlow,
} from '../../components/chat/ChatSymptomFlow';
import { orderAutomationService } from '../../services/orderAutomation.service';

const isOrderRelatedMessage = (message) => {
  const lowerMessage = message.toLowerCase();
  const orderKeywords = ['order', 'buy', 'medicine', 'prescription', 'medication', 'remedy', 'treatment', 'price', 'cost', 'delivery', 'payment', 'proceed'];
  return orderKeywords.some(keyword => lowerMessage.includes(keyword));
};

const formatMedicineDisplayName = (name = '') => {
  const cleaned = String(name)
    .replace(/\b\d+(?:\.\d+)?\s?(mg|ml|mcg|g)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'Medicine';
};

const MessageTypeRenderer = ({ message, onAction }) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { role } = useAuthStore();

  if (message.type === 'medicine_extraction') {
    return (
      <div className="mt-3 space-y-3 rounded-xl border border-white/30 bg-white/95 backdrop-blur p-4 shadow-lg">
        <div className="flex items-center gap-3 border-b border-gray-200/50 pb-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-brand.green/20 to-brand.greenDark/20">
            <Pill className="h-5 w-5 text-brand.green" />
          </div>
          <p className="font-bold text-gray-900">💊 {t('chat.extractedMedicines')}</p>
        </div>
        
        <Table
          columns={[
            { key: 'name', label: t('chat.medicineCol') },
            { key: 'quantity', label: t('chat.qtyCol') },
            { key: 'dosage', label: t('chat.dosageCol') },
            { key: 'form', label: t('chat.formCol') },
          ]}
          data={message.data?.medicines || []}
        />

        {message.data?.confidence && (
          <div className="rounded-lg bg-gradient-to-r from-green-50 to-green-100/50 p-3 border border-green-200/50">
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-bold text-gray-700">{t('chat.confidenceScore')}</span>
              <span className="font-bold text-green-600">
                {Math.round(message.data.confidence * 100)}%
              </span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/60 border border-green-200/50">
              <div
                className="h-full bg-gradient-to-r from-green-400 to-green-600 transition-all shadow-md"
                style={{ width: `${message.data.confidence * 100}%` }}
              />
            </div>
          </div>
        )}

        {message.data?.alternatives && (
          <div>
            <p className="mb-2 text-sm font-bold text-gray-700">
              🔄 {t('chat.availableAlternatives')}
            </p>
            <div className="flex flex-wrap gap-2">
              {message.data.alternatives.map((alt, idx) => (
                <Badge key={idx} className="bg-purple-100 text-purple-700 border-purple-200">
                  {alt}
                </Badge>
              ))}
            </div>
          </div>
        )}

        <div className="flex gap-2 pt-2">
          <Button
            onClick={() => onAction?.('proceed_safety')}
            className="flex-1 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-gray-900 font-bold shadow-md"
            size="sm"
          >
            ✓ {t('chat.proceedToSafety')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onAction?.('modify')}
            className="border-gray-300"
          >
            ✎ {t('chat.modify')}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onAction?.('cancel')}
            className="border-red-300 text-red-600 hover:bg-red-50"
          >
            ✕ {t('chat.cancelOrder')}
          </Button>
        </div>
      </div>
    );
  }

  if (message.type === 'safety_result') {
    const decision = message.data?.decision || 'PENDING';
    const decisionColors = {
      AUTO_APPROVE: { bg: 'from-green-50 to-green-100', badge: 'bg-green-100 text-green-700 border-green-200', icon: '✓' },
      PENDING_PHARMACIST: { bg: 'from-yellow-50 to-yellow-100', badge: 'bg-yellow-100 text-yellow-700 border-yellow-200', icon: '⏳' },
      REJECTED: { bg: 'from-red-50 to-red-100', badge: 'bg-red-100 text-red-700 border-red-200', icon: '✕' },
    };

    const colorConfig = decisionColors[decision] || decisionColors.PENDING_PHARMACIST;

    return (
      <div className="mt-3 space-y-3 rounded-xl border border-white/30 bg-white/95 backdrop-blur p-4 shadow-lg">
        <div className="flex items-center justify-between border-b border-gray-200/50 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-blue-100 to-blue-200">
              <CheckCircle2 className="h-5 w-5 text-brand.blue" />
            </div>
            <p className="font-bold text-gray-900">🔒 {t('chat.safetyCheckResults')}</p>
          </div>
          <Badge className={`${colorConfig.badge} border font-bold`}>
            {colorConfig.icon} {decision.replace('_', ' ')}
          </Badge>
        </div>

        <div className="space-y-2">
          {message.data?.checks?.map((check, idx) => (
            <div key={idx} className="flex items-center gap-3 p-2.5 rounded-lg bg-white/60 border border-gray-100 hover:bg-gray-50 transition-colors">
              <div className="flex-shrink-0">
                {check.passed ? (
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-green-100">
                    <CheckCircle2 className="h-4 w-4 text-green-600 font-bold" />
                  </div>
                ) : check.warning ? (
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-yellow-100">
                    <AlertTriangle className="h-4 w-4 text-yellow-600 font-bold" />
                  </div>
                ) : (
                  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-red-100">
                    <AlertTriangle className="h-4 w-4 text-red-600 font-bold" />
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <span className="text-sm font-medium text-gray-700">{check.label}:</span>
                <span className="ml-2 text-sm font-bold text-gray-900">{check.value}</span>
              </div>
            </div>
          ))}
        </div>

        {decision === 'PENDING_PHARMACIST' && (
          <div className="rounded-lg bg-gradient-to-r from-yellow-50 to-yellow-100/50 p-3 border border-yellow-200/50">
            <p className="text-sm font-bold text-yellow-900">⏳ {t('chat.pharmacistReview')}</p>
          </div>
        )}

        {decision === 'REJECTED' && message.data?.prescriptionRequired && (
          <div className="space-y-3 rounded-lg bg-gradient-to-r from-red-50 to-red-100/50 p-3 border border-red-200/50">
            <p className="text-sm font-bold text-red-700">
              📝 {t('chat.prescriptionRequired')}
            </p>
            <FileUpload label={t('chat.uploadPrescription')} onFileSelect={() => {}} />
          </div>
        )}
      </div>
    );
  }

  if (message.type === 'order_summary') {
    const { items, pricing, schedule, orderId } = message.data || {};

    return (
      <div className="mt-3 space-y-4 rounded-xl border border-white/30 bg-white/95 backdrop-blur p-4 shadow-lg">
        <div className="flex flex-col gap-2 border-b border-gray-200/50 pb-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-gradient-to-br from-purple-100 to-pink-100">
              <Package className="h-5 w-5 text-purple-600" />
            </div>
            <p className="font-bold text-gray-900">🛒 {t('chat.orderSummary')}</p>
          </div>
          <p className="text-xs text-gray-600 pl-11">
            Total Items: <span className="font-bold text-brand.blue">{items?.length || 0}</span>
          </p>
        </div>

        {items && (
          <div className="space-y-1">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between p-2.5 rounded-lg bg-white/60 border border-gray-100 hover:shadow-sm transition-all"
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <div className="p-1.5 rounded-lg bg-brand.green/20 flex-shrink-0">
                    <Pill className="h-4 w-4 text-brand.green" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-sm font-bold text-gray-900 block truncate">{item.name}</span>
                    <span className="text-xs text-gray-500">Qty: {item.quantity}</span>
                  </div>
                </div>
                <span className="text-sm font-bold text-black flex-shrink-0 ml-2 whitespace-nowrap">₹{item.total}</span>
              </div>
            ))}
          </div>
        )}

        {pricing && (
          <div className="rounded-lg bg-gradient-to-r from-blue-50 to-blue-100/50 p-3 border border-blue-200/50 space-y-2">
            <p className="text-xs font-bold text-blue-900 uppercase tracking-wider">{t('chat.pricingBreakdown')}</p>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-700">{t('chat.subtotal')}</span>
                <span className="font-bold text-gray-900">₹{pricing.subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-700">{t('chat.gst')}</span>
                <span className="font-bold text-gray-900">₹{pricing.gst}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-700">{t('chat.delivery')}</span>
                <span className="font-bold text-gray-900">₹{pricing.delivery}</span>
              </div>
              <div className="flex justify-between border-t border-blue-200/50 pt-2 font-bold text-lg">
                <span className="text-blue-900">{t('chat.total')}</span>
                <span className="text-black">₹{pricing.total}</span>
              </div>
            </div>
          </div>
        )}

        {schedule && (
          <div className="rounded-lg bg-gradient-to-r from-indigo-50 to-indigo-100/50 p-3 border border-indigo-200/50">
            <p className="mb-2 text-sm font-bold text-indigo-900">
              🕐 Medication Reminders
            </p>
            <div className="flex gap-3 text-xs text-indigo-700 flex-wrap">
              {schedule.morning && (
                <div className="flex items-center gap-1 bg-white/70 px-2.5 py-1.5 rounded-lg font-medium">
                  <span>🌅</span>
                  <span>{schedule.morning}</span>
                </div>
              )}
              {schedule.noon && (
                <div className="flex items-center gap-1 bg-white/70 px-2.5 py-1.5 rounded-lg font-medium">
                  <span>🌞</span>
                  <span>{schedule.noon}</span>
                </div>
              )}
              {schedule.evening && (
                <div className="flex items-center gap-1 bg-white/70 px-2.5 py-1.5 rounded-lg font-medium">
                  <span>🌙</span>
                  <span>{schedule.evening}</span>
                </div>
              )}
            </div>
          </div>
        )}

        {orderId && (
          <Button
            fullWidth
            onClick={() => navigate(`/payments/${orderId}`)}
            className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-bold shadow-md"
          >
            💳 {t('chat.proceedToPayment')}
          </Button>
        )}
      </div>
    );
  }

  if (message.type === 'prescription_required') {
    return (
      <div className="mt-3 space-y-3">
        <p className="text-sm text-gray-900 font-medium">{message.response || message.content}</p>
        <div className="rounded-lg border border-orange-200 bg-gradient-to-r from-orange-50 to-orange-100/50 p-3">
          <FileUpload label={'📸 ' + t('chat.uploadPrescription')} onFileSelect={() => {}} />
        </div>
      </div>
    );
  }

  // Prescription image upload (user message with preview)
  if (message.type === 'prescription_upload') {
    return (
      <div className="space-y-2">
        {message.imagePreview && (
          <img
            src={message.imagePreview}
            alt="Prescription"
            className="max-w-xs max-h-48 rounded-lg border border-gray-200 shadow-sm object-contain"
          />
        )}
        <p className="text-sm text-gray-900 font-medium">{message.content}</p>
      </div>
    );
  }

  // Prescription OCR result (rich formatted)
  if (message.type === 'prescription_ocr_result') {
    const data = message.prescriptionData;
    return (
      <div className="space-y-3 max-w-xl">
        {/* Render markdown-like content with formatting */}
        <div className="prose prose-sm max-w-none text-gray-900">
          {(message.content || '').split('\n').map((line, idx) => {
            const trimmed = line.trim();
            if (!trimmed) return <div key={idx} className="h-1" />;
            if (trimmed.startsWith('## ')) {
              return (
                <h3 key={idx} className="text-base font-bold text-gray-900 mt-2 mb-1 flex items-center gap-2 border-b border-gray-200 pb-1">
                  {trimmed.replace('## ', '')}
                </h3>
              );
            }
            if (trimmed.startsWith('### ✅')) {
              return (
                <h4 key={idx} className="text-sm font-bold text-green-700 mt-3 mb-1 bg-green-50 rounded-lg px-3 py-1.5 border border-green-200">
                  {trimmed.replace('### ', '')}
                </h4>
              );
            }
            if (trimmed.startsWith('### ❌')) {
              return (
                <h4 key={idx} className="text-sm font-bold text-red-700 mt-3 mb-1 bg-red-50 rounded-lg px-3 py-1.5 border border-red-200">
                  {trimmed.replace('### ', '')}
                </h4>
              );
            }
            // Bold text handling
            const parts = trimmed.split(/(\*\*[^*]+\*\*)/g);
            return (
              <p key={idx} className="text-sm leading-relaxed text-gray-800">
                {parts.map((part, pi) => {
                  if (part.startsWith('**') && part.endsWith('**')) {
                    return <strong key={pi} className="font-bold text-gray-900">{part.slice(2, -2)}</strong>;
                  }
                  return <span key={pi}>{part}</span>;
                })}
              </p>
            );
          })}
        </div>

        {/* Disclaimer */}
        <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 mt-2">
          <p className="text-xs text-amber-800 font-medium">⚠️ {t('chat.aiDisclaimer')}</p>
        </div>
      </div>
    );
  }

  // ── Try to detect and render structured JSON responses ──────────────
  const rawContent = message.response || message.content || '';

  // Only attempt JSON parse on completed (non-streaming) assistant messages
  if (!message.streaming && message.role === 'assistant') {
    // Try to extract JSON from the content — it may be raw JSON, embedded in code blocks, or truncated
    let jsonCandidate = rawContent.trim();

    // Remove markdown code block wrapping if present
    const codeBlockMatch = jsonCandidate.match(/```(?:json)?\s*([\s\S]*?)```/);
    if (codeBlockMatch) jsonCandidate = codeBlockMatch[1].trim();

    // Only attempt if it looks like JSON
    if (jsonCandidate.startsWith('{')) {
      // Try to fix truncated JSON (LLM response cut off at 500 tokens)
      let parsed = null;
      try {
        parsed = JSON.parse(jsonCandidate);
      } catch (_) {
        // Try closing open braces/brackets for truncated JSON
        try {
          let fixed = jsonCandidate;
          // Remove trailing incomplete key/value
          fixed = fixed.replace(/,\s*"[^"]*"?\s*:?\s*("?[^"]*)?$/, '');
          fixed = fixed.replace(/,\s*\{[^}]*$/, '');
          // Count unclosed brackets and braces
          const openBraces = (fixed.match(/\{/g) || []).length - (fixed.match(/\}/g) || []).length;
          const openBrackets = (fixed.match(/\[/g) || []).length - (fixed.match(/\]/g) || []).length;
          fixed += ']'.repeat(Math.max(0, openBrackets)) + '}'.repeat(Math.max(0, openBraces));
          parsed = JSON.parse(fixed);
        } catch (_2) {
          // Still failed — not valid JSON
        }
      }

      if (parsed) {
        // Medicine assessment / symptom consultation JSON
        if (parsed.assessment || parsed.medicines || parsed.suggestions) {
        const medicines = parsed.medicines || parsed.suggestions || [];
        return (
          <div className="mt-1 space-y-3 max-w-xl">
            {/* Assessment */}
            {parsed.assessment && (
              <div className="rounded-xl border border-indigo-200 bg-gradient-to-r from-indigo-50 to-purple-50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle2 className="h-5 w-5 text-indigo-600" />
                  <p className="font-bold text-indigo-800 text-sm">🩺 Assessment</p>
                </div>
                <p className="text-sm text-gray-700 leading-relaxed">{parsed.assessment}</p>
              </div>
            )}

            {/* Medicines */}
            {medicines.length > 0 && (
              <div className="rounded-xl border border-green-200 bg-gradient-to-r from-green-50 to-emerald-50 p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Pill className="h-5 w-5 text-green-600" />
                  <p className="font-bold text-green-800 text-sm">💊 Suggested Medicines ({medicines.length})</p>
                </div>
                <div className="space-y-3">
                  {medicines.map((med, i) => (
                    <div key={i} className="rounded-lg bg-white border border-green-100 p-3 shadow-sm">
                      <div className="flex items-center justify-between mb-1">
                        <p className="font-bold text-gray-900 text-sm">{i + 1}. {med.name || med.matchedName || 'Medicine'}</p>
                        {med.price && (
                          <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full font-medium">₹{med.price}</span>
                        )}
                        {med.form && (
                          <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">{med.form}</span>
                        )}
                      </div>
                      {med.dosage && <p className="text-xs text-gray-600">📏 <strong>Dosage:</strong> {med.dosage}</p>}
                      {med.frequency && <p className="text-xs text-gray-600">⏰ <strong>Frequency:</strong> {med.frequency}</p>}
                      {med.duration && <p className="text-xs text-gray-600">📅 <strong>Duration:</strong> {med.duration}</p>}
                      {med.purpose && <p className="text-xs text-gray-600">💊 <strong>For:</strong> {med.purpose}</p>}
                      {med.when_to_eat && <p className="text-xs text-gray-600">🍽️ <strong>When:</strong> {med.when_to_eat}</p>}
                      {med.sideEffects && <p className="text-xs text-amber-600">⚠️ <strong>Side Effects:</strong> {med.sideEffects}</p>}
                      {med.warnings && <p className="text-xs text-red-600">🚨 <strong>Warnings:</strong> {med.warnings}</p>}
                      {med.notes && <p className="text-xs text-gray-500 mt-1 italic">{med.notes}</p>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* General Advice */}
            {parsed.generalAdvice && (
              <div className="rounded-xl border border-blue-200 bg-gradient-to-r from-blue-50 to-cyan-50 p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Package className="h-4 w-4 text-blue-600" />
                  <p className="font-bold text-blue-800 text-sm">💡 General Advice</p>
                </div>
                <p className="text-sm text-gray-700">{parsed.generalAdvice}</p>
              </div>
            )}

            {/* When to see doctor */}
            {parsed.whenToSeeDoctor && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                <p className="text-xs text-amber-800">⚠️ <strong>See a doctor if:</strong> {parsed.whenToSeeDoctor}</p>
              </div>
            )}

            {/* Disclaimer */}
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-3">
              <p className="text-xs text-gray-500">
                ⚠️ <strong>Disclaimer:</strong> AI-generated suggestions are for informational purposes only. Always consult a qualified healthcare professional before taking any medicine.
              </p>
            </div>
          </div>
        );
      }
      }
    }
  }

  // ── Default text message (with markdown-like formatting) ──────────────
  return (
    <div>
      <div className="text-sm leading-relaxed text-gray-900">
        {message.streaming ? (
          <>
            {rawContent}
            <span className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-gray-500 rounded-sm animate-pulse" />
          </>
        ) : (
          <div className="prose prose-sm max-w-none">
            {rawContent.split('\n').map((line, idx) => {
              const trimmed = line.trim();
              if (!trimmed) return <div key={idx} className="h-1" />;
              // Bold + other markdown tokens
              const parts = trimmed.split(/(\*\*[^*]+\*\*)/g);
              return (
                <p key={idx} className="mb-1 last:mb-0">
                  {parts.map((part, pi) => {
                    if (part.startsWith('**') && part.endsWith('**')) {
                      return <strong key={pi} className="font-bold text-gray-900">{part.slice(2, -2)}</strong>;
                    }
                    return <span key={pi}>{part}</span>;
                  })}
                </p>
              );
            })}
          </div>
        )}
      </div>
      {message.traceId && (role === 'admin' || role === 'pharmacist') && (
        <Link
          to={`/admin/observability/${message.traceId}`}
          className="mt-2 inline-block text-[10px] text-gray-400 underline hover:text-gray-600 font-mono"
        >
          🔍 Trace: {message.traceId}
        </Link>
      )}
    </div>
  );
};

export default function ChatPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { role } = useAuthStore();
  const {
    sessionId: currentSessionId,
    setSession,
    messages: storedMessages,
    addMessage: addStoredMessage,
    saveCurrentSession,
    currentSessionId: selectedSessionId,
  } = useChatStore();
  const [activeSessionId, setActiveSessionId] = useState(null); // Start fresh every time
  const [messages, setMessages] = useState([]); // Always start with empty messages
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [showSavePrompt, setShowSavePrompt] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [isVoiceMode, setIsVoiceMode] = useState(false); // continuous voice dialog mode
  const [attachedImage, setAttachedImage] = useState(null); // inline prescription image
  const [attachedPreview, setAttachedPreview] = useState(null); // preview URL
  const [isPrescriptionProcessing, setIsPrescriptionProcessing] = useState(false);
  const attachInputRef = useRef(null);
  const recognitionRef = useRef(null);

  // ── Order Flow Hook ──────────────────────────────────────────────────
  const orderFlow = useOrderFlow();

  // ── Symptom Consultation Flow Hook ────────────────────────────────────
  const symptomFlow = useSymptomFlow();
  const [showSymptomPrompt, setShowSymptomPrompt] = useState(false);
  const [detectedSymptomText, setDetectedSymptomText] = useState('');
  const handleSendRef = useRef(null); // Ref to always hold latest handleSend
  const processVoiceRef = useRef(null); // Ref to always hold latest voice processor
  const isVoiceModeRef = useRef(false); // mirror of isVoiceMode for use in closures
  const symptomStepRef = useRef('idle'); // mirror symptomStep for voice closure
  const voiceAddressStepRef = useRef(0); // which address field we're collecting
  const voiceAddressDataRef = useRef({}); // accumulated address data
  const voiceSearchResultsRef = useRef([]); // live search results (avoids stale closure)
  const voiceOrderResultRef = useRef(null); // last placed order result
  const prevOrderStepRef = useRef(null); // track previous step to detect POST_ORDER transition
  const isSpeakingRef = useRef(false); // true while TTS is playing — prevent mic restart during TTS
  const approvalPollersRef = useRef(new Map()); // prescriptionId -> { intervalId, baselineCount }
  const messagesEndRef = useRef(null);
  const prevMessageCountRef = useRef(0);
  const isLoadedSessionRef = useRef(false); // true when user loads a history session

  // Auto-start a new session on page mount so chat always starts fresh
  useEffect(() => {
    let cancelled = false;
    const startFreshSession = async () => {
      try {
        const session = await chatService.startSession();
        if (!cancelled) {
          setActiveSessionId(session.sessionId);
          setSession(session.sessionId);
        }
      } catch (error) {
        console.warn('Could not auto-start chat session:', error.message);
      }
    };
    startFreshSession();
    return () => { cancelled = true; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch session history
  const { data: history } = useQuery({
    queryKey: ['chat-history'],
    queryFn: chatService.getHistory,
  });

  const historyItems = Array.isArray(history?.data?.sessions)
    ? history.data.sessions
    : Array.isArray(history)
      ? history
      : [];

  // Fetch current session messages
  const { data: sessionData } = useQuery({
    queryKey: ['chat-session', activeSessionId],
    queryFn: () => chatService.getSession(activeSessionId),
    enabled: !!activeSessionId,
  });

  useEffect(() => {
    const sessionMessages =
      sessionData?.data?.conversationHistory ||
      sessionData?.conversationHistory ||
      sessionData?.messages ||
      [];

    // Only replace messages if the user explicitly loaded a history session
    // (not on auto-start of a fresh session, which would have empty messages)
    if (isLoadedSessionRef.current && Array.isArray(sessionMessages) && sessionMessages.length > 0) {
      setMessages(sessionMessages);
      isLoadedSessionRef.current = false;
    }
  }, [sessionData]);

  // Check backend connection on mount
  useEffect(() => {
    const checkConnection = async () => {
      try {
        await chatService.getHistory();
      } catch (error) {
        if (!error.response) {
          console.error('Backend server connection failed:', error);
          toast.error('Unable to connect to server. Please ensure the backend is running.', {
            duration: 5000,
          });
        }
      }
    };

    checkConnection();
  }, []);

  useEffect(() => {
    // Only scroll when a new message is added, not on every update
    if (messages.length > prevMessageCountRef.current) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      prevMessageCountRef.current = messages.length;
    }
  }, [messages]);

  useEffect(() => {
    return () => {
      for (const watcher of approvalPollersRef.current.values()) {
        if (watcher?.intervalId) clearInterval(watcher.intervalId);
      }
      approvalPollersRef.current.clear();
    };
  }, []);

  const getServerCartItems = async () => {
    try {
      const res = await api.get('/cart');
      const cart = res?.data?.data?.cart || res?.data?.cart || {};
      const items = Array.isArray(cart?.items) ? cart.items : [];
      return items.map((item) => {
        const med = item?.medicineId || {};
        return {
          _id: med?._id || item?.medicineId,
          name: med?.name || 'Medicine',
          price: Number(item?.price ?? med?.price ?? 0),
          form: med?.form || '',
          stockQuantity: Number(med?.stockQuantity ?? 0),
          genericName: med?.genericName || '',
          category: med?.category || '',
          quantity: Number(item?.quantity || 1),
        };
      });
    } catch (_) {
      return [];
    }
  };

  const startPrescriptionApprovalWatcher = (prescriptionId) => {
    if (!prescriptionId || approvalPollersRef.current.has(prescriptionId)) return;

    const setWatcher = async () => {
      const baselineItems = await getServerCartItems();
      const baselineCount = baselineItems.reduce((sum, i) => sum + Number(i.quantity || 0), 0);

      const pollOnce = async () => {
        try {
          const status = await prescriptionService.getValidation(prescriptionId);
          const validationStatus = status?.validationStatus;

          if (validationStatus === 'validated') {
            const watcher = approvalPollersRef.current.get(prescriptionId);
            if (watcher?.intervalId) clearInterval(watcher.intervalId);
            approvalPollersRef.current.delete(prescriptionId);

            const latestItems = await getServerCartItems();
            const latestCount = latestItems.reduce((sum, i) => sum + Number(i.quantity || 0), 0);
            const addedCount = Math.max(0, latestCount - baselineCount);

            if (latestItems.length > 0) {
              orderFlow.setPrescriptionId(prescriptionId);
              orderFlow.setCartItems(latestItems);
              orderFlow.setStep(orderFlow.STEPS.CART_REVIEW);
            }

            setMessages((prev) => [...prev, {
              id: Date.now() + Math.random(),
              role: 'assistant',
              content: addedCount > 0
                ? `✅ Pharmacist approved your prescription. ${addedCount} item(s) were added to your cart. Continue with checkout now.`
                : '✅ Pharmacist approved your prescription. No in-stock medicine was auto-added from this prescription.',
              timestamp: new Date(),
            }]);
            return;
          }

          if (validationStatus === 'rejected') {
            const watcher = approvalPollersRef.current.get(prescriptionId);
            if (watcher?.intervalId) clearInterval(watcher.intervalId);
            approvalPollersRef.current.delete(prescriptionId);

            setMessages((prev) => [...prev, {
              id: Date.now() + Math.random(),
              role: 'assistant',
              content: `❌ Pharmacist rejected this prescription${status?.rejectionReason ? `: ${status.rejectionReason}` : '.'}`,
              timestamp: new Date(),
            }]);
          }
        } catch (_) {
          // Keep polling quietly; transient API failures should not stop the watcher.
        }
      };

      pollOnce();
      const intervalId = setInterval(pollOnce, 8000);
      approvalPollersRef.current.set(prescriptionId, { intervalId, baselineCount });
    };

    setWatcher();
  };

  // Auto-scroll when order flow step changes
  useEffect(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
  }, [orderFlow.step]);

  // Auto-announce post-order navigation options when payment/order is confirmed
  useEffect(() => {
    if (
      orderFlow.step === orderFlow.STEPS.POST_ORDER &&
      prevOrderStepRef.current !== orderFlow.STEPS.POST_ORDER &&
      isVoiceModeRef.current
    ) {
      const msg = 'Order Placed Successfully! Want to see View Orders, Continue Shopping, Track Order, View Invoice.';
      setMessages(prev => [...prev, {
        id: Date.now() + Math.random(),
        role: 'assistant',
        content: msg,
        timestamp: new Date(),
      }]);
      setTimeout(() => {
        if (!('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        isSpeakingRef.current = true;
        try { recognitionRef.current?.abort(); } catch (_) {}
        const clean = msg.replace(/[*_`#~]/g, '').replace(/\n+/g, '. ').trim().slice(0, 300);
        const utt = new SpeechSynthesisUtterance(clean);
        utt.rate = 1.05;
        const afterSpeak = () => {
          isSpeakingRef.current = false;
          if (isVoiceModeRef.current) {
            setTimeout(() => { try { recognitionRef.current?.start(); } catch (_) {} }, 400);
          }
        };
        utt.onend = afterSpeak;
        utt.onerror = afterSpeak;
        window.speechSynthesis.speak(utt);
      }, 900);
    }
    prevOrderStepRef.current = orderFlow.step;
  }, [orderFlow.step]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => {
      setIsListening(false);
      // In voice mode restart mic automatically — but only after TTS finishes
      if (isVoiceModeRef.current && !isSpeakingRef.current) {
        setTimeout(() => {
          if (isVoiceModeRef.current && !isSpeakingRef.current) {
            try { recognitionRef.current?.start(); } catch (_) {}
          }
        }, 450);
      }
    };
    recognition.onerror = (e) => {
      setIsListening(false);
      if (e.error === 'not-allowed') {
        toast.error('Microphone permission denied. Please allow microphone access.');
      }
      // For no-speech / aborted / network errors in voice mode, silently restart
      if (isVoiceModeRef.current && !isSpeakingRef.current && e.error !== 'not-allowed') {
        setTimeout(() => {
          if (isVoiceModeRef.current && !isSpeakingRef.current) {
            try { recognitionRef.current?.start(); } catch (_) {}
          }
        }, 600);
      }
    };
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || '')
        .join(' ')
        .trim();

      if (transcript) {
        // Route through voice processor which handles order flow + LLM fallback
        if (processVoiceRef.current) {
          processVoiceRef.current(transcript);
        } else if (handleSendRef.current) {
          handleSendRef.current(transcript);
        }
      }
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
      recognitionRef.current = null;
    };
  }, []);

  const doStreamMessage = async (sessionId, text) => {
    const streamId = Date.now() + 1;
    setMessages((prev) => [
      ...prev,
      { id: streamId, role: 'assistant', content: '', streaming: true },
    ]);

    await chatService.streamMessage({
      sessionId,
      message: text,
      language: i18n.language,
      onDelta: (token) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamId ? { ...m, content: (m.content || '') + token } : m,
          ),
        );
      },
      onDone: (fullText) => {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === streamId ? { ...m, content: fullText, streaming: false } : m,
          ),
        );
        setIsLoading(false);
        // Auto-speak bot reply and re-start listening when voice mode is ON
        if (isVoiceModeRef.current && 'speechSynthesis' in window) {
          const clean = fullText.replace(/[*_`#~]/g, '').replace(/\n+/g, '. ').trim().slice(0, 300);
          window.speechSynthesis.cancel();
          isSpeakingRef.current = true;
          try { recognitionRef.current?.abort(); } catch (_) {}
          const utt = new SpeechSynthesisUtterance(clean);
          utt.rate = 1.05;
          const afterTts = () => {
            isSpeakingRef.current = false;
            setTimeout(() => { if (!isSpeakingRef.current) { try { recognitionRef.current?.start(); } catch (_) {} } }, 400);
          };
          utt.onend = afterTts;
          utt.onerror = afterTts;
          window.speechSynthesis.speak(utt);
        }
      },
      onError: (errMsg) => {
        setMessages((prev) => prev.filter((m) => m.id !== streamId));
        toast.error(errMsg || 'Failed to get response. Please try again.');
        setIsLoading(false);
      },
    });
  };

  const handleSend = async (overrideText) => {
    // If image is attached, process prescription OCR instead of sending text
    if (attachedImage) {
      handleSendPrescriptionImage();
      return;
    }

    const text = (overrideText ?? input).trim();
    if (!text) return;

    // ── Intercept input when symptom flow is active ──────────────────
    if (symptomFlow.symptomStep === symptomFlow.SYMPTOM_STEPS.ASK_AGE ||
        symptomFlow.symptomStep === symptomFlow.SYMPTOM_STEPS.ASK_ALLERGIES) {
      // Show user message in chat
      setMessages((prev) => [...prev, {
        id: Date.now(),
        role: 'user',
        content: text,
        timestamp: new Date(),
      }]);
      setInput('');

      const result = await symptomFlow.processSymptomInput(text);
      if (result?.handled) {
        if (result.botMessage) {
          setMessages((prev) => [...prev, {
            id: Date.now() + 1,
            role: 'assistant',
            content: result.botMessage,
            timestamp: new Date(),
          }]);
        }
        // If we got and are showing results, add a summary message
        if (result.result?.success) {
          const avCount = result.result.available?.length || 0;
          const unCount = result.result.unavailable?.length || 0;
          const doctorCount = result.result.doctors?.length || 0;
          setMessages((prev) => [...prev, {
            id: Date.now() + 2,
            role: 'assistant',
            content: `🩺 **Consultation Complete!** Found ${avCount} available and ${unCount} unavailable medicine(s)${doctorCount > 0 ? `, plus ${doctorCount} doctor recommendation(s)` : ''}. Review the suggestions below.`,
            type: 'symptom_result_summary',
            timestamp: new Date(),
          }]);
        }
      }
      return;
    }

    // Check if message is order-related and user is not logged in
    const { isLoggedIn } = useAuthStore.getState();
    if (!isLoggedIn && isOrderRelatedMessage(text)) {
      toast.error('Please sign in to place orders. You can still get medical advice without logging in.');
      return;
    }

    const userMessage = {
      id: Date.now(),
      role: 'user',
      content: text,
      timestamp: new Date(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);

    // ── Detect symptom-related messages ──────────────────────────────
    // Only trigger when no active order flow (GREETING = idle state) and no active symptom flow
    const orderIsIdle = orderFlow.step === orderFlow.STEPS.GREETING || orderFlow.step === 'greeting';
    if (isSymptomRelated(text) && symptomFlow.symptomStep === symptomFlow.SYMPTOM_STEPS.IDLE && orderIsIdle) {
      setDetectedSymptomText(text);
      setShowSymptomPrompt(true);
      setIsLoading(false);
      return;
    }

    // Ensure session exists
    if (!activeSessionId) {
      try {
        const session = await chatService.startSession();
        setActiveSessionId(session.sessionId);
        setSession(session.sessionId);
        await doStreamMessage(session.sessionId, text);
      } catch (error) {
        console.error('Failed to start chat session:', error);
        let errorMessage = 'Failed to start chat session. Please try again.';
        
        if (!error.response) {
          errorMessage = 'Unable to connect to server. Please check your connection and try again.';
        } else if (error.response?.data?.message) {
          errorMessage = error.response.data.message;
        } else if (error.message) {
          errorMessage = error.message;
        }
        
        toast.error(errorMessage);
        setIsLoading(false);
        setMessages((prev) => prev.slice(0, -1));
      }
    } else {
      await doStreamMessage(activeSessionId, text);
    }
  };

  // Always keep handleSendRef pointing to latest handleSend
  handleSendRef.current = handleSend;
  // Always keep isVoiceModeRef in sync
  isVoiceModeRef.current = isVoiceMode;
  // Always keep symptomStepRef in sync so voice closure sees latest step
  symptomStepRef.current = symptomFlow.symptomStep;
  // Keep showSymptomPrompt accessible from closure
  const showSymptomPromptRef = useRef(false);
  showSymptomPromptRef.current = showSymptomPrompt;

  // ── Text-to-Speech helper ────────────────────────────────────────────
  const speakText = (text, onEnd) => {
    if (!('speechSynthesis' in window)) { if (onEnd) onEnd(); return; }
    window.speechSynthesis.cancel();
    // Stop mic while TTS is speaking so it doesn't pick up bot voice
    isSpeakingRef.current = true;
    try { recognitionRef.current?.abort(); } catch (_) {}
    const clean = text.replace(/[*_`#~]/g, '').replace(/\n+/g, '. ').trim().slice(0, 300);
    const utt = new SpeechSynthesisUtterance(clean);
    utt.rate = 1.05;
    let ended = false;
    const finish = () => {
      if (ended) return;
      ended = true;
      isSpeakingRef.current = false;
      if (onEnd) onEnd();
    };
    utt.onend = finish;
    utt.onerror = finish;
    window.speechSynthesis.speak(utt);
    // Safety: Chrome sometimes never fires onend — force reset after generous timeout
    const safetyMs = Math.max(clean.length * 80, 4000); // ~80ms per char, min 4s
    setTimeout(() => {
      if (!ended) {
        console.warn('[speakText] safety timeout — forcing finish after', safetyMs, 'ms');
        finish();
      }
    }, safetyMs);
  };

  const autoListen = () => {
    if (!isVoiceModeRef.current) return;
    setTimeout(() => {
      if (!isSpeakingRef.current) {
        try { recognitionRef.current?.start(); } catch (_) {}
      }
    }, 400);
  };

  // ── Voice-driven order flow processor ───────────────────────────────
  const processVoiceForOrderFlow = async (transcript) => {
    const t = transcript.toLowerCase().trim();
    const currentStep = orderFlow.step;

    // Block recognition.onend auto-restart while we're processing + awaiting APIs
    isSpeakingRef.current = true;

    const addBotMsg = (text) => {
      setMessages(prev => [...prev, {
        id: Date.now() + Math.random(),
        role: 'assistant',
        content: text,
        timestamp: new Date(),
      }]);
    };

    const respond = (text) => {
      addBotMsg(text);
      if (isVoiceModeRef.current) speakText(text, autoListen);
    };

    // Show user voice message in chat
    setMessages(prev => [...prev, {
      id: Date.now(),
      role: 'user',
      content: `🎤 ${transcript}`,
      timestamp: new Date(),
    }]);

    // ── SYMPTOM FLOW VOICE INTERCEPT ──────────────────────────────
    // Use ref to get latest symptom step (avoids stale closure)
    const symStep = symptomStepRef.current;
    const SYM = symptomFlow.SYMPTOM_STEPS;

    // Handle ASK_AGE step
    if (symStep === SYM.ASK_AGE) {
      const result = await symptomFlow.processSymptomInput(transcript);
      if (result?.handled) {
        if (result.botMessage) {
          respond(result.botMessage);
        } else {
          respond('Got it. Now, do you have any allergies? Say "none" if you don\'t have any.');
        }
      }
      return;
    }

    // Handle ASK_ALLERGIES step
    if (symStep === SYM.ASK_ALLERGIES) {
      addBotMsg('⏳ Analyzing your symptoms and finding the best medicines...');
      const result = await symptomFlow.processSymptomInput(transcript);
      if (result?.handled) {
        if (result.botMessage) {
          respond(result.botMessage);
        } else if (result.result?.success) {
          const avCount = result.result.available?.length || 0;
          const unCount = result.result.unavailable?.length || 0;
          const doctorCount = result.result.doctors?.length || 0;
          if (avCount > 0) {
            respond(`Consultation complete! Found ${avCount} available medicine${avCount > 1 ? 's' : ''} in our inventory${unCount > 0 ? ` and ${unCount} unavailable` : ''}${doctorCount > 0 ? `. I also shared ${doctorCount} doctor recommendation${doctorCount > 1 ? 's' : ''}` : ''}. Say "add to cart" to add them all, or "skip" to dismiss.`);
          } else {
            respond(`Consultation complete, but no suggested medicines are in our inventory${doctorCount > 0 ? `. I shared ${doctorCount} doctor recommendation${doctorCount > 1 ? 's' : ''} for consultation` : ''}. Say "skip" to continue.`);
          }
        } else {
          // result returned but no success — API might have failed silently
          respond('Something went wrong analyzing symptoms. Please try again.');
        }
      }
      return;
    }

    // Handle PROCESSING step — just tell user to wait
    if (symStep === SYM.PROCESSING) {
      respond('Still analyzing your symptoms. Please wait a moment...');
      return;
    }

    // Handle SHOW_RESULTS step — allow "add to cart" or "skip" by voice
    if (symStep === SYM.SHOW_RESULTS) {
      if (/add|cart|order|yes|buy|proceed|confirm|ok|sure/.test(t)) {
        const available = symptomFlow.consultResult?.available || [];
        if (available.length > 0) {
          const parseQty = (v) => { const n = typeof v === 'number' ? v : parseInt(String(v).match(/(\d+)/)?.[1] || '1', 10); return (!n || isNaN(n) || n < 1) ? 1 : n; };
          const cartEntries = available.map((med) => ({
            _id: med.medicineId,
            name: med.matchedName,
            price: Number(med.price) || 0,
            form: med.form || 'tablet',
            stockQuantity: med.stockQuantity,
            genericName: med.genericName || '',
            category: med.category || '',
            quantity: parseQty(med.quantity),
          }));
          orderFlow.setCartItems((prev) => {
            const merged = [...prev];
            for (const item of cartEntries) {
              const idx = merged.findIndex((m) => m._id?.toString() === item._id?.toString());
              if (idx >= 0) {
                merged[idx] = { ...merged[idx], quantity: merged[idx].quantity + item.quantity };
              } else {
                merged.push(item);
              }
            }
            return merged;
          });
          orderFlow.setStep(orderFlow.STEPS.CART_REVIEW);
          const cartTotal = available.reduce((s, m) => s + ((Number(m.price) || 0) * parseQty(m.quantity)), 0);
          symptomFlow.resetSymptomFlow();
          respond(`${available.length} medicine${available.length > 1 ? 's' : ''} added to cart! Subtotal ₹${cartTotal.toFixed(2)}. Say "checkout" to proceed, or "add more" to keep shopping.`);
        } else {
          respond('No available medicines to add. Say "skip" to dismiss.');
        }
      } else if (/skip|no|dismiss|cancel|close|never mind/.test(t)) {
        symptomFlow.resetSymptomFlow();
        respond('Okay, results dismissed. You can ask me anything else or say "order" to start shopping.');
      } else {
        respond('Say "add to cart" to order the suggested medicines, or "skip" to dismiss the results.');
      }
      return;
    }

    // ── SYMPTOM PROMPT CONFIRMATION (voice) ─────────────────────────
    if (showSymptomPromptRef.current) {
      if (/yes|yeah|sure|ok|suggest|confirm|go ahead|please/i.test(t)) {
        setShowSymptomPrompt(false);
        symptomFlow.startSymptomFlow(detectedSymptomText);
        respond('Great! Let me help you find the right medicine. How old are you? Please tell me your age.');
      } else if (/no|nah|cancel|skip|dismiss|don't|never mind/i.test(t)) {
        setShowSymptomPrompt(false);
        const savedText = detectedSymptomText;
        setDetectedSymptomText('');
        respond('No problem! Let me answer your question instead.');
        if (activeSessionId) {
          doStreamMessage(activeSessionId, savedText);
        }
      } else {
        // Don't keep repeating the prompt — auto-dismiss and pass through to normal flow
        setShowSymptomPrompt(false);
        setDetectedSymptomText('');
        // Fall through to normal voice processing below instead of returning
      }
      if (showSymptomPromptRef.current) return; // only return if prompt is still active (yes/no handled above)
    }

    // ── SYMPTOM DETECTION (voice) ────────────────────────────────────
    // Only trigger when order flow is idle (GREETING step) to avoid interrupting active flows
    const orderIsIdleForSymptom = currentStep === orderFlow.STEPS.GREETING || currentStep === 'greeting';
    if (isSymptomRelated(transcript) && symptomStepRef.current === SYM.IDLE && orderIsIdleForSymptom) {
      setDetectedSymptomText(transcript);
      setShowSymptomPrompt(true);
      respond('I noticed you\'re describing symptoms. Would you like me to suggest medicines? Tap "Yes, Suggest Medicine" below.');
      return;
    }

    // ── GREETING (skip if symptom flow active) ────────────────────────
    if (currentStep === orderFlow.STEPS.GREETING && symptomStepRef.current === SYM.IDLE && !showSymptomPromptRef.current) {
      if (/order|medicine|buy|purchase|shop/.test(t)) {
        await orderFlow.handleGreetingSelect('order');
        // Load featured meds then announce
        setTimeout(() => {
          respond('Which medicine?');
        }, 700);
      } else if (/platform|issue|problem|support|bug/.test(t)) {
        respond('For platform issues, please use the support widget in the bottom-right corner.');
      } else {
        isSpeakingRef.current = false; // release lock before LLM fallback
        handleSendRef.current(transcript);
      }
      return;
    }

    // ── MEDICINE SELECT (featured list) ─────────────────────────────
    if (currentStep === orderFlow.STEPS.MEDICINE_SELECT) {
      const numMatch = t.match(/\b([1-9])\b/);
      const num = numMatch ? parseInt(numMatch[1]) : null;
      const meds = orderFlow.featuredMeds || [];
      if (num && meds[num - 1]) {
        const med = meds[num - 1];
        const selectResult = orderFlow.handleMedicineSelect(med);
        if (selectResult?.type === 'prescription_required') {
          respond(`This medicine requires a prescription. Please upload your prescription in chat, then I will continue the prescription process automatically.`);
          return;
        }
        respond(`${med.name} selected — ₹${med.price || 'checking price'} each. How many units would you like? Say a number.`);
      } else {
        // User said a name — search directly via API (avoids stale state)
        respond(`Searching for "${transcript}"...`);
        try {
          const data = await orderAutomationService.searchMedicines(transcript);
          const results = data?.medicines || data || [];
          voiceSearchResultsRef.current = results;
          // Sync into the order flow search results too
          orderFlow.handleOtherSearch();
          await orderFlow.searchMedicines(transcript);
          if (results.length === 0) {
            respond(`No medicine found for "${transcript}". Please try a different name or spelling.`);
          } else if (results.length === 1) {
            const med = results[0];
            voiceSearchResultsRef.current = results;
            const selectResult = orderFlow.handleMedicineSelect(med);
            if (selectResult?.type === 'prescription_required') {
              respond(`This medicine requires a prescription. Please upload your prescription in chat, then I will continue the prescription process automatically.`);
              return;
            }
            respond(`Found ${formatMedicineDisplayName(med.name)}. How many units would you like?`);
          } else {
            const names = results.slice(0, 5).map((m, i) => `${i + 1}. ${m.name}`).join('. ');
            respond(`Found ${results.length} medicines: ${names}. Say a number to select.`);
          }
        } catch (err) {
          respond('Search failed. Please try again or type the medicine name.');
        }
      }
      return;
    }

    // ── MEDICINE SEARCH (after "Other" selected) ─────────────────────
    if (currentStep === orderFlow.STEPS.MEDICINE_SEARCH) {
      const numMatch = t.match(/\b([1-9])\b/);
      const num = numMatch ? parseInt(numMatch[1]) : null;
      const cachedResults = voiceSearchResultsRef.current;

      if (num && cachedResults[num - 1]) {
        // User selected a numbered result
        const med = cachedResults[num - 1];
        const selectResult = orderFlow.handleMedicineSelect(med);
        if (selectResult?.type === 'prescription_required') {
          respond(`This medicine requires a prescription. Please upload your prescription in chat, then I will continue the prescription process automatically.`);
          return;
        }
        respond(`${med.name} selected — ₹${med.price || 'N/A'} each. How many units would you like? Say a number.`);
      } else {
        // New search query
        respond(`Searching for "${transcript}"...`);
        try {
          const data = await orderAutomationService.searchMedicines(transcript);
          const results = data?.medicines || data || [];
          voiceSearchResultsRef.current = results;
          await orderFlow.searchMedicines(transcript); // sync UI list too
          if (results.length === 0) {
            respond(`No medicine found for "${transcript}". Please try a different name.`);
          } else if (results.length === 1) {
            const med = results[0];
            const selectResult = orderFlow.handleMedicineSelect(med);
            if (selectResult?.type === 'prescription_required') {
              respond(`This medicine requires a prescription. Please upload your prescription in chat, then I will continue the prescription process automatically.`);
              return;
            }
            respond(`Found ${formatMedicineDisplayName(med.name)}. How many units would you like?`);
          } else {
            const names = results.slice(0, 5).map((m, i) => `${i + 1}. ${m.name}`).join('. ');
            respond(`Found ${results.length} results: ${names}. Say a number to select.`);
          }
        } catch (err) {
          respond('Search failed. Please try again.');
        }
      }
      return;
    }

    // ── QUANTITY ────────────────────────────────────────────────────
    if (currentStep === orderFlow.STEPS.QUANTITY) {
      // Parse spoken numbers ("two" → 2, "three" → 3, etc.)
      const wordNums = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
      let qty = null;
      for (const [word, val] of Object.entries(wordNums)) {
        if (t.includes(word)) { qty = val; break; }
      }
      if (!qty) {
        const numMatch = t.match(/\b([1-9][0-9]?)\b/);
        qty = numMatch ? parseInt(numMatch[1]) : null;
      }

      if (qty && qty > 0 && qty <= 99) {
        const medName = orderFlow.selectedMedicine?.name || 'the medicine';
        const price = orderFlow.selectedMedicine?.price || 0;
        const addResult = orderFlow.handleAddToCart(qty);
        if (addResult?.type === 'prescription_required') {
          respond(`This medicine requires a prescription. Please upload your prescription in chat, then I will continue the prescription process automatically.`);
          return;
        }
        respond(
          `Added ${qty} unit${qty > 1 ? 's' : ''} of ${medName} to your cart. ` +
          `Subtotal: ₹${(price * qty).toFixed(2)}. ` +
          `Say "checkout" to proceed, or "add more" to add another medicine.`
        );
      } else {
        respond(`Please say how many units you want. For example, say "two" or "3".`);
      }
      return;
    }

    // ── CART REVIEW ─────────────────────────────────────────────────
    if (currentStep === orderFlow.STEPS.CART_REVIEW) {
      if (/checkout|proceed|pay|confirm|yes|done|order now|place/.test(t)) {
        orderFlow.handleCheckout();
        voiceAddressStepRef.current = 0;
        voiceAddressDataRef.current = {};
        respond('Perfect! Let\'s collect your delivery details. Please say your street address.');
      } else if (/add more|another|more medicine|again/.test(t)) {
        await orderFlow.handleAddMore();
        respond('Which medicine would you like to add? Say the name or a number.');
      } else if (/remove|delete|cancel cart/.test(t)) {
        respond('To remove an item please use the cart panel. Say "checkout" to proceed or "add more" to continue shopping.');
      } else {
        respond('Say "checkout" to proceed to payment, or "add more medicines" to keep adding.');
      }
      return;
    }

    // ── ADDRESS (sequential voice collection) ───────────────────────
    if (currentStep === orderFlow.STEPS.ADDRESS) {
      // Phone is optional — only collect street, city, state, pincode via voice
      const fields = ['street', 'city', 'state', 'pincode'];
      const nextPrompts = [
        'Street address saved. Now please say your city.',
        'City saved. Now please say your state.',
        'State saved. Now please say your 6-digit PIN code.',
      ];
      const step = voiceAddressStepRef.current;
      voiceAddressDataRef.current[fields[step]] = transcript;

      if (step < fields.length - 1) {
        voiceAddressStepRef.current = step + 1;
        respond(nextPrompts[step]);
      } else {
        const addr = { ...voiceAddressDataRef.current, phone: '' };
        orderFlow.handleAddressSubmit(addr);
        voiceAddressStepRef.current = 0;
        respond('Address confirmed. Now choose your delivery speed. Say: Standard, Express delivery, or Same Day delivery.');
      }
      return;
    }

    // ── DELIVERY ────────────────────────────────────────────────────
    if (currentStep === orderFlow.STEPS.DELIVERY) {
      if (/standard|free|\b1\b|3.?5|three|five day/.test(t)) {
        orderFlow.handleDeliverySelect('standard', 0);
        respond('Standard delivery selected — Free, 3 to 5 business days. Now say "cash on delivery" or "online payment" for your payment method.');
      } else if (/express|\b2\b|1.?2|one|two day|fast/.test(t)) {
        orderFlow.handleDeliverySelect('express', 50);
        respond('Express delivery selected — ₹50, 1 to 2 business days. Say "cash on delivery" or "online payment".');
      } else if (/same.?day|\b3\b|urgent|24 hour|today/.test(t)) {
        orderFlow.handleDeliverySelect('same_day', 100);
        respond('Same day delivery selected — ₹100, within 24 hours. Say "cash on delivery" or "online payment".');
      } else {
        respond('Please choose a delivery speed. Say "standard" for free 3-5 days, "express" for ₹50 in 1-2 days, or "same day" for ₹100 in 24 hours.');
      }
      return;
    }

    // ── PAYMENT ─────────────────────────────────────────────────────
    if (currentStep === orderFlow.STEPS.PAYMENT) {
      if (/cod|cash on delivery|cash delivery|cash/.test(t)) {
        orderFlow.handlePaymentSelect('cod');
        respond('Cash on delivery selected. Your order summary will appear now. Please review it and say "place order" to confirm.');
      } else if (/online|razorpay|card|digital|upi|net banking|pay online/.test(t)) {
        orderFlow.handlePaymentSelect('razorpay');
        respond('Online payment selected. Your order summary will appear now. Say "place order" to open the payment gateway.');
      } else {
        respond('Please say "cash on delivery" or "online payment" to choose your payment method.');
      }
      return;
    }

    // ── ORDER SUMMARY — "place order" triggers payment ───────────────
    if (currentStep === orderFlow.STEPS.SUMMARY) {
      if (/place order|confirm|yes|proceed|ok|sure|pay now|order now/.test(t)) {
        respond('Placing your order now, please wait...');
        try {
          const result = await orderFlow.handlePlaceOrder();
          if (result) {
            if (result.requiresPrescription) {
              respond(`This medicine requires a validated prescription. Please upload your prescription in chat and I will continue the prescription workflow.`);
              return;
            }
            voiceOrderResultRef.current = result;
            if (orderFlow.paymentMethod === 'razorpay') {
              respond(`Opening payment gateway for ₹${result.total?.toFixed(2)}. Please complete the payment on screen. I will guide you once payment is confirmed.`);
              // Razorpay modal is opened by handlePlaceOrder → openRazorpay
              // The useEffect watching orderFlow.step will auto-speak post-order options
            } else {
              // COD — step moves to POST_ORDER; useEffect will speak the options
              respond(`Order placed! You will receive a confirmation shortly.`);
            }
          }
        } catch (err) {
          respond('Failed to place the order. Please check your details and try again, or tap Confirm on screen.');
        }
      } else if (/cancel|back|no|stop/.test(t)) {
        orderFlow.goBack();
        respond('Going back. Your cart is still saved. Say "checkout" to try again.');
      } else {
        respond('Say "place order" to confirm, or "cancel" to go back.');
      }
      return;
    }

    // ── RAZORPAY in progress — block voice, remind user to pay on screen ─
    if (currentStep === orderFlow.STEPS.RAZORPAY) {
      respond('Payment is in progress. Please complete it on the screen. I will guide you automatically once payment is confirmed.');
      return;
    }

    // ── POST ORDER — voice navigation ────────────────────────────────
    if (currentStep === orderFlow.STEPS.POST_ORDER) {
      if (/view order|my order|order list|orders/.test(t)) {
        respond('Opening your orders page...');
        setTimeout(() => navigate('/orders'), 600);
      } else if (/continue shopping|home|shop more|browse/.test(t)) {
        respond('Taking you to the home page...');
        setTimeout(() => navigate('/'), 600);
      } else if (/track order|track|tracking|where is my order/.test(t)) {
        const dbId = voiceOrderResultRef.current?.orderDbId || orderFlow.orderResult?.orderDbId;
        if (dbId) {
          respond('Opening order tracking...');
          setTimeout(() => navigate(`/orders/${dbId}`), 600);
        } else {
          respond('Opening your orders page to find tracking...');
          setTimeout(() => navigate('/orders'), 600);
        }
      } else if (/invoice|bill|receipt|view invoice/.test(t)) {
        const dbId = voiceOrderResultRef.current?.orderDbId || orderFlow.orderResult?.orderDbId;
        if (dbId) {
          respond('Opening your invoice...');
          setTimeout(() => navigate(`/invoice/${dbId}`), 600);
        } else {
          respond('Opening your orders to find the invoice...');
          setTimeout(() => navigate('/orders'), 600);
        }
      } else {
        respond('Order Placed Successfully! Want to see View Orders, Continue Shopping, Track Order, View Invoice.');
      }
      return;
    }

    // Default: pass to LLM chat
    isSpeakingRef.current = false; // release lock before LLM fallback
    handleSendRef.current(transcript);
  };

  // Always keep processVoiceRef pointing to latest processor
  processVoiceRef.current = processVoiceForOrderFlow;

  const handleNewChat = async () => {
    try {
      isLoadedSessionRef.current = false;
      // End the current session first so startSession creates a fresh one
      if (activeSessionId) {
        try {
          await chatService.endSession(activeSessionId);
        } catch (_) { /* ok if end fails */ }
      }
      const session = await chatService.startSession();
      setActiveSessionId(session.sessionId);
      setSession(session.sessionId);
      setMessages([]);
      orderFlow.resetFlow(); // Reset ordering flow on new chat
      setSearchInput('');
      toast.success('New chat started');
    } catch (error) {
      console.error('Failed to start new chat session:', error);
      let errorMessage = 'Failed to start a new chat session.';
      
      if (!error.response) {
        errorMessage = 'Unable to connect to server. Please check your connection.';
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      toast.error(errorMessage);
    }
  };

  const handleSaveSession = (title) => {
    if (messages.length === 0) {
      toast.error('No messages to save');
      return;
    }
    saveCurrentSession(title || `Chat ${new Date().toLocaleDateString()}`);
    toast.success('Chat saved successfully!');
    setShowSavePrompt(false);
  };

  const handleLoadSession = (sessionId) => {
    isLoadedSessionRef.current = true; // Mark that this is an explicit history load
    setActiveSessionId(sessionId);
    setMessages([]); // Clear while loading
    setShowSavePrompt(false);
    orderFlow.resetFlow(); // Reset ordering flow on session switch
  };

  const handleToggleVoice = () => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      toast.error('Voice input not supported in this browser. Try Chrome.');
      return;
    }
    if (isListening) { recognition.stop(); return; }
    try { recognition.start(); } catch (e) {
      console.error('Failed to start voice recognition:', e);
      toast.error('Failed to start voice input. Please try again.');
    }
  };

  // Toggle continuous voice dialog mode (hands-free ordering)
  const handleToggleVoiceMode = () => {
    const recognition = recognitionRef.current;
    if (!recognition) {
      toast.error('Voice input not supported in this browser. Try Chrome.');
      return;
    }
    const newMode = !isVoiceMode;
    setIsVoiceMode(newMode);
    isVoiceModeRef.current = newMode;
    if (newMode) {
      toast.success('🎤 Voice Mode ON — say "order medicine" to start!', { duration: 3000 });
      const greeting = "Voice mode active. Say order medicine to start ordering, or ask any pharmacy question.";
      window.speechSynthesis?.cancel();
      const utt = new SpeechSynthesisUtterance(greeting);
      utt.rate = 1.05;
      utt.onend = () => setTimeout(() => { try { recognition.start(); } catch (_) {} }, 300);
      window.speechSynthesis?.speak(utt);
    } else {
      window.speechSynthesis?.cancel();
      recognition.stop();
      toast('🔇 Voice Mode OFF', { icon: '🔇', duration: 2000 });
    }
  };

  const handleFileSelect = (files) => {
    if (files) {
      const file = Array.isArray(files) ? files[0] : files;
      setUploadedFile(file);
    }
  };

  // ── Inline Prescription Image Attachment ─────────────────────────────
  const handleAttachImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/jpg'];
    if (!validTypes.includes(file.type)) {
      toast.error('Please attach a JPG, PNG, or WEBP image of your prescription.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error('File must be under 10 MB.');
      return;
    }
    setAttachedImage(file);
    const reader = new FileReader();
    reader.onload = (ev) => setAttachedPreview(ev.target.result);
    reader.readAsDataURL(file);
  };

  const clearAttachedImage = () => {
    setAttachedImage(null);
    setAttachedPreview(null);
    if (attachInputRef.current) attachInputRef.current.value = '';
  };

  // ── Process inline prescription image via OCR ────────────────────────
  const handleSendPrescriptionImage = async () => {
    if (!attachedImage) return;
    setIsPrescriptionProcessing(true);

    // Show user message with image preview
    const userMsg = {
      id: Date.now(),
      role: 'user',
      content: '📋 Prescription image attached. Analyzing...',
      type: 'prescription_upload',
      imagePreview: attachedPreview,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMsg]);

    // Convert file to base64
    const base64 = attachedPreview.split(',')[1];
    const mimeType = attachedImage.type || 'image/jpeg';
    clearAttachedImage();

    try {
      // Call backend OCR pipeline: Gemini → Inventory → Ollama dosage
      const result = await prescriptionService.chatOcr(base64, mimeType);

      if (!result || !result.success) {
        throw new Error(result?.error || 'OCR analysis failed');
      }

      const {
        available,
        unavailable,
        dosageInfo,
        abbreviations,
        medicinesFound,
        patient,
        doctor,
        diagnosis,
        validation,
        prescriptionId,
      } = result;

      if (prescriptionId) {
        orderFlow.setPrescriptionId(prescriptionId);
      }

      // Build rich response message
      let content = '';

      if (medicinesFound === 0) {
        content = `📋 I analyzed your prescription but couldn't extract any medicines. Please try with a clearer image or type the medicine names manually.`;
        setMessages((prev) => [...prev, {
          id: Date.now() + 1,
          role: 'assistant',
          content,
          timestamp: new Date(),
        }]);
        setIsPrescriptionProcessing(false);
        return;
      }

      // Header info
      content += `## 📋 Prescription Analysis Results\n\n`;
      if (patient) content += `**Patient:** ${patient}\n`;
      if (doctor) content += `**Doctor:** ${doctor}\n`;
      if (diagnosis) content += `**Diagnosis:** ${diagnosis}\n`;
      content += `**Total Medicines Found:** ${medicinesFound}\n\n`;

      if (validation?.requiredManualReview) {
        content += `### ⏳ Pharmacist Approval Required\n\n`;
        content += `Your prescription needs manual pharmacist validation before ordering can continue.\n\n`;
        if (Array.isArray(validation.missing) && validation.missing.length > 0) {
          content += `**Missing checks:**\n`;
          validation.missing.forEach((item) => {
            content += `- ${item}\n`;
          });
          content += `\n`;
        }
        if (Array.isArray(validation.flagged) && validation.flagged.length > 0) {
          content += `**Flagged checks:**\n`;
          validation.flagged.forEach((item) => {
            content += `- ${item}\n`;
          });
          content += `\n`;
        }
      } else if (validation?.canProceedToNextStep) {
        content += `### ✅ Prescription Validated\n\n`;
        content += `Doctor details and authenticity checks passed. Proceeding to order flow.\n\n`;
      }

      // Medical abbreviations
      if (abbreviations && Object.keys(abbreviations).length > 0) {
        content += `### 🔤 Medical Abbreviations\n\n`;
        Object.entries(abbreviations).forEach(([abbr, meaning]) => {
          content += `**${abbr}** — ${meaning}\n`;
        });
        content += `\n`;
      }

      // Available medicines
      if (available.length > 0) {
        content += `### ✅ Available in Stock (${available.length})\n\n`;
        available.forEach((med, i) => {
          content += `**${i + 1}. ${med.matchedName}** — ₹${med.price}\n`;
          content += `   📦 Stock: ${med.stockQuantity} | Qty: ${med.quantity} | Form: ${med.form}\n`;
          if (med.frequency) content += `   ⏰ Frequency: ${med.frequency}\n`;
          if (med.duration) content += `   📅 Duration: ${med.duration}\n`;

          // Dosage info from Ollama
          const info = findDosageInfo(dosageInfo, med.prescriptionName, med.matchedName);
          if (info) {
            content += `   💊 **Usage:** ${info.usage || 'N/A'}\n`;
            content += `   🍽️ **When to eat:** ${info.when_to_eat || 'N/A'}\n`;
            content += `   🕐 **Schedule:** ${info.schedule || 'N/A'}\n`;
            if (info.precautions) content += `   ⚠️ **Precautions:** ${info.precautions}\n`;
            if (info.side_effects) content += `   🔄 **Side effects:** ${info.side_effects}\n`;
          }
          content += `\n`;
        });
      }

      // Unavailable medicines  
      if (unavailable.length > 0) {
        content += `### ❌ Not Available (${unavailable.length})\n\n`;
        unavailable.forEach((med, i) => {
          content += `**${i + 1}. ${med.prescriptionName}** — ${med.reason || 'Not in inventory'}\n`;

          // Still show dosage info from Ollama even for unavailable
          const info = findDosageInfo(dosageInfo, med.prescriptionName);
          if (info) {
            content += `   💊 **Usage:** ${info.usage || 'N/A'}\n`;
            content += `   🍽️ **When to eat:** ${info.when_to_eat || 'N/A'}\n`;
            content += `   🕐 **Schedule:** ${info.schedule || 'N/A'}\n`;
          }
          content += `\n`;
        });
      }

      // Add assistant message with results
      setMessages((prev) => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        content,
        type: 'prescription_ocr_result',
        prescriptionData: { available, unavailable, dosageInfo, abbreviations },
        timestamp: new Date(),
      }]);

      // Auto-add available medicines to cart and trigger order flow only after validation passes
      if (available.length > 0 && validation?.canProceedToNextStep) {
        // Directly add items to cart (bypasses step-by-step selection)
        const cartEntries = available.map((med) => ({
          _id: med.medicineId,
          name: med.matchedName,
          price: med.price,
          form: med.form,
          stockQuantity: med.stockQuantity,
          genericName: med.genericName || '',
          category: med.category || '',
          quantity: med.quantity || 1,
        }));
        orderFlow.setCartItems((prev) => {
          const merged = [...prev];
          for (const item of cartEntries) {
            const idx = merged.findIndex((m) => m._id?.toString() === item._id?.toString());
            if (idx >= 0) {
              merged[idx] = { ...merged[idx], quantity: merged[idx].quantity + item.quantity };
            } else {
              merged.push(item);
            }
          }
          return merged;
        });
        // Jump directly to CART_REVIEW step
        orderFlow.setStep(orderFlow.STEPS.CART_REVIEW);
        // Show cart confirmation message
        const cartTotal = available.reduce((s, m) => s + (m.price * (m.quantity || 1)), 0);
        const cartMsg = `🛒 **${available.length} medicine(s) added to your cart!**\nSubtotal: ₹${cartTotal.toFixed(2)}\n\nClick **"Proceed to Checkout"** below or say "checkout" to continue with your order.`;

        setMessages((prev) => [...prev, {
          id: Date.now() + 2,
          role: 'assistant',
          content: cartMsg,
          timestamp: new Date(),
        }]);
      } else if (available.length > 0 && validation?.requiredManualReview) {
        setMessages((prev) => [...prev, {
          id: Date.now() + 2,
          role: 'assistant',
          content: '⏳ I found medicines in stock. I will keep checking your prescription status and continue automatically once pharmacist approval is done.',
          timestamp: new Date(),
        }]);
        startPrescriptionApprovalWatcher(prescriptionId);
      }

    } catch (err) {
      console.error('Prescription OCR error:', err);
      setMessages((prev) => [...prev, {
        id: Date.now() + 1,
        role: 'assistant',
        content: `❌ Failed to analyze prescription: ${err.message || 'Unknown error'}. Please try again with a clearer image.`,
        timestamp: new Date(),
      }]);
    } finally {
      setIsPrescriptionProcessing(false);
    }
  };

  // Helper: find dosage info from Ollama response (handles fuzzy key matching)
  const findDosageInfo = (dosageInfo, ...names) => {
    if (!dosageInfo || typeof dosageInfo !== 'object') return null;
    for (const name of names) {
      if (!name) continue;
      // Exact match
      if (dosageInfo[name]) return dosageInfo[name];
      // Case-insensitive match
      const lower = name.toLowerCase();
      for (const key of Object.keys(dosageInfo)) {
        if (key.toLowerCase() === lower) return dosageInfo[key];
        if (key.toLowerCase().includes(lower) || lower.includes(key.toLowerCase())) return dosageInfo[key];
      }
    }
    return null;
  };

  const handleUploadPrescription = async () => {
    if (!uploadedFile) {
      toast.error('Please select a file');
      return;
    }

    setIsUploading(true);
    try {
      // Step 1 — Upload the file, get prescriptionId back
      const formData = new FormData();
      formData.append('prescription', uploadedFile);
      const uploadResult = await prescriptionService.upload(formData);
      const prescriptionId = uploadResult?.prescriptionId || uploadResult?._id || uploadResult?.id;

      if (prescriptionId) {
        orderFlow.setPrescriptionId(prescriptionId);
      }

      toast.success('Prescription uploaded! Analyzing…');
      setIsUploadModalOpen(false);
      setUploadedFile(null);

      // Show a "uploading" user message immediately
      const userMessage = {
        id: Date.now(),
        role: 'user',
        content: '📋 I have uploaded my prescription. Analyzing it now…',
        timestamp: new Date(),
      };
      setMessages((prev) => [...prev, userMessage]);

      // Step 2 — Call Gemini analyze (this triggers OCR + cart auto-fill)
      let analyzeResult = null;
      if (prescriptionId) {
        try {
          analyzeResult = await prescriptionService.analyze(prescriptionId);
        } catch (analyzeErr) {
          console.error('Prescription analyze error:', analyzeErr);
        }
      }

      // Step 3 — Build a rich assistant reply based on analysis results
      let assistantContent = '';
      if (analyzeResult) {
        const added = analyzeResult.cartAutoFill?.added || [];
        const notFound = analyzeResult.cartAutoFill?.notFound || [];
        const medicines = analyzeResult.extractedData?.medicines || [];
        const total = medicines.length || added.length + notFound.length;
        const needsManualReview = analyzeResult.validation?.requiredManualReview || analyzeResult.validationStatus === 'manual_review_required';

        if (total === 0) {
          assistantContent = `📋 I analyzed your prescription but couldn't extract any medicines automatically. Please type the medicine names and I'll help you order them.`;
        } else if (needsManualReview) {
          assistantContent = `⏳ **Prescription sent for pharmacist approval.** I found **${total} medicine(s)**, but ordering will continue only after pharmacist validates doctor details and authenticity.`;
          if (analyzeResult.prescriptionId) {
            orderFlow.setPrescriptionId(analyzeResult.prescriptionId);
            startPrescriptionApprovalWatcher(analyzeResult.prescriptionId);
          }

          const missing = analyzeResult.validation?.missing || [];
          const flagged = analyzeResult.validation?.flagged || [];
          if (missing.length > 0) {
            assistantContent += `\n\n**Missing checks:**`;
            missing.forEach((item) => {
              assistantContent += `\n• ${item}`;
            });
          }
          if (flagged.length > 0) {
            assistantContent += `\n\n**Flagged checks:**`;
            flagged.forEach((item) => {
              assistantContent += `\n• ${item}`;
            });
          }
        } else {
          assistantContent = `✅ **Prescription Analyzed!** I found **${total} medicine(s)**:\n\n`;

          if (added.length > 0) {
            assistantContent += `**Added to your cart (${added.length}):**\n`;
            added.forEach((m) => {
              assistantContent += `• ${m.name || m.medicineName || m} — ₹${m.price || '—'}\n`;
            });
            assistantContent += `\n`;
          }

          if (notFound.length > 0) {
            assistantContent += `**Not found in inventory (${notFound.length}):**\n`;
            notFound.forEach((name) => {
              assistantContent += `• ${typeof name === 'string' ? name : name.name || name}\n`;
            });
            assistantContent += `\n`;
          }

          if (added.length > 0) {
            assistantContent += `Your cart has been updated. Would you like to **proceed to checkout** or add more medicines?`;
          } else {
            assistantContent += `None of the extracted medicines are currently in stock. Please type any medicine name and I'll search our inventory for you.`;
          }
        }
      } else {
        assistantContent = `📋 Prescription uploaded! I wasn't able to auto-analyze it. Please type the medicine names and quantities and I'll add them to your cart.`;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          role: 'assistant',
          content: assistantContent,
          timestamp: new Date(),
          type: 'prescription_result',
        },
      ]);

      // Step 4 — Also notify the active chat session so the LLM has context
      setIsLoading(true);
      try {
        let sid = activeSessionId;
        if (!sid) {
          const session = await chatService.startSession();
          sid = session.sessionId;
          setActiveSessionId(sid);
          setSession(sid);
        }
        const summaryMsg = analyzeResult
          ? `Prescription analyzed: ${(analyzeResult.cartAutoFill?.added || []).length} medicines added to cart, ${(analyzeResult.cartAutoFill?.notFound || []).length} not found.`
          : 'Prescription uploaded but analysis was unavailable.';
        await chatService.sendMessage({ sessionId: sid, message: summaryMsg });
      } catch (_) { /* non-critical */ }

    } catch (error) {
      console.error('Upload error:', error);
      toast.error(t('chat.failedUpload'));
    } finally {
      setIsUploading(false);
      setIsLoading(false);
    }
  };

  // Extracted medicines from messages (for context panel)
  const extractedMedicines = messages
    .filter((m) => m.type === 'medicine_extraction')
    .flatMap((m) => m.data?.medicines || []);

  // Order progress (for context panel)
  const orderProgress = {
    extraction: messages.some((m) => m.type === 'medicine_extraction'),
    safety: messages.some((m) => m.type === 'safety_result'),
    orderCreated: messages.some((m) => m.type === 'order_summary'),
    payment: false, // Would be set from order status
  };

  return (
    <div className="flex h-[calc(100vh-64px)] bg-gradient-to-br from-brand.white via-brand.blue/5 to-brand.green/5">
      {/* LEFT: Chat History Panel */}
      <ChatHistoryPanel
        onSessionSelect={handleLoadSession}
        currentSessionId={selectedSessionId}
        isOpen={true}
      />

      {/* CENTER: Messages */}
      <div className="flex flex-1 flex-col bg-white/50 backdrop-blur">
        {/* Enhanced Header */}
        <div className="border-b border-gray-200/50 bg-gradient-to-r from-brand.blue/10 to-brand.green/10 px-6 py-4 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Bot className="h-6 w-6 text-gray-900" />
              </div>
              <div>
                <p className="text-lg font-bold text-gray-900">MediBot — MediMart Assistant</p>
                <span className="flex items-center gap-2 text-sm text-gray-600">
                  <span className="inline-block h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  {isVoiceMode ? '🎤 Voice Mode Active — listening for your commands' : 'Ask, speak, or upload a prescription'}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Button
                variant="secondary"
                size="sm"
                icon={Plus}
                onClick={handleNewChat}
                className="border-blue-200 text-blue-700 hover:bg-blue-50"
              >
                {t('chat.newChat')}
              </Button>
              {messages.length > 0 && (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Save}
                  onClick={() => setShowSavePrompt(true)}
                  className="border-green-200 text-green-700 hover:bg-green-50"
                >
                  Save Chat
                </Button>
              )}
              {activeSessionId && (
                <Badge className="bg-green-100 text-green-700 border-green-200">
                  Session: {activeSessionId.slice(0, 8)}
                </Badge>
              )}
            </div>
          </div>
        </div>

        {/* Messages Area */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6 relative">
          {/* Small voice listening indicator */}
          {isListening && (
            <div className="sticky top-2 z-20 flex justify-center">
              <div className="flex items-center gap-2 rounded-full bg-green-600 px-4 py-2 shadow-lg text-white text-sm font-medium">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-white" />
                </span>
                🎤 {t('chat.listening')}
              </div>
            </div>
          )}

          {messages.length === 0 && !isListening && symptomFlow.symptomStep === symptomFlow.SYMPTOM_STEPS.IDLE && !showSymptomPrompt && (
            <div className="flex h-full items-center justify-center">
              <div className="w-full max-w-lg">
                <div className="text-center mb-6">
                  <Pill className="mx-auto h-16 w-16 text-brand.green/30 mb-4" />
                  <h2 className="text-xl font-bold text-gray-800 mb-2">Welcome to MediMart! 🌿</h2>
                  <p className="text-gray-500">I'm MediBot — type, speak, or upload a prescription to get started!</p>
                </div>
                <GreetingOptions onSelect={async (option) => {
                  const result = await orderFlow.handleGreetingSelect(option);
                  if (result?.type === 'user_action') {
                    setMessages(prev => [
                      ...prev,
                      { id: Date.now(), role: 'user', content: result.text },
                      { id: Date.now() + 1, role: 'assistant', content: 'Great! Let me show you our available medicines.', type: 'order_flow' },
                    ]);
                  } else if (result?.type === 'redirect') {
                    toast(result.text, { icon: '🛠️' });
                  } else if (result?.type === 'questions') {
                    setMessages(prev => [
                      ...prev,
                      { id: Date.now(), role: 'assistant', content: result.text },
                    ]);
                  }
                }} />
              </div>
            </div>
          )}
          {messages.map((message, idx) => {
            const isUser = message.role === 'user';
            return (
              <div
                key={message.id}
                className={`flex animate-fadeInUp ${isUser ? 'justify-end' : 'items-start gap-3'}`}
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                {!isUser && (
                  <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                    <Pill className="h-5 w-5 text-gray-900" />
                  </div>
                )}
                <div
                  className={`max-w-2xl rounded-2xl px-5 py-3 shadow-md transition-all ${
                    isUser
                      ? 'bg-gradient-to-r from-brand.green to-brand.greenDark text-gray-900 font-medium'
                      : 'border border-gray-200/50 bg-white/95 backdrop-blur text-gray-800 hover:shadow-lg'
                  }`}
                >
                  <MessageTypeRenderer message={message} />
                </div>
                {isUser && (
                  <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-gray-300 to-gray-400 shadow-lg">
                    <User className="h-5 w-5 text-gray-900" />
                  </div>
                )}
              </div>
            );
          })}
          {isLoading && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="rounded-2xl border border-gray-200/50 bg-white/95 backdrop-blur px-5 py-3 shadow-md">
                <div className="flex items-center gap-2">
                  <Spinner size="sm" />
                  <span className="text-sm text-gray-600">{t('chat.thinking')}</span>
                </div>
              </div>
            </div>
          )}

          {/* ── Symptom Consultation Flow ──────────────────────────── */}
          {showSymptomPrompt && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-indigo-500 shadow-lg">
                <Pill className="h-5 w-5 text-white" />
              </div>
              <div className="max-w-2xl">
                <SymptomPrompt
                  detectedText={detectedSymptomText}
                  onConfirm={() => {
                    setShowSymptomPrompt(false);
                    symptomFlow.startSymptomFlow(detectedSymptomText);
                    setMessages((prev) => [...prev, {
                      id: Date.now(),
                      role: 'assistant',
                      content: '🩺 Great! Let me help you find the right medicine. I need a few details first.',
                      timestamp: new Date(),
                    }]);
                  }}
                  onDismiss={() => {
                    setShowSymptomPrompt(false);
                    setDetectedSymptomText('');
                    // Continue with normal streaming
                    setIsLoading(true);
                    if (activeSessionId) {
                      doStreamMessage(activeSessionId, detectedSymptomText);
                    }
                  }}
                />
              </div>
            </div>
          )}

          {symptomFlow.symptomStep === symptomFlow.SYMPTOM_STEPS.ASK_AGE && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-indigo-500 shadow-lg">
                <Pill className="h-5 w-5 text-white" />
              </div>
              <div className="max-w-2xl">
                <AskAgePrompt />
              </div>
            </div>
          )}

          {symptomFlow.symptomStep === symptomFlow.SYMPTOM_STEPS.ASK_ALLERGIES && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-indigo-500 shadow-lg">
                <Pill className="h-5 w-5 text-white" />
              </div>
              <div className="max-w-2xl">
                <AskAllergiesPrompt />
              </div>
            </div>
          )}

          {symptomFlow.symptomStep === symptomFlow.SYMPTOM_STEPS.PROCESSING && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-indigo-500 shadow-lg">
                <Pill className="h-5 w-5 text-white" />
              </div>
              <div className="max-w-2xl">
                <SymptomProcessing />
              </div>
            </div>
          )}

          {symptomFlow.symptomStep === symptomFlow.SYMPTOM_STEPS.SHOW_RESULTS && symptomFlow.consultResult && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-400 to-indigo-500 shadow-lg">
                <Pill className="h-5 w-5 text-white" />
              </div>
              <div className="max-w-2xl w-full">
                <SymptomResults
                  data={symptomFlow.consultResult}
                  onAddToCart={() => {
                    // Add available medicines to cart and start order flow
                    const available = symptomFlow.consultResult.available || [];
                    if (available.length > 0) {
                      const parseQty = (v) => { const n = typeof v === 'number' ? v : parseInt(String(v).match(/(\d+)/)?.[1] || '1', 10); return (!n || isNaN(n) || n < 1) ? 1 : n; };
                      const cartEntries = available.map((med) => ({
                        _id: med.medicineId,
                        name: med.matchedName,
                        price: Number(med.price) || 0,
                        form: med.form || 'tablet',
                        stockQuantity: med.stockQuantity,
                        genericName: med.genericName || '',
                        category: med.category || '',
                        quantity: parseQty(med.quantity),
                      }));
                      orderFlow.setCartItems((prev) => {
                        const merged = [...prev];
                        for (const item of cartEntries) {
                          const idx = merged.findIndex((m) => m._id?.toString() === item._id?.toString());
                          if (idx >= 0) {
                            merged[idx] = { ...merged[idx], quantity: merged[idx].quantity + item.quantity };
                          } else {
                            merged.push(item);
                          }
                        }
                        return merged;
                      });
                      orderFlow.setStep(orderFlow.STEPS.CART_REVIEW);
                      const cartTotal = available.reduce((s, m) => s + ((Number(m.price) || 0) * parseQty(m.quantity)), 0);
                      setMessages((prev) => [...prev, {
                        id: Date.now(),
                        role: 'assistant',
                        content: `🛒 **${available.length} medicine(s) added to your cart!**\nSubtotal: ₹${cartTotal.toFixed(2)}\n\nClick **"Proceed to Checkout"** below or type "checkout" to continue with your order.`,
                        timestamp: new Date(),
                      }]);
                    }
                    symptomFlow.resetSymptomFlow();
                  }}
                  onDismiss={() => {
                    symptomFlow.resetSymptomFlow();
                    setMessages((prev) => [...prev, {
                      id: Date.now(),
                      role: 'assistant',
                      content: 'No problem! Feel free to ask me anything else. 😊',
                      timestamp: new Date(),
                    }]);
                  }}
                />
              </div>
            </div>
          )}

          {/* ── Interactive Order Flow ─────────────────────────────── */}
          {orderFlow.step === orderFlow.STEPS.MEDICINE_SELECT && messages.length > 0 && symptomFlow.symptomStep === symptomFlow.SYMPTOM_STEPS.IDLE && !showSymptomPrompt && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-2xl">
                <MedicineSelectOptions
                  medicines={orderFlow.featuredMeds}
                  onSelect={(med) => {
                    const result = orderFlow.handleMedicineSelect(med);
                    if (result?.type === 'prescription_required') {
                      setMessages(prev => [...prev, {
                        id: Date.now(),
                        role: 'assistant',
                        content: `This medicine requires a validated prescription. Please upload your prescription in chat and I will continue the prescription workflow automatically.`,
                      }]);
                    } else {
                      setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: `Selected: ${med.name}` }]);
                    }
                  }}
                  onOther={() => {
                    orderFlow.handleOtherSearch();
                    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: '🔍 Search for other medicines' }]);
                  }}
                />
              </div>
            </div>
          )}

          {orderFlow.step === orderFlow.STEPS.MEDICINE_SEARCH && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-2xl w-full">
                <div className="mt-3">
                  <p className="text-sm font-bold text-gray-700 mb-2">🔍 Search for a medicine:</p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Type medicine name..."
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && searchInput.trim()) {
                          orderFlow.searchMedicines(searchInput.trim());
                        }
                      }}
                      className="flex-1 px-3 py-2 border-2 border-gray-200 rounded-lg text-sm focus:border-green-500 focus:ring-1 focus:ring-green-500 outline-none"
                    />
                    <button
                      onClick={() => searchInput.trim() && orderFlow.searchMedicines(searchInput.trim())}
                      className="px-4 py-2 bg-green-500 text-white rounded-lg text-sm font-bold hover:bg-green-600"
                    >
                      <Search className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                <MedicineSearchResults
                  results={orderFlow.searchResults}
                  isLoading={orderFlow.isSearching}
                  onSelect={(med) => {
                    const result = orderFlow.handleMedicineSelect(med);
                    if (result?.type === 'prescription_required') {
                      setMessages(prev => [...prev, {
                        id: Date.now(),
                        role: 'assistant',
                        content: `This medicine requires a validated prescription. Please upload your prescription in chat and I will continue the prescription workflow automatically.`,
                      }]);
                    } else {
                      setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: `Selected: ${med.name}` }]);
                    }
                  }}
                />
              </div>
            </div>
          )}

          {orderFlow.step === orderFlow.STEPS.QUANTITY && orderFlow.selectedMedicine && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-md">
                <QuantitySelector
                  medicine={orderFlow.selectedMedicine}
                  onConfirm={(qty) => {
                    const addResult = orderFlow.handleAddToCart(qty);
                    if (addResult?.type === 'prescription_required') {
                      setMessages(prev => [...prev, {
                        id: Date.now(),
                        role: 'assistant',
                        content: `This medicine requires a validated prescription. Please upload your prescription in chat and I will continue the prescription workflow automatically.`,
                      }]);
                      return;
                    }
                    setMessages(prev => [...prev, {
                      id: Date.now(),
                      role: 'assistant',
                      content: `✅ Added ${orderFlow.selectedMedicine.name} × ${qty} to cart! (₹${(orderFlow.selectedMedicine.price * qty).toFixed(2)})`,
                    }]);
                  }}
                  onCancel={() => orderFlow.goBack()}
                />
              </div>
            </div>
          )}

          {orderFlow.step === orderFlow.STEPS.CART_REVIEW && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-lg">
                <CartReview
                  cartItems={orderFlow.cartItems}
                  onAddMore={() => orderFlow.handleAddMore()}
                  onCheckout={() => {
                    orderFlow.handleCheckout();
                    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: '📋 Proceeding to checkout...' }]);
                  }}
                  onRemove={(idx) => orderFlow.handleRemoveFromCart(idx)}
                />
              </div>
            </div>
          )}

          {orderFlow.step === orderFlow.STEPS.ADDRESS && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-lg">
                <AddressForm
                  onSubmit={(addr) => {
                    orderFlow.handleAddressSubmit(addr);
                    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: `📍 Address: ${addr.street}, ${addr.city}` }]);
                  }}
                  onBack={() => orderFlow.goBack()}
                />
              </div>
            </div>
          )}

          {orderFlow.step === orderFlow.STEPS.DELIVERY && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-lg">
                <DeliveryOptionSelector
                  onSelect={(opt, charge) => {
                    orderFlow.handleDeliverySelect(opt, charge);
                    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: `🚚 Delivery: ${opt} ${charge > 0 ? `(₹${charge})` : '(Free)'}` }]);
                  }}
                  onBack={() => orderFlow.goBack()}
                />
              </div>
            </div>
          )}

          {orderFlow.step === orderFlow.STEPS.PAYMENT && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-lg">
                <PaymentMethodSelector
                  onSelect={(method) => {
                    orderFlow.handlePaymentSelect(method);
                    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: `💳 Payment: ${method === 'razorpay' ? 'Online (Razorpay)' : 'Cash on Delivery'}` }]);
                  }}
                  onBack={() => orderFlow.goBack()}
                />
              </div>
            </div>
          )}

          {orderFlow.step === orderFlow.STEPS.SUMMARY && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-lg">
                <OrderSummary
                  cartItems={orderFlow.cartItems}
                  address={orderFlow.address}
                  delivery={orderFlow.deliveryOption}
                  payment={orderFlow.paymentMethod}
                  deliveryCharge={orderFlow.deliveryCharge}
                  isCreating={orderFlow.isCreatingOrder}
                  onConfirm={async () => {
                    const result = await orderFlow.handlePlaceOrder();
                    if (result) {
                      if (result.requiresPrescription) {
                        setMessages(prev => [...prev, {
                          id: Date.now(),
                          role: 'assistant',
                          content: `This medicine requires a validated prescription. Please upload your prescription in chat and I will continue the prescription workflow automatically.`,
                        }]);
                        return;
                      }
                      setMessages(prev => [...prev, {
                        id: Date.now(),
                        role: 'assistant',
                        content: `🎉 Order ${result.orderId} placed successfully! Total: ₹${result.total?.toFixed(2)}`,
                      }]);
                      // Auto-save conversation with order ID as title
                      setTimeout(() => {
                        saveCurrentSession(`Order ${result.orderId}`);
                      }, 500);
                    }
                  }}
                  onBack={() => orderFlow.goBack()}
                />
              </div>
            </div>
          )}

          {(orderFlow.step === orderFlow.STEPS.POST_ORDER || orderFlow.step === orderFlow.STEPS.RAZORPAY) && orderFlow.orderResult && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-lg">
                <PostOrderActions
                  orderId={orderFlow.orderResult.orderId}
                  orderDbId={orderFlow.orderResult.orderDbId}
                />
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Enhanced Input Area */}
        <div className="border-t border-gray-200/50 bg-white/80 backdrop-blur p-4">
          {/* Voice Mode status bar */}
          {isVoiceMode && (
            <div className="mb-2 flex items-center gap-2 rounded-xl bg-green-600 px-4 py-2 text-white text-sm font-semibold shadow">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-white" />
              </span>
              🎤 Voice Mode Active — {isListening ? 'Listening...' : 'Speak to order medicines step by step'}
              <button onClick={handleToggleVoiceMode} className="ml-auto text-white/80 hover:text-white font-bold text-xs border border-white/40 rounded px-2 py-0.5">Stop</button>
            </div>
          )}

          {/* Prescription Processing Bar */}
          {isPrescriptionProcessing && (
            <div className="mb-2 flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 px-4 py-2.5 text-white text-sm font-semibold shadow-lg animate-pulse">
              <Spinner size="sm" />
              <span>🔬 Analyzing prescription... Extracting medicines & checking inventory</span>
            </div>
          )}

          {/* Attached Image Preview */}
          {attachedPreview && (
            <div className="mb-2 flex items-center gap-3 rounded-xl border-2 border-blue-300 bg-blue-50 px-4 py-2.5 shadow-sm">
              <img 
                src={attachedPreview} 
                alt="Prescription preview" 
                className="h-14 w-14 rounded-lg object-cover border border-blue-200 shadow-sm"
              />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-blue-900 truncate">📋 {attachedImage?.name}</p>
                <p className="text-xs text-blue-600">{(attachedImage?.size / 1024).toFixed(0)} KB — Click Send to analyze prescription</p>
              </div>
              <button
                onClick={clearAttachedImage}
                className="flex-shrink-0 p-1.5 rounded-full hover:bg-red-100 text-red-500 hover:text-red-700 transition-colors"
                title="Remove attachment"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          <div className="flex gap-3">
            <div className="flex flex-1 items-center gap-2 rounded-xl border-2 border-gray-200 bg-white/90 backdrop-blur px-4 py-3 focus-within:border-brand.green focus-within:shadow-lg focus-within:ring-2 focus-within:ring-brand.green/20 transition-all">
              <button
                type="button"
                className={`transition-colors ${isListening ? 'text-green-500 animate-pulse' : 'text-gray-500 hover:text-brand.green'}`}
                onClick={handleToggleVoice}
                disabled={!recognitionRef.current}
                aria-label="Voice input"
                title={isListening ? 'Listening...' : 'Click for single voice input'}
              >
                <Mic className="h-5 w-5" />
              </button>

              {/* Prescription Image Attach Button */}
              <button
                type="button"
                className={`transition-colors ${attachedImage ? 'text-blue-500' : 'text-gray-500 hover:text-blue-500'}`}
                onClick={() => attachInputRef.current?.click()}
                title="Attach prescription image (JPG/PNG/WEBP)"
                disabled={isPrescriptionProcessing}
              >
                <Paperclip className="h-5 w-5" />
              </button>
              <input
                ref={attachInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/jpg"
                onChange={handleAttachImage}
                className="hidden"
              />

              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={
                  attachedImage
                    ? '📋 Prescription attached — click Send to analyze'
                    : isListening
                      ? '👂 Listening... speak now'
                      : isVoiceMode
                        ? '🎤 Voice Mode ON — speak your command'
                        : '💬 Type, speak, or 📎 attach a prescription image...'
                }
                className="flex-1 border-none bg-transparent px-2 py-1 outline-none placeholder-gray-400"
              />
            </div>
            {/* Voice Mode toggle button */}
            <button
              type="button"
              onClick={handleToggleVoiceMode}
              title={isVoiceMode ? 'Turn off voice mode' : 'Turn on voice mode (hands-free ordering)'}
              className={`flex items-center gap-1.5 rounded-xl px-4 py-3 text-sm font-bold shadow-lg transition-all ${
                isVoiceMode
                  ? 'bg-green-600 text-white hover:bg-green-700'
                  : 'bg-gray-100 text-gray-600 hover:bg-green-50 hover:text-green-700 border border-gray-200'
              }`}
            >
              <Mic className={`h-4 w-4 ${isVoiceMode ? 'animate-pulse' : ''}`} />
              <span className="hidden sm:inline">{isVoiceMode ? 'Voice ON' : 'Voice'}</span>
            </button>
            <Button
              size="lg"
              className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-gray-900 shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
              icon={Upload}
              onClick={() => setIsUploadModalOpen(true)}
              title="Upload prescription (modal)"
            />
            <Button
              size="lg"
              className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
              icon={Send}
              onClick={() => handleSend()}
              disabled={(!input.trim() && !attachedImage) || isLoading || isPrescriptionProcessing}
            >
              {attachedImage ? '📋 Analyze' : t('chat.send')}
            </Button>
          </div>
        </div>
      </div>

      {/* RIGHT: Enhanced Context Panel */}
      <div className="w-80 space-y-4 border-l border-gray-200/50 bg-white/90 backdrop-blur p-4 overflow-y-auto">
        {/* Session Card */}
        <Card className="overflow-hidden border-0 bg-gradient-to-br from-blue-50 to-blue-100/50 shadow-lg">
          <div className="border-b border-blue-200/50 p-4 bg-gradient-to-r from-brand.blue/20 to-brand.blueLight/20">
            <p className="text-sm font-bold text-brand.blue">📋 Current Session</p>
          </div>
          <div className="p-4">
            {activeSessionId ? (
              <p className="font-mono text-xs text-gray-700 bg-white/50 rounded px-2 py-1">{activeSessionId}</p>
            ) : (
              <p className="text-sm text-gray-500">No active session</p>
            )}
          </div>
        </Card>

        {/* Order Progress Card */}
        {(orderProgress.extraction ||
          orderProgress.safety ||
          orderProgress.orderCreated ||
          orderFlow.step !== orderFlow.STEPS.GREETING) && (
          <Card className="overflow-hidden border-0 bg-gradient-to-br from-green-50 to-green-100/50 shadow-lg">
            <div className="border-b border-green-200/50 p-4 bg-gradient-to-r from-brand.green/20 to-brand.greenDark/20">
              <p className="text-sm font-bold text-brand.green">✨ Order Progress</p>
            </div>
            <div className="p-4 space-y-3">
              {[
                { label: 'Medicine Selection', status: orderFlow.step !== orderFlow.STEPS.GREETING && orderFlow.step !== orderFlow.STEPS.MEDICINE_SELECT && orderFlow.step !== orderFlow.STEPS.MEDICINE_SEARCH },
                { label: 'Cart Review', status: ['address', 'delivery', 'payment', 'summary', 'razorpay', 'post_order'].includes(orderFlow.step) },
                { label: 'Checkout Details', status: ['payment', 'summary', 'razorpay', 'post_order'].includes(orderFlow.step) },
                { label: 'Payment', status: orderFlow.step === 'post_order' || orderFlow.step === 'razorpay' },
                { label: 'Order Placed', status: orderFlow.step === 'post_order' },
              ].map((step, idx) => (
                <div key={idx} className="flex items-center gap-3 p-2 rounded-lg hover:bg-white/50 transition-colors">
                  <div>
                    {step.status ? (
                      <div className="flex h-6 w-6 items-center justify-center rounded-full bg-green-500 text-gray-900 animate-scaleIn">
                        <CheckCircle2 className="h-4 w-4" />
                      </div>
                    ) : (
                      <div className="h-6 w-6 rounded-full border-2 border-gray-300 flex items-center justify-center">
                        <Clock className="h-3 w-3 text-gray-400" />
                      </div>
                    )}
                  </div>
                  <span className={`text-sm font-medium ${step.status ? 'text-green-700' : 'text-gray-600'}`}>
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        )}

        {/* Cart Items in Sidebar */}
        {orderFlow.cartItems.length > 0 && (
          <Card className="overflow-hidden border-0 bg-gradient-to-br from-blue-50 to-blue-100/50 shadow-lg">
            <div className="border-b border-blue-200/50 p-4 bg-gradient-to-r from-blue-200/30 to-cyan-200/30">
              <p className="text-sm font-bold text-blue-700">🛒 Cart ({orderFlow.cartItems.length} items)</p>
            </div>
            <div className="p-4 space-y-2">
              {orderFlow.cartItems.map((item, idx) => (
                <div key={idx} className="flex justify-between text-xs">
                  <span className="text-gray-700 truncate flex-1">{item.name}</span>
                  <span className="font-bold text-gray-900 ml-2">×{item.quantity}</span>
                </div>
              ))}
              <div className="pt-2 border-t border-blue-200 flex justify-between">
                <span className="text-xs font-medium text-gray-600">Total</span>
                <span className="text-sm font-bold text-blue-700">
                  ₹{orderFlow.cartItems.reduce((s, i) => s + i.price * i.quantity, 0).toFixed(2)}
                </span>
              </div>
            </div>
          </Card>
        )}

        {/* Extracted Medicines Card */}
        {extractedMedicines.length > 0 && (
          <Card className="overflow-hidden border-0 bg-gradient-to-br from-purple-50 to-purple-100/50 shadow-lg">
            <div className="border-b border-purple-200/50 p-4 bg-gradient-to-r from-purple-200/30 to-pink-200/30">
              <p className="text-sm font-bold text-purple-700">💊 Extracted Medicines</p>
            </div>
            <div className="p-4 flex flex-wrap gap-2">
              {extractedMedicines.map((med, idx) => (
                <Badge 
                  key={idx}
                  className="bg-purple-200 text-purple-700 border-purple-300 font-medium"
                >
                  {med.name}
                </Badge>
              ))}
            </div>
          </Card>
        )}
      </div>

      {/* Upload Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => {
          setIsUploadModalOpen(false);
          setUploadedFile(null);
        }}
        title={'📸 ' + t('chat.uploadPrescription')}
      >
        <div className="space-y-4">
          <p className="text-gray-600">Upload an image or PDF of your prescription for AI analysis</p>
          <FileUpload
            label={t('chat.selectImage')}
            accept="image/*,.pdf"
            onFileSelect={handleFileSelect}
          />
          {uploadedFile && (
            <div className="flex items-center justify-between rounded-lg bg-gradient-to-r from-green-50 to-green-100 border border-green-200 p-4">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-white">
                  <FileText className="h-5 w-5 text-green-600" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">{uploadedFile.name}</p>
                  <p className="text-xs text-gray-600">{(uploadedFile.size / 1024 / 1024).toFixed(2)} MB</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUploadedFile(null)}
                className="text-xs font-bold text-red-600 hover:text-red-700 hover:bg-red-50 px-2 py-1 rounded"
              >
                {t('chat.removeFile')}
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <Button
              fullWidth
              variant="outline"
              onClick={() => {
                setIsUploadModalOpen(false);
                setUploadedFile(null);
              }}
            >
              Cancel
            </Button>
            <Button
              fullWidth
              className="bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-gray-900 font-bold"
              onClick={handleUploadPrescription}
              disabled={!uploadedFile || isUploading}
              icon={isUploading ? undefined : Upload}
            >
              {isUploading ? (
                <div className="flex items-center gap-2">
                  <Spinner size="sm" />
                  <span>{t('chat.uploading')}</span>
                </div>
              ) : (
                t('chat.upload')
              )}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Save Session Modal */}
      <Modal
        isOpen={showSavePrompt}
        onClose={() => setShowSavePrompt(false)}
        title="💾 Save This Chat"
      >
        <div className="space-y-4">
          <p className="text-Gray-600">Save this conversation so you can return to it later. It will be stored in your browser.</p>
          <div>
            <label className="mb-2 block text-sm font-bold text-gray-700">Session Title (Optional)</label>
            <input
              type="text"
              placeholder={`Chat ${new Date().toLocaleDateString()}`}
              defaultValue={`Chat ${new Date().toLocaleDateString()}`}
              id="sessionTitle"
              className="w-full rounded-lg border-2 border-gray-200 bg-white/80 backdrop-blur px-4 py-2.5 text-sm font-medium focus:border-brand.green focus:outline-none focus:ring-2 focus:ring-brand.green/20 transition-all"
            />
          </div>
          <div className="flex gap-3">
            <Button
              variant="outline"
              fullWidth
              onClick={() => setShowSavePrompt(false)}
            >
              Cancel
            </Button>
            <Button
              fullWidth
              className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-bold"
              onClick={() => {
                const title = document.getElementById('sessionTitle')?.value;
                handleSaveSession(title);
              }}
              icon={Save}
            >
              Save Session
            </Button>
          </div>
          <div className="p-3 rounded-lg bg-blue-50 border border-blue-200">
            <p className="text-xs text-blue-700 font-medium">💡 Tip: Access your saved chats from the left sidebar anytime</p>
          </div>
        </div>
      </Modal>
    </div>
  );
}


