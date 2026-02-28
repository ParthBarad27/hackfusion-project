import { useState, useEffect, useRef } from 'react';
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
} from 'lucide-react';
import toast from 'react-hot-toast';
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

const isOrderRelatedMessage = (message) => {
  const lowerMessage = message.toLowerCase();
  const orderKeywords = ['order', 'buy', 'medicine', 'prescription', 'medication', 'remedy', 'treatment', 'price', 'cost', 'delivery', 'payment', 'proceed'];
  return orderKeywords.some(keyword => lowerMessage.includes(keyword));
};

const MessageTypeRenderer = ({ message, onAction }) => {
  const navigate = useNavigate();
  const { role } = useAuthStore();

  if (message.type === 'medicine_extraction') {
    return (
      <div className="mt-3 space-y-3 rounded-xl border border-white/30 bg-white/95 backdrop-blur p-4 shadow-lg">
        <div className="flex items-center gap-3 border-b border-gray-200/50 pb-3">
          <div className="p-2 rounded-lg bg-gradient-to-br from-brand.green/20 to-brand.greenDark/20">
            <Pill className="h-5 w-5 text-brand.green" />
          </div>
          <p className="font-bold text-gray-900">💊 Extracted Medicines</p>
        </div>
        
        <Table
          columns={[
            { key: 'name', label: 'Medicine' },
            { key: 'quantity', label: 'Qty' },
            { key: 'dosage', label: 'Dosage' },
            { key: 'form', label: 'Form' },
          ]}
          data={message.data?.medicines || []}
        />

        {message.data?.confidence && (
          <div className="rounded-lg bg-gradient-to-r from-green-50 to-green-100/50 p-3 border border-green-200/50">
            <div className="mb-2 flex justify-between text-sm">
              <span className="font-bold text-gray-700">Confidence Score</span>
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
              🔄 Available Alternatives:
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
            ✓ Proceed to Safety
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onAction?.('modify')}
            className="border-gray-300"
          >
            ✎ Modify
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onAction?.('cancel')}
            className="border-red-300 text-red-600 hover:bg-red-50"
          >
            ✕ Cancel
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
            <p className="font-bold text-gray-900">🔒 Safety Check Results</p>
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
            <p className="text-sm font-bold text-yellow-900">⏳ Our pharmacist will review your order within 2-4 hours.</p>
          </div>
        )}

        {decision === 'REJECTED' && message.data?.prescriptionRequired && (
          <div className="space-y-3 rounded-lg bg-gradient-to-r from-red-50 to-red-100/50 p-3 border border-red-200/50">
            <p className="text-sm font-bold text-red-700">
              📝 Prescription required to proceed with this order.
            </p>
            <FileUpload label="Upload Prescription" onFileSelect={() => {}} />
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
            <p className="font-bold text-gray-900">🛒 Order Summary</p>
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
            <p className="text-xs font-bold text-blue-900 uppercase tracking-wider">Pricing Breakdown</p>
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-700">Subtotal</span>
                <span className="font-bold text-gray-900">₹{pricing.subtotal}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-700">GST (12%)</span>
                <span className="font-bold text-gray-900">₹{pricing.gst}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-700">Delivery</span>
                <span className="font-bold text-gray-900">₹{pricing.delivery}</span>
              </div>
              <div className="flex justify-between border-t border-blue-200/50 pt-2 font-bold text-lg">
                <span className="text-blue-900">Total</span>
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
            💳 Proceed to Payment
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
          <FileUpload label="📸 Upload prescription" onFileSelect={() => {}} />
        </div>
      </div>
    );
  }

  // Default text message
  return (
    <div>
      <p className="text-sm leading-relaxed text-gray-900">
        {message.response || message.content}
        {message.streaming && (
          <span className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-gray-500 rounded-sm animate-pulse" />
        )}
      </p>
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
  const recognitionRef = useRef(null);

  // ── Order Flow Hook ──────────────────────────────────────────────────
  const orderFlow = useOrderFlow();
  const handleSendRef = useRef(null); // Ref to always hold latest handleSend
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

  // Auto-scroll when order flow step changes
  useEffect(() => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, 100);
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
    recognition.onend = () => setIsListening(false);
    recognition.onerror = (e) => {
      console.error('Speech recognition error:', e.error);
      setIsListening(false);
      if (e.error === 'not-allowed') {
        toast.error('Microphone permission denied. Please allow microphone access.');
      } else if (e.error === 'no-speech') {
        toast.error('No speech detected. Please try again.');
      }
    };
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || '')
        .join(' ')
        .trim();

      if (transcript && handleSendRef.current) {
        handleSendRef.current(transcript);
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
      },
      onError: (errMsg) => {
        setMessages((prev) => prev.filter((m) => m.id !== streamId));
        toast.error(errMsg || 'Failed to get response. Please try again.');
        setIsLoading(false);
      },
    });
  };

  const handleSend = async (overrideText) => {
    const text = (overrideText ?? input).trim();
    if (!text) return;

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

  const handleNewChat = async () => {
    try {
      isLoadedSessionRef.current = false;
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

    if (isListening) {
      recognition.stop();
      return;
    }

    try {
      recognition.start();
    } catch (e) {
      console.error('Failed to start voice recognition:', e);
      toast.error('Failed to start voice input. Please try again.');
    }
  };

  const handleFileSelect = (files) => {
    if (files) {
      const file = Array.isArray(files) ? files[0] : files;
      setUploadedFile(file);
    }
  };

  const handleUploadPrescription = async () => {
    if (!uploadedFile) {
      toast.error('Please select a file');
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append('prescription', uploadedFile);
      
      await prescriptionService.upload(formData);
      
      toast.success('Prescription uploaded successfully!');
      setIsUploadModalOpen(false);
      setUploadedFile(null);
      
      // Add a message to the chat
      const userMessage = {
        id: Date.now(),
        role: 'user',
        content: 'I have uploaded my prescription. Can you analyze it and suggest medicines?',
        timestamp: new Date(),
      };
      
      setMessages((prev) => [...prev, userMessage]);
      setIsLoading(true);
      
      // Ensure session exists
      if (!activeSessionId) {
        const session = await chatService.startSession();
        setActiveSessionId(session.sessionId);
        setSession(session.sessionId);
        
        const response = await chatService.sendMessage({
          sessionId: session.sessionId,
          message: 'I have uploaded a prescription. Can you analyze it?',
        });
        
        const assistantContent = response?.message || response?.content || '';
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            role: 'assistant',
            content: assistantContent,
            ...response,
          },
        ]);
      } else {
        const response = await chatService.sendMessage({
          sessionId: activeSessionId,
          message: 'I have uploaded a prescription. Can you analyze it?',
        });
        
        const assistantContent = response?.message || response?.content || '';
        setMessages((prev) => [
          ...prev,
          {
            id: Date.now() + 1,
            role: 'assistant',
            content: assistantContent,
            ...response,
          },
        ]);
      }
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload prescription');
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
                <p className="text-lg font-bold text-gray-900">KlugMed AI Assistant</p>
                <span className="flex items-center gap-2 text-sm text-gray-600">
                  <span className="inline-block h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  Ask anything about medicines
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
                New Chat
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
                🎤 Listening... speak now
              </div>
            </div>
          )}

          {messages.length === 0 && !isListening && (
            <div className="flex h-full items-center justify-center">
              <div className="w-full max-w-lg">
                <div className="text-center mb-6">
                  <Pill className="mx-auto h-16 w-16 text-brand.green/30 mb-4" />
                  <h2 className="text-xl font-bold text-gray-800 mb-2">Welcome to KlugMed Pharmacy! 👋</h2>
                  <p className="text-gray-500">How can I help you today?</p>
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
                  <span className="text-sm text-gray-600">AI is thinking...</span>
                </div>
              </div>
            </div>
          )}

          {/* ── Interactive Order Flow ─────────────────────────────── */}
          {orderFlow.step === orderFlow.STEPS.MEDICINE_SELECT && messages.length > 0 && (
            <div className="flex items-start gap-3 animate-fadeInUp">
              <div className="mt-1 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark shadow-lg">
                <Pill className="h-5 w-5 text-gray-900" />
              </div>
              <div className="max-w-2xl">
                <MedicineSelectOptions
                  medicines={orderFlow.featuredMeds}
                  onSelect={(med) => {
                    const result = orderFlow.handleMedicineSelect(med);
                    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: `Selected: ${med.name}` }]);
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
                    orderFlow.handleMedicineSelect(med);
                    setMessages(prev => [...prev, { id: Date.now(), role: 'user', content: `Selected: ${med.name}` }]);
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
                    orderFlow.handleAddToCart(qty);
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
          <div className="flex gap-3">
            <div className="flex flex-1 items-center gap-2 rounded-xl border-2 border-gray-200 bg-white/90 backdrop-blur px-4 py-3 focus-within:border-brand.green focus-within:shadow-lg focus-within:ring-2 focus-within:ring-brand.green/20 transition-all">
              <button
                type="button"
                className={`transition-colors ${isListening ? 'text-green-500 animate-pulse' : 'text-gray-500 hover:text-brand.green'}`}
                onClick={handleToggleVoice}
                disabled={!recognitionRef.current}
                aria-label="Voice input"
                title={isListening ? 'Listening...' : 'Click to use voice input'}
              >
                <Mic className="h-5 w-5" />
              </button>
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                placeholder={isListening ? '👂 Listening...' : '💬 Type or speak to ask about medicines...'}
                className="flex-1 border-none bg-transparent px-2 py-1 outline-none placeholder-gray-400"
              />
            </div>
            <Button
              size="lg"
              className="bg-gradient-to-r from-blue-500 to-blue-600 hover:from-blue-600 hover:to-blue-700 text-gray-900 shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
              icon={Upload}
              onClick={() => setIsUploadModalOpen(true)}
              title="Upload prescription"
            />
            <Button
              size="lg"
              className="bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-gray-900 font-bold shadow-lg hover:shadow-xl transition-all transform hover:scale-105"
              icon={Send}
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
            >
              Send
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
        title="📸 Upload Prescription"
      >
        <div className="space-y-4">
          <p className="text-gray-600">Upload an image or PDF of your prescription for AI analysis</p>
          <FileUpload
            label="Select prescription image or PDF"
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
                Remove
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
                  <span>Uploading...</span>
                </div>
              ) : (
                'Upload & Analyze'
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


