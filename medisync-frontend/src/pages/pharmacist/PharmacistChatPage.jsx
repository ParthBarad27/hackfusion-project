import { useState, useEffect, useRef, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Bot,
  User,
  Send,
  Mic,
  MicOff,
  Package,
  ClipboardList,
  FileText,
  BarChart2,
  AlertTriangle,
  CheckCircle,
  XCircle,
  RefreshCw,
  ChevronRight,
  TrendingDown,
  Layers,
  Activity,
  ShieldCheck,
  VolumeX,
  Square,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { pharmacistService } from '../../services/pharmacist.service';
import { inventoryService } from '../../services/inventory.service';
import { Badge } from '../../components/ui/Badge';
import { Spinner } from '../../components/ui/Spinner';
import { formatDate } from '../../utils/format';

// ── Workflow step constants ──────────────────────────────────────────────────
const STEPS = {
  IDLE: 'IDLE',
  // Pending Orders
  PENDING_ORDERS_LIST: 'PENDING_ORDERS_LIST',
  PENDING_ORDERS_ACTION: 'PENDING_ORDERS_ACTION',
  PENDING_ORDERS_REJECT_REASON: 'PENDING_ORDERS_REJECT_REASON',
  // Order History
  ORDER_HISTORY: 'ORDER_HISTORY',
  // Prescriptions
  PRESCRIPTIONS_LIST: 'PRESCRIPTIONS_LIST',
  PRESCRIPTIONS_ACTION: 'PRESCRIPTIONS_ACTION',
  PRESCRIPTIONS_REJECT_REASON: 'PRESCRIPTIONS_REJECT_REASON',
  // Inventory
  INVENTORY_SELECT: 'INVENTORY_SELECT',
  INVENTORY_OPERATION: 'INVENTORY_OPERATION',
  INVENTORY_QUANTITY: 'INVENTORY_QUANTITY',
  INVENTORY_REASON: 'INVENTORY_REASON',
  INVENTORY_CONFIRM: 'INVENTORY_CONFIRM',
  // Low Stock
  LOW_STOCK_LIST: 'LOW_STOCK_LIST',
  LOW_STOCK_SELECT: 'LOW_STOCK_SELECT',
  LOW_STOCK_QUANTITY: 'LOW_STOCK_QUANTITY',
  LOW_STOCK_CONFIRM: 'LOW_STOCK_CONFIRM',
};

const OPERATIONS = {
  ADD: 'add',
  REMOVE: 'remove',
  SET: 'adjust', // backend uses 'adjust' for set-to operations
};

const REASONS = ['Received Delivery', 'Manual Count', 'Damaged', 'Returned', 'Expired', 'Other'];

// ── Utility helpers ──────────────────────────────────────────────────────────
const botMsg = (content, type = 'text', data = null) => ({
  id: Date.now() + Math.random(),
  role: 'assistant',
  content,
  type,
  data,
  timestamp: new Date(),
});

const userMsg = (content) => ({
  id: Date.now() + Math.random(),
  role: 'user',
  content,
  timestamp: new Date(),
});

const normaliseNum = (text) => {
  const n = parseInt(text.replace(/[^0-9]/g, ''), 10);
  return isNaN(n) ? null : n;
};

const matchKeyword = (text, keywords) =>
  keywords.some((k) => text.toLowerCase().includes(k));

// Normalize common speech-to-text misrecognitions for pharmacy commands
const normalizeVoice = (text) => {
  return text
    .toLowerCase()
    .replace(/\ba\s*prove\b/g, 'approve')
    .replace(/\bapproves?\b/g, 'approve')
    .replace(/\baccepted?\b/g, 'accept')
    .replace(/\bwreck\b/g, 'reject')
    .replace(/\bi ject\b/g, 'reject')
    .replace(/\bscript\b/g, 'skip')
    .replace(/\bclosed?\b/g, 'close')
    .replace(/\bstops?\b/g, 'stop')
    .replace(/\bresets?\b/g, 'reset')
    .replace(/\bpending order[s]?\b/g, 'pending orders')
    .replace(/\blow stocked?\b/g, 'low stock')
    .replace(/\bprescription[s]?\b/g, 'prescriptions')
    .replace(/\binventory\b/g, 'inventory');
};

// ═══════════════════════════════════════════════════════════════════
// Main Component
// ═══════════════════════════════════════════════════════════════════
export default function PharmacistChatPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isVoiceMode, setIsVoiceMode] = useState(true);

  // Workflow state
  const [step, setStep] = useState(STEPS.IDLE);
  const [pendingOrders, setPendingOrders] = useState([]);
  const [pendingOrderIdx, setPendingOrderIdx] = useState(0);
  const [orderHistory, setOrderHistory] = useState([]);
  const [prescriptions, setPrescriptions] = useState([]);
  const [prescriptionIdx, setPrescriptionIdx] = useState(0);
  const [inventoryList, setInventoryList] = useState([]);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  const [inventoryOp, setInventoryOp] = useState(null);
  const [inventoryQty, setInventoryQty] = useState(null);
  const [lowStockList, setLowStockList] = useState([]);
  const [lowStockIdx, setLowStockIdx] = useState(0);
  const [lowStockQty, setLowStockQty] = useState(null);

  const messagesEndRef = useRef(null);
  const recognitionRef = useRef(null);
  const isSpeakingRef = useRef(false);
  const isVoiceModeRef = useRef(true); // voice always ON by default
  const speakCancelRef = useRef(false); // when true, current speak's done() is a no-op
  const processVoiceRef = useRef(null);
  const stepRef = useRef(STEPS.IDLE);

  // Keep refs in sync
  useEffect(() => { isVoiceModeRef.current = isVoiceMode; }, [isVoiceMode]);
  useEffect(() => { stepRef.current = step; }, [step]);

  // ── Push messages helper ─────────────────────────────────────────
  const push = useCallback((msg) => setMessages((p) => [...p, msg]), []);

  // ── TTS helper ───────────────────────────────────────────────────
  const speak = useCallback((text, onEnd) => {
    if (!('speechSynthesis' in window)) { onEnd?.(); return; }
    window.speechSynthesis.cancel();
    isSpeakingRef.current = true;
    setIsSpeaking(true);
    speakCancelRef.current = false; // new utterance — clear any previous cancel
    try { recognitionRef.current?.abort(); } catch (_) {}
    const clean = text.replace(/[*_`#~]/g, '').replace(/\n+/g, '. ').replace(/<[^>]+>/g, '').trim().slice(0, 350);
    const utt = new SpeechSynthesisUtterance(clean);
    utt.rate = 1.05;
    const done = () => {
      if (speakCancelRef.current) {
        // We were explicitly stopped — don't restart mic here; stopVoice handles it
        speakCancelRef.current = false;
        return;
      }
      isSpeakingRef.current = false;
      setIsSpeaking(false);
      onEnd?.();
      if (isVoiceModeRef.current) setTimeout(() => { try { recognitionRef.current?.start(); } catch (_) {} }, 400);
    };
    utt.onend = done;
    utt.onerror = done;
    window.speechSynthesis.speak(utt);
  }, []);

  // ── Say + push bot message ────────────────────────────────────────
  const say = useCallback((text, type = 'text', data = null) => {
    const m = botMsg(text, type, data);
    push(m);
    if (isVoiceModeRef.current) speak(text);
    return m;
  }, [push, speak]);

  // Auto scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Greet on mount + auto-start mic after TTS ────────────────────
  useEffect(() => {
    const greeting = `Welcome, Pharmacist! I'm your AI assistant. I can manage Pending Orders, Order History, Prescriptions, Inventory, and Low Stock. What would you like to do?`;
    push(botMsg(greeting, 'greeting'));
    // Speak immediately (ref is already true) then start mic when TTS ends
    speak(greeting, () => {
      setTimeout(() => { try { recognitionRef.current?.start(); } catch (_) {} }, 300);
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Speech Recognition Setup ──────────────────────────────────────
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const rec = new SpeechRecognition();
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = 'en-US';
    rec.maxAlternatives = 3; // consider up to 3 alternatives for better accuracy

    rec.onstart = () => setIsListening(true);
    rec.onend = () => {
      setIsListening(false);
      if (isVoiceModeRef.current && !isSpeakingRef.current) {
        setTimeout(() => { try { rec.start(); } catch (_) {} }, 350);
      }
    };
    rec.onerror = (e) => {
      setIsListening(false);
      if (e.error === 'not-allowed') toast.error('Microphone permission denied.');
      // 'no-speech' is normal silence — restart quickly; other errors restart slower
      const delay = e.error === 'no-speech' ? 200 : 600;
      if (isVoiceModeRef.current && !isSpeakingRef.current && e.error !== 'not-allowed') {
        setTimeout(() => { try { rec.start(); } catch (_) {} }, delay);
      }
    };
    rec.onresult = (event) => {
      // Pick the transcript with highest confidence across all alternatives
      let best = '';
      let bestConf = -1;
      for (let r = event.resultIndex; r < event.results.length; r++) {
        const result = event.results[r];
        if (result.isFinal) {
          for (let a = 0; a < result.length; a++) {
            if (result[a].confidence > bestConf) {
              bestConf = result[a].confidence;
              best = result[a].transcript;
            }
          }
        }
      }
      const transcript = normalizeVoice(best.trim() || Array.from(event.results).map((r) => r[0]?.transcript || '').join(' ').trim());
      if (transcript && processVoiceRef.current) processVoiceRef.current(transcript);
    };

    recognitionRef.current = rec;
    return () => { rec.stop(); recognitionRef.current = null; };
  }, []);

  // ── Cleanup on unmount / page close ──────────────────────────────
  useEffect(() => {
    const stopAll = () => {
      isVoiceModeRef.current = false; // prevent auto-restarts
      window.speechSynthesis?.cancel();
      try { recognitionRef.current?.stop(); } catch (_) {}
    };
    window.addEventListener('beforeunload', stopAll);
    return () => {
      stopAll();
      window.removeEventListener('beforeunload', stopAll);
    };
  }, []);

  const toggleVoiceMode = () => {
    const next = !isVoiceMode;
    setIsVoiceMode(next);
    isVoiceModeRef.current = next;
    if (next) {
      try { recognitionRef.current?.start(); } catch (_) {}
      toast.success('🎙 Voice mode ON');
    } else {
      try { recognitionRef.current?.stop(); } catch (_) {}
      window.speechSynthesis?.cancel();
      isSpeakingRef.current = false;
      setIsSpeaking(false);
      toast('🔇 Voice mode OFF');
    }
  };

  // Stop current TTS + mic immediately (keeps voice mode ON after pause)
  const stopVoice = useCallback(() => {
    // 1. Neutralise in-flight utterance's done() callback
    speakCancelRef.current = true;
    // 2. Force-cancel TTS — call twice with a short gap to flush Chromium's engine
    window.speechSynthesis?.cancel();
    setTimeout(() => { window.speechSynthesis?.cancel(); speakCancelRef.current = false; }, 80);
    // 3. Immediately stop all recognition
    isVoiceModeRef.current = false;   // block any onend auto-restarts
    try { recognitionRef.current?.abort(); } catch (_) {}
    try { recognitionRef.current?.stop(); } catch (_) {}
    // 4. Update UI state
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setIsListening(false);
    setIsVoiceMode(false);             // turn voice mode OFF — user must re-enable manually
  }, []);

  const micPress = () => {
    if (isListening) { try { recognitionRef.current?.stop(); } catch (_) {} }
    else { try { recognitionRef.current?.start(); } catch (_) {} }
  };

  // ── Reset / Close session ─────────────────────────────────────────
  const resetSession = useCallback((silent = false) => {
    // Always kill any active TTS + mic first
    speakCancelRef.current = true;
    window.speechSynthesis?.cancel();
    setTimeout(() => { speakCancelRef.current = false; }, 80);
    isVoiceModeRef.current = false;
    try { recognitionRef.current?.abort(); } catch (_) {}
    try { recognitionRef.current?.stop(); } catch (_) {}
    isSpeakingRef.current = false;
    setIsSpeaking(false);
    setIsListening(false);
    setMessages([]);
    setStep(STEPS.IDLE);
    stepRef.current = STEPS.IDLE;
    setInput('');
    setPendingOrders([]);
    setPendingOrderIdx(0);
    setPrescriptions([]);
    setPrescriptionIdx(0);
    setInventoryList([]);
    setSelectedMedicine(null);
    setInventoryOp(null);
    setInventoryQty(null);
    setLowStockList([]);
    setLowStockIdx(0);
    setLowStockQty(null);
    const goodbye = `Session reset. I'm ready to help. Say Pending Orders, Order History, Prescriptions, Inventory, or Low Stock.`;
    push(botMsg(goodbye, 'greeting'));
    if (silent) {
      // Text-triggered reset — show message only, keep voice OFF
      setIsVoiceMode(false);
      isVoiceModeRef.current = false;
    } else {
      // Voice-triggered reset — speak greeting + restart mic
      isVoiceModeRef.current = true;
      setIsVoiceMode(true);
      speak(goodbye, () => {
        setTimeout(() => { try { recognitionRef.current?.start(); } catch (_) {} }, 300);
      });
    }
  }, [push, speak]); // eslint-disable-line react-hooks/exhaustive-deps

  // ══════════════════════════════════════════════════════════════════
  // WORKFLOW HANDLERS
  // ══════════════════════════════════════════════════════════════════

  // ── PENDING ORDERS ────────────────────────────────────────────────
  const startPendingOrders = async () => {
    setIsLoading(true);
    try {
      const data = await pharmacistService.getPendingOrders({});
      const list = Array.isArray(data) ? data : (data?.orders || []);
      setPendingOrders(list);
      setPendingOrderIdx(0);
      if (list.length === 0) {
        say('No pending orders right now. Is there anything else I can help with?');
        setStep(STEPS.IDLE);
      } else {
        setStep(STEPS.PENDING_ORDERS_LIST);
        say(`Found ${list.length} pending order${list.length > 1 ? 's' : ''}. Let me show you the first one.`, 'pending_orders', list);
        setTimeout(() => promptOrderAction(list, 0), 800);
      }
    } catch {
      toast.error('Failed to fetch pending orders');
      say('Sorry, I could not load the pending orders. Please try again.');
      setStep(STEPS.IDLE);
    } finally {
      setIsLoading(false);
    }
  };

  const promptOrderAction = (list, idx) => {
    if (idx >= list.length) {
      say('All done! You have reviewed all pending orders. What would you like to do next?');
      setStep(STEPS.IDLE);
      return;
    }
    const order = list[idx];
    const items = (order.items || []).map((i) => {
      const name = i.medicineName || i.medicine?.name || i.name || 'medicine';
      return `${name} quantity ${i.quantity}`;
    }).join(', ');
    const msg = `Order ${idx + 1} of ${list.length}. Patient: ${order.userId?.name || order.patientName || 'unknown'}, total ₹${order.totalAmount || 0}. ${items ? `Medicines: ${items}.` : ''} Approve, reject, or skip?`;
    say(msg, 'order_action_prompt', { order, idx, total: list.length });
    setStep(STEPS.PENDING_ORDERS_ACTION);
  };

  const handleOrderAction = async (text, list, idx) => {
    const order = list[idx];
    if (matchKeyword(text, ['approve', 'accept', 'yes', 'ok', 'confirm'])) {
      setIsLoading(true);
      try {
        await pharmacistService.approveOrder(order._id, { notes: 'Approved via voice/chat assistant' });
        queryClient.invalidateQueries(['pharmacist-pending-orders']);
        say(`✅ Order ${order._id?.slice(-6)} approved successfully!`, 'success');
        setTimeout(() => promptOrderAction(list, idx + 1), 700);
      } catch {
        toast.error('Failed to approve order');
        say('Sorry, failed to approve that order. Shall I try again or skip it?');
      } finally {
        setIsLoading(false);
      }
    } else if (matchKeyword(text, ['reject', 'decline', 'no', 'deny'])) {
      say('What is the reason for rejection? You can say: Invalid prescription, Expired prescription, Dosage exceeds safe limits, Requires doctor consultation, or Other.');
      setStep(STEPS.PENDING_ORDERS_REJECT_REASON);
    } else if (matchKeyword(text, ['skip', 'next', 'later'])) {
      say(`Skipped order ${idx + 1}. Moving to next.`);
      setTimeout(() => promptOrderAction(list, idx + 1), 400);
    } else {
      say('Not understood. Say approve, reject, or skip.');
    }
  };

  const handleOrderRejectReason = async (text, list, idx) => {
    setIsLoading(true);
    try {
      const reason = REASONS.find((r) => text.toLowerCase().includes(r.toLowerCase())) || text;
      const order = list[idx];
      await pharmacistService.rejectOrder(order._id, { reason });
      queryClient.invalidateQueries(['pharmacist-pending-orders']);
      say(`❌ Order ${order._id?.slice(-6)} rejected. Reason: ${reason}.`, 'error_card');
      setTimeout(() => promptOrderAction(list, idx + 1), 700);
    } catch {
      toast.error('Failed to reject order');
      say('Failed to reject the order. Moving to next order.');
      setTimeout(() => promptOrderAction(list, idx + 1), 500);
    } finally {
      setIsLoading(false);
    }
  };

  // ── ORDER HISTORY ─────────────────────────────────────────────────
  const startOrderHistory = async () => {
    setIsLoading(true);
    try {
      const data = await pharmacistService.getAllOrders({ limit: 20 });
      const list = Array.isArray(data) ? data : (data?.orders || []);
      setOrderHistory(list);
      setStep(STEPS.ORDER_HISTORY);
      if (list.length === 0) {
        say('No order history found yet.');
      } else {
        say(`Showing the last ${list.length} orders.`, 'order_history', list);
      }
      setTimeout(() => { setStep(STEPS.IDLE); }, 200);
    } catch {
      toast.error('Failed to fetch order history');
      say('Could not load order history. Please try again.');
      setStep(STEPS.IDLE);
    } finally {
      setIsLoading(false);
    }
  };

  // ── PRESCRIPTIONS ─────────────────────────────────────────────────
  const startPrescriptions = async () => {
    setIsLoading(true);
    try {
      const data = await pharmacistService.getPendingPrescriptions({});
      const list = Array.isArray(data) ? data : (data?.prescriptions || []);
      setPrescriptions(list);
      setPrescriptionIdx(0);
      if (list.length === 0) {
        say('No pending prescriptions to review. All done!');
        setStep(STEPS.IDLE);
      } else {
        setStep(STEPS.PRESCRIPTIONS_LIST);
        say(`Found ${list.length} prescription${list.length > 1 ? 's' : ''} awaiting review.`, 'prescriptions_list', list);
        setTimeout(() => promptPrescriptionAction(list, 0), 800);
      }
    } catch {
      toast.error('Failed to fetch prescriptions');
      say('Could not load prescriptions. Please try again.');
      setStep(STEPS.IDLE);
    } finally {
      setIsLoading(false);
    }
  };

  const promptPrescriptionAction = (list, idx) => {
    if (idx >= list.length) {
      say('All prescriptions have been reviewed. Great work!');
      setStep(STEPS.IDLE);
      return;
    }
    const rx = list[idx];
    const patient = rx.userId?.name || rx.patientName || 'Patient';
    const medicines = rx.extractedData?.medicines?.map((m) => m.name).join(', ') || 'Unknown medicines';
    const msg = `Prescription ${idx + 1} of ${list.length} from ${patient}. Medicines: ${medicines}. Say "validate" or "approve" to verify, or "reject" to decline.`;
    say(msg, 'prescription_action_prompt', { rx, idx, total: list.length });
    setStep(STEPS.PRESCRIPTIONS_ACTION);
  };

  const handlePrescriptionAction = async (text, list, idx) => {
    const rx = list[idx];
    if (matchKeyword(text, ['validate', 'approve', 'accept', 'verify', 'yes', 'ok'])) {
      setIsLoading(true);
      try {
        await pharmacistService.validatePrescription(rx._id, { validated: true, notes: 'Validated via voice/chat assistant' });
        queryClient.invalidateQueries(['pharmacist-prescriptions']);
        say(`✅ Prescription from ${rx.userId?.name || 'Patient'} validated!`, 'success');
        setTimeout(() => promptPrescriptionAction(list, idx + 1), 700);
      } catch {
        toast.error('Failed to validate prescription');
        say('Failed to validate prescription. Shall I skip to the next?');
      } finally {
        setIsLoading(false);
      }
    } else if (matchKeyword(text, ['reject', 'decline', 'no', 'deny', 'invalid'])) {
      say('What is the reason for rejection?');
      setStep(STEPS.PRESCRIPTIONS_REJECT_REASON);
    } else if (matchKeyword(text, ['skip', 'next'])) {
      say('Skipped. Moving to next prescription.');
      setTimeout(() => promptPrescriptionAction(list, idx + 1), 400);
    } else {
      say('Please say "validate", "reject", or "skip".');
    }
  };

  const handlePrescriptionRejectReason = async (text, list, idx) => {
    setIsLoading(true);
    try {
      const rx = list[idx];
      await pharmacistService.rejectPrescription(rx._id, { reason: text });
      queryClient.invalidateQueries(['pharmacist-prescriptions']);
      say(`❌ Prescription rejected. Reason: ${text}.`, 'error_card');
      setTimeout(() => promptPrescriptionAction(list, idx + 1), 700);
    } catch {
      toast.error('Failed to reject prescription');
      say('Failed to reject. Moving to next.');
      setTimeout(() => promptPrescriptionAction(list, idx + 1), 500);
    } finally {
      setIsLoading(false);
    }
  };

  // ── INVENTORY ─────────────────────────────────────────────────────
  const startInventory = async () => {
    setIsLoading(true);
    try {
      const data = await inventoryService.getInventory({ limit: 100 });
      const list = Array.isArray(data?.medicines) ? data.medicines : Array.isArray(data) ? data : [];
      setInventoryList(list);
      setStep(STEPS.INVENTORY_SELECT);
      say(`Inventory loaded. ${list.length} medicines found. Please type or say the medicine name you want to manage.`, 'inventory_list', list);
    } catch {
      toast.error('Failed to load inventory');
      say('Could not load inventory. Please try again.');
      setStep(STEPS.IDLE);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInventorySelect = (text, list) => {
    const match = list.find((m) =>
      m.name?.toLowerCase().includes(text.toLowerCase()) ||
      m.genericName?.toLowerCase().includes(text.toLowerCase())
    );
    if (!match) {
      say(`Could not find a medicine matching "${text}". Please try again with a different name.`);
      return;
    }
    setSelectedMedicine(match);
    setStep(STEPS.INVENTORY_OPERATION);
    say(`Selected: ${match.name}. Current stock: ${match.stockQuantity ?? match.stock ?? 0} units. What operation would you like? Say "add", "remove", or "set to".`, 'medicine_selected', match);
  };

  const handleInventoryOperation = (text) => {
    let op = null;
    if (matchKeyword(text, ['add', 'increase', 'restock', 'received'])) op = OPERATIONS.ADD;
    else if (matchKeyword(text, ['remove', 'decrease', 'reduce', 'subtract'])) op = OPERATIONS.REMOVE;
    else if (matchKeyword(text, ['set', 'update', 'change to', 'make it'])) op = OPERATIONS.SET;
    else {
      say('Please say "add", "remove", or "set to".');
      return;
    }
    setInventoryOp(op);
    setStep(STEPS.INVENTORY_QUANTITY);
    say(`Got it — operation: ${op}. How many units?`);
  };

  const handleInventoryQuantity = (text) => {
    const qty = normaliseNum(text);
    if (!qty || qty <= 0) {
      say('Please say a valid number of units, for example: "50" or "twenty".');
      return;
    }
    setInventoryQty(qty);
    setStep(STEPS.INVENTORY_REASON);
    say(`${qty} units. What is the reason? Say: Received Delivery, Manual Count, Damaged, Returned, Expired, or Other.`);
  };

  const handleInventoryReason = async (text) => {
    const reason = REASONS.find((r) => text.toLowerCase().includes(r.toLowerCase())) || text;
    setIsLoading(true);
    try {
      await inventoryService.adjustStock(selectedMedicine._id, {
        action: inventoryOp,
        quantity: inventoryQty,
        reason,
      });
      queryClient.invalidateQueries(['inventory']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      const newStock =
        inventoryOp === OPERATIONS.ADD
          ? (selectedMedicine.stockQuantity ?? 0) + inventoryQty
          : inventoryOp === OPERATIONS.REMOVE
          ? Math.max(0, (selectedMedicine.stockQuantity ?? 0) - inventoryQty)
          : inventoryQty;
      say(`✅ Stock updated! ${selectedMedicine.name}: ${inventoryOp} ${inventoryQty} units. New stock ≈ ${newStock}. Reason: ${reason}. What would you like to do next?`, 'success');
      setStep(STEPS.IDLE);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Stock update failed');
      say('Failed to update stock. Please try again.');
      setStep(STEPS.IDLE);
    } finally {
      setIsLoading(false);
    }
  };

  // ── LOW STOCK ─────────────────────────────────────────────────────
  const startLowStock = async () => {
    setIsLoading(true);
    try {
      const data = await inventoryService.getLowStock();
      // API returns { lowStock: [...], outOfStock: [...], counts: {} }
      const outOfStock = Array.isArray(data?.outOfStock) ? data.outOfStock : [];
      const lowStockArr = Array.isArray(data?.lowStock) ? data.lowStock : [];
      // Out-of-stock items first (most urgent), then low-stock
      const list = [...outOfStock, ...lowStockArr];
      setLowStockList(list);
      if (list.length === 0) {
        say('Great news! No medicines are currently below their minimum stock level.');
        setStep(STEPS.IDLE);
      } else {
        setStep(STEPS.LOW_STOCK_SELECT);
        say(`Found ${list.length} low-stock item${list.length > 1 ? 's' : ''}. Please say or type the medicine name you want to restock.`, 'low_stock_list', list);
      }
    } catch {
      toast.error('Failed to load low stock data');
      say('Could not load low stock data. Please try again.');
      setStep(STEPS.IDLE);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLowStockSelect = (text, list) => {
    const num = normaliseNum(text);
    let match = null;
    if (num && num > 0 && num <= list.length) {
      match = list[num - 1];
    } else {
      match = list.find((m) =>
        m.name?.toLowerCase().includes(text.toLowerCase()) ||
        m.genericName?.toLowerCase().includes(text.toLowerCase())
      );
    }
    if (!match) {
      say(`Could not find "${text}" in the low stock list. Please try again.`);
      return;
    }
    setSelectedMedicine(match);
    setLowStockIdx(list.indexOf(match));
    setStep(STEPS.LOW_STOCK_QUANTITY);
    say(`Selected: ${match.name}. Current stock: ${match.stockQuantity ?? 0}, minimum: ${match.minStockLevel ?? 0}. How many units do you want to ADD?`);
  };

  const handleLowStockQuantity = async (text) => {
    const qty = normaliseNum(text);
    if (!qty || qty <= 0) {
      say('Please say a valid number of units to add.');
      return;
    }
    setLowStockQty(qty);
    setIsLoading(true);
    try {
      await inventoryService.adjustStock(selectedMedicine._id, {
        action: OPERATIONS.ADD,
        quantity: qty,
        reason: 'Received Delivery',
      });
      queryClient.invalidateQueries(['inventory']);
      queryClient.invalidateQueries(['pharmacist-stats']);
      queryClient.invalidateQueries(['pharmacist-low-stock']);
      const newStock = (selectedMedicine.stockQuantity ?? 0) + qty;
      say(`✅ ${selectedMedicine.name} restocked! Added ${qty} units. New stock: ${newStock}. Any other medicine to restock? Say the name or "done".`, 'success');
      setStep(STEPS.LOW_STOCK_SELECT);
    } catch (err) {
      toast.error(err?.response?.data?.message || 'Failed to restock');
      say('Failed to update stock. Please try again.');
      setStep(STEPS.LOW_STOCK_SELECT);
    } finally {
      setIsLoading(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════
  // GENERAL QUERY HANDLER — responds to freeform questions using MongoDB data
  // ══════════════════════════════════════════════════════════════════
  const handleGeneralQuery = async (text) => {
    const lower = text.toLowerCase();
    setIsLoading(true);
    try {
      // Stats / overview / summary questions
      if (/how many|total|count|summar|overview|stat|report/i.test(lower)) {
        const [ordersRes, rxRes, invRes, lowRes] = await Promise.allSettled([
          pharmacistService.getPendingOrders({}),
          pharmacistService.getPendingPrescriptions({}),
          inventoryService.getInventory({ limit: 1 }),
          inventoryService.getLowStock(),
        ]);
        const pendingCount = ordersRes.status === 'fulfilled' ? (ordersRes.value?.orders?.length ?? ordersRes.value?.length ?? 0) : '?';
        const rxCount     = rxRes.status === 'fulfilled'     ? (rxRes.value?.prescriptions?.length ?? rxRes.value?.length ?? 0) : '?';
        const invTotal    = invRes.status === 'fulfilled'    ? (invRes.value?.total ?? invRes.value?.pagination?.total ?? 'unknown') : '?';
        const lowCount    = lowRes.status === 'fulfilled'    ? ((lowRes.value?.lowStock?.length ?? 0) + (lowRes.value?.outOfStock?.length ?? 0)) : '?';
        say(`Here's a quick summary: ${pendingCount} pending order${pendingCount === 1 ? '' : 's'}, ${rxCount} pending prescription${rxCount === 1 ? '' : 's'}, ${lowCount} low-stock item${lowCount === 1 ? '' : 's'}, and ${invTotal} total medicines in inventory.`);
        setStep(STEPS.IDLE);
        return;
      }

      // Medicine / drug search
      if (/medicine|drug|tablet|capsule|syrup|injection|paracet|amox|ibuprof|aspirin|metfor/i.test(lower)) {
        // Extract a search term: remove common filler words
        const searchTerm = lower.replace(/find|search|look for|do we have|is there|any|medicine|drug|in stock|available/g, '').trim();
        if (searchTerm.length > 1) {
          const data = await inventoryService.getInventory({ search: searchTerm, limit: 5 });
          const items = Array.isArray(data?.medicines) ? data.medicines : (Array.isArray(data) ? data : []);
          if (items.length === 0) {
            say(`No medicines matching "${searchTerm}" found in inventory.`);
          } else {
            const names = items.map((m) => `${m.name} (${m.stockQuantity ?? 0} units)`).join(', ');
            say(`Found ${items.length} match${items.length > 1 ? 'es' : ''}: ${names}.`);
          }
        } else {
          say(`What medicine are you looking for? Please say the name.`);
        }
        setStep(STEPS.IDLE);
        return;
      }

      // Order / patient / amount lookup
      if (/order|patient|customer|amount|payment|revenue/i.test(lower)) {
        const data = await pharmacistService.getAllOrders({ limit: 5 });
        const orders = Array.isArray(data?.orders) ? data.orders : (Array.isArray(data) ? data : []);
        if (orders.length === 0) {
          say('No recent orders found.');
        } else {
          const latest = orders[0];
          const patName = latest.userId?.name || latest.patientName || 'Unknown';
          const amt = latest.totalAmount ? `₹${latest.totalAmount}` : '';
          say(`Latest order is from ${patName}${amt ? `, amount ${amt}` : ''}. There are ${orders.length} recent orders in the system.`);
        }
        setStep(STEPS.IDLE);
        return;
      }

      // Fallback
      say(`I'm not sure how to help with that. I can assist with: pending orders, prescriptions, inventory, low stock, or medicine search. What would you like to do?`);
      setStep(STEPS.IDLE);
    } catch {
      say('Sorry, I could not connect to the server. Please check your connection and try again.');
      setStep(STEPS.IDLE);
    } finally {
      setIsLoading(false);
    }
  };

  // ══════════════════════════════════════════════════════════════════
  // MASTER VOICE / TEXT PROCESSOR
  // ══════════════════════════════════════════════════════════════════
  const processInput = useCallback(async (rawText) => {
    const text = normalizeVoice(rawText);
    push(userMsg(rawText)); // show original in chat, but match on normalized
    const currentStep = stepRef.current;

    // Global close/stop/reset — works from ANY step
    if (matchKeyword(text, ['close', 'stop', 'stop chat', 'reset', 'reset chat', 'start over', 'restart', 'exit', 'cancel', 'new session', 'go back', 'back', 'abort'])) {
      resetSession(true); // silent=true → no TTS, voice stays OFF
      return;
    }

    // IDLE — detect intent
    if (currentStep === STEPS.IDLE) {
      if (matchKeyword(text, ['low stock', 'out of stock', 'restock', 'low inventory', 'shortage', 'running out', 'depleted', 'empty stock', 'need restock', 'almost empty'])) {
        await startLowStock();
      } else if (matchKeyword(text, ['pending order', 'pending orders', 'approve order', 'new order', 'waiting order', 'review order', 'check order', 'order queue', 'orders waiting'])) {
        await startPendingOrders();
      } else if (matchKeyword(text, ['order history', 'past order', 'completed order', 'history', 'previous order', 'old order', 'processed order', 'all orders'])) {
        await startOrderHistory();
      } else if (matchKeyword(text, ['prescription', 'prescriptions', 'validate prescription', 'review prescription', 'rx', 'script', 'scripts', 'pending prescription', 'check prescription'])) {
        await startPrescriptions();
      } else if (matchKeyword(text, ['inventory', 'medicine stock', 'manage medicine', 'manage inventory', 'stock management', 'medicines', 'drugs', 'supplies', 'stock update', 'check stock'])) {
        await startInventory();
      } else if (matchKeyword(text, ['help', 'what can you do', 'options', 'menu', 'commands', 'assist', 'support', 'guide'])) {
        say('I can help with: 1. Pending Orders  2. Order History  3. Prescriptions  4. Inventory  5. Low Stock. Just say what you need!');
      } else if (matchKeyword(text, ['close', 'reset', 'stop', 'start over', 'restart', 'exit', 'cancel', 'abort', 'go back', 'back'])) {
        resetSession(true);
      } else if (matchKeyword(text, ['dashboard', 'go to dashboard', 'home'])) {
        navigate('/pharmacist');
      } else {
        await handleGeneralQuery(text);
      }
      return;
    }

    // PENDING ORDERS
    if (currentStep === STEPS.PENDING_ORDERS_ACTION) {
      await handleOrderAction(text, pendingOrders, pendingOrderIdx);
      if (matchKeyword(text, ['approve', 'accept', 'reject', 'skip', 'next'])) {
        setPendingOrderIdx((i) => i + (matchKeyword(text, ['reject']) ? 0 : 1));
      }
      return;
    }
    if (currentStep === STEPS.PENDING_ORDERS_REJECT_REASON) {
      await handleOrderRejectReason(text, pendingOrders, pendingOrderIdx);
      setPendingOrderIdx((i) => i + 1);
      return;
    }

    // PRESCRIPTIONS
    if (currentStep === STEPS.PRESCRIPTIONS_ACTION) {
      await handlePrescriptionAction(text, prescriptions, prescriptionIdx);
      if (!matchKeyword(text, ['reject', 'decline'])) setPrescriptionIdx((i) => i + 1);
      return;
    }
    if (currentStep === STEPS.PRESCRIPTIONS_REJECT_REASON) {
      await handlePrescriptionRejectReason(text, prescriptions, prescriptionIdx);
      setPrescriptionIdx((i) => i + 1);
      return;
    }

    // INVENTORY
    if (currentStep === STEPS.INVENTORY_SELECT) {
      handleInventorySelect(text, inventoryList);
      return;
    }
    if (currentStep === STEPS.INVENTORY_OPERATION) {
      handleInventoryOperation(text);
      return;
    }
    if (currentStep === STEPS.INVENTORY_QUANTITY) {
      handleInventoryQuantity(text);
      return;
    }
    if (currentStep === STEPS.INVENTORY_REASON) {
      await handleInventoryReason(text);
      return;
    }

    // LOW STOCK
    if (currentStep === STEPS.LOW_STOCK_SELECT) {
      if (matchKeyword(text, ['done', 'finish', 'exit', 'no more', 'that is all'])) {
        say('Low stock review complete. What else can I help with?');
        setStep(STEPS.IDLE);
      } else {
        handleLowStockSelect(text, lowStockList);
      }
      return;
    }
    if (currentStep === STEPS.LOW_STOCK_QUANTITY) {
      await handleLowStockQuantity(text);
      return;
    }
  }, [step, pendingOrders, pendingOrderIdx, prescriptions, prescriptionIdx, inventoryList, lowStockList]); // eslint-disable-line react-hooks/exhaustive-deps

  processVoiceRef.current = processInput;

  const handleSend = () => {
    if (!input.trim()) return;
    const text = input.trim();
    setInput('');
    processInput(text);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  // ══════════════════════════════════════════════════════════════════
  // RENDER HELPERS
  // ══════════════════════════════════════════════════════════════════
  const renderMessage = (msg) => {
    if (msg.type === 'greeting') {
      return (
        <div className="space-y-3">
          <p className="text-sm leading-relaxed">{msg.content}</p>
          <div className="grid grid-cols-2 gap-2 pt-2 sm:grid-cols-3">
            {[
              { label: 'Pending Orders', icon: <Package className="h-4 w-4" />, color: 'from-orange-400 to-orange-500', cmd: 'Pending Orders' },
              { label: 'Order History', icon: <ClipboardList className="h-4 w-4" />, color: 'from-blue-400 to-blue-500', cmd: 'Order History' },
              { label: 'Prescriptions', icon: <FileText className="h-4 w-4" />, color: 'from-purple-400 to-purple-500', cmd: 'Prescriptions' },
              { label: 'Inventory', icon: <Layers className="h-4 w-4" />, color: 'from-green-400 to-green-500', cmd: 'Inventory' },
              { label: 'Low Stock', icon: <TrendingDown className="h-4 w-4" />, color: 'from-red-400 to-red-500', cmd: 'Low Stock' },
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => processInput(item.cmd)}
                className={`flex items-center gap-2 rounded-xl bg-gradient-to-r ${item.color} p-3 text-left text-white shadow-sm hover:shadow-md transition-all hover:scale-[1.02] active:scale-95`}
              >
                {item.icon}
                <span className="text-xs font-bold">{item.label}</span>
                <ChevronRight className="h-3 w-3 ml-auto opacity-70" />
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (msg.type === 'pending_orders' && msg.data) {
      return (
        <div className="space-y-2">
          <p className="text-sm font-semibold">{msg.content}</p>
          <div className="text-xs text-gray-500">{msg.data.length} orders queued for review</div>
        </div>
      );
    }

    if (msg.type === 'order_action_prompt' && msg.data) {
      const { order, idx, total } = msg.data;
      return (
        <div className="rounded-xl border border-orange-200 bg-gradient-to-br from-orange-50 to-amber-50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Package className="h-5 w-5 text-orange-600" />
              <span className="font-bold text-gray-900 text-sm">Order {idx + 1} / {total}</span>
            </div>
            <Badge className="bg-orange-100 text-orange-700 border border-orange-200 text-xs">
              #{order._id?.slice(-6)}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-white/70 rounded-lg p-2">
              <div className="text-gray-500 mb-1">Patient</div>
              <div className="font-semibold text-gray-800">{order.userId?.name || order.patientName || 'N/A'}</div>
            </div>
            <div className="bg-white/70 rounded-lg p-2">
              <div className="text-gray-500 mb-1">Total</div>
              <div className="font-bold text-gray-900">₹{order.totalAmount || 0}</div>
            </div>
          </div>
          {order.items?.length > 0 && (
            <div className="bg-white/60 rounded-lg p-2">
              <div className="text-xs text-gray-500 mb-2 font-medium">Medicines</div>
              <div className="space-y-1.5">
                {order.items.map((item, i) => {
                  const name = item.medicineName || item.medicine?.name || item.name || `Item ${i + 1}`;
                  const qty = item.quantity ?? item.qty ?? '?';
                  const price = item.price && item.quantity ? `₹${(item.price * item.quantity).toFixed(0)}` : null;
                  return (
                    <div key={i} className="flex items-center justify-between bg-white/80 rounded-lg px-2 py-1.5 border border-orange-100">
                      <div className="flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-orange-400 flex-shrink-0" />
                        <span className="text-xs font-semibold text-gray-800">{name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-500">×{qty}</span>
                        {price && <span className="text-xs font-bold text-orange-700">{price}</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <button onClick={() => processInput('approve')} className="flex-1 flex items-center justify-center gap-1 bg-green-500 hover:bg-green-600 text-white text-xs font-bold py-2 rounded-lg transition-colors">
              <CheckCircle className="h-4 w-4" /> Approve
            </button>
            <button onClick={() => processInput('reject')} className="flex-1 flex items-center justify-center gap-1 bg-red-500 hover:bg-red-600 text-white text-xs font-bold py-2 rounded-lg transition-colors">
              <XCircle className="h-4 w-4" /> Reject
            </button>
            <button onClick={() => processInput('skip')} className="flex items-center justify-center gap-1 bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-bold py-2 px-3 rounded-lg transition-colors">
              Skip
            </button>
          </div>
        </div>
      );
    }

    if (msg.type === 'order_history' && msg.data) {
      const orders = msg.data.slice(0, 15);
      return (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-gray-900">📋 {msg.content}</p>
          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {orders.map((order, i) => (
              <div key={i} className="rounded-lg border border-gray-200 bg-white/80 p-3">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-gray-500">#{order._id?.slice(-8)}</span>
                  <Badge className={`text-xs ${order.status === 'delivered' ? 'bg-green-100 text-green-700' : order.status === 'rejected' ? 'bg-red-100 text-red-700' : 'bg-blue-100 text-blue-700'}`}>
                    {order.status}
                  </Badge>
                </div>
                <div className="flex justify-between text-xs text-gray-600">
                  <span>{order.userId?.name || 'Patient'}</span>
                  <span className="font-bold text-gray-900">₹{order.totalAmount}</span>
                </div>
                <div className="text-xs text-gray-400 mt-1">{formatDate(order.createdAt)}</div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (msg.type === 'prescriptions_list' && msg.data) {
      return (
        <div className="space-y-2">
          <p className="text-sm font-semibold">{msg.content}</p>
          <div className="text-xs text-gray-500">{msg.data.length} prescriptions need review</div>
        </div>
      );
    }

    if (msg.type === 'prescription_action_prompt' && msg.data) {
      const { rx, idx, total } = msg.data;
      const medicines = rx.extractedData?.medicines || [];
      // Build the image URL from various possible field names
      const rawImg = rx.prescriptionImage || rx.imageUrl || rx.filePath || rx.image || rx.prescription_image;
      const imgSrc = rawImg
        ? (rawImg.startsWith('http') ? rawImg : `${window.location.protocol}//${window.location.hostname}:5000/${rawImg.replace(/^\//, '')}`)
        : null;
      return (
        <div className="rounded-xl border border-purple-200 bg-gradient-to-br from-purple-50 to-violet-50 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-purple-600" />
              <span className="font-bold text-gray-900 text-sm">Prescription {idx + 1} / {total}</span>
            </div>
            <Badge className="bg-purple-100 text-purple-700 border border-purple-200 text-xs">
              Pending
            </Badge>
          </div>

          {/* Prescription Image — shown prominently if available */}
          {imgSrc && (
            <div className="rounded-lg overflow-hidden border-2 border-purple-200 bg-gray-50">
              <a href={imgSrc} target="_blank" rel="noopener noreferrer">
                <img
                  src={imgSrc}
                  alt="Prescription"
                  className="w-full object-contain max-h-72 cursor-zoom-in hover:opacity-90 transition-opacity"
                  onError={(e) => { e.target.parentElement.parentElement.style.display = 'none'; }}
                />
              </a>
              <div className="text-center py-1 text-[10px] text-purple-500 bg-purple-50">
                Click to open full image
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="bg-white/70 rounded-lg p-2">
              <div className="text-gray-500 mb-1">Patient</div>
              <div className="font-semibold text-gray-800">{rx.userId?.name || rx.patientName || 'N/A'}</div>
            </div>
            <div className="bg-white/70 rounded-lg p-2">
              <div className="text-gray-500 mb-1">Date</div>
              <div className="font-semibold text-gray-800">{formatDate(rx.createdAt)}</div>
            </div>
          </div>
          {medicines.length > 0 && (
            <div className="bg-white/60 rounded-lg p-2">
              <div className="text-xs text-gray-500 mb-2 font-medium">Extracted Medicines</div>
              <div className="space-y-1">
                {medicines.map((m, i) => (
                  <div key={i} className="flex items-center gap-2 bg-white/80 rounded-lg px-2 py-1.5 border border-purple-100">
                    <span className="h-1.5 w-1.5 rounded-full bg-purple-400 shrink-0" />
                    <span className="text-xs font-semibold text-gray-800">{m.name}</span>
                    {m.dosage && <span className="text-xs text-gray-500 ml-auto">{m.dosage}</span>}
                    {m.quantity && <span className="text-xs text-purple-700 font-bold">×{m.quantity}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="flex gap-2 pt-1">
            <button onClick={() => processInput('validate')} className="flex-1 flex items-center justify-center gap-1 bg-green-500 hover:bg-green-600 text-white text-xs font-bold py-2 rounded-lg transition-colors">
              <ShieldCheck className="h-4 w-4" /> Validate
            </button>
            <button onClick={() => processInput('reject')} className="flex-1 flex items-center justify-center gap-1 bg-red-500 hover:bg-red-600 text-white text-xs font-bold py-2 rounded-lg transition-colors">
              <XCircle className="h-4 w-4" /> Reject
            </button>
            <button onClick={() => processInput('skip')} className="flex items-center justify-center gap-1 bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-bold py-2 px-3 rounded-lg transition-colors">
              Skip
            </button>
          </div>
        </div>
      );
    }

    if (msg.type === 'inventory_list' && msg.data) {
      const items = msg.data.slice(0, 8);
      return (
        <div className="space-y-2">
          <p className="text-sm font-semibold">{msg.content}</p>
          <div className="flex flex-wrap gap-1">
            {items.map((m, i) => (
              <button key={i} onClick={() => processInput(m.name)}
                className="text-xs bg-green-100 hover:bg-green-200 text-green-800 px-2 py-1 rounded-full transition-colors">
                {m.name}
              </button>
            ))}
            {msg.data.length > 8 && <span className="text-xs text-gray-500 self-center">+{msg.data.length - 8} more</span>}
          </div>
        </div>
      );
    }

    if (msg.type === 'medicine_selected' && msg.data) {
      const m = msg.data;
      return (
        <div className="rounded-xl border border-green-200 bg-gradient-to-br from-green-50 to-emerald-50 p-4 space-y-2">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-green-600" />
            <span className="font-bold text-gray-900">{m.name}</span>
          </div>
          <div className="grid grid-cols-3 gap-2 text-xs">
            <div className="bg-white/70 rounded-lg p-2 text-center">
              <div className="text-gray-400">Current Stock</div>
              <div className="font-bold text-gray-900 text-lg">{m.stockQuantity ?? m.stock ?? 0}</div>
            </div>
            <div className="bg-white/70 rounded-lg p-2 text-center">
              <div className="text-gray-400">Min Level</div>
              <div className="font-bold text-gray-900 text-lg">{m.minStockLevel ?? 0}</div>
            </div>
            <div className="bg-white/70 rounded-lg p-2 text-center">
              <div className="text-gray-400">Category</div>
              <div className="font-semibold text-gray-800 truncate">{m.category || '—'}</div>
            </div>
          </div>
          <div className="flex gap-2 pt-1">
            {['add', 'remove', 'set to'].map((op) => (
              <button key={op} onClick={() => processInput(op)}
                className="flex-1 text-xs bg-green-500 hover:bg-green-600 text-white font-bold py-1.5 rounded-lg capitalize transition-colors">
                {op}
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (msg.type === 'low_stock_list' && msg.data) {
      const items = msg.data;
      return (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-red-700">{msg.content}</p>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {items.map((m, i) => (
              <button key={i} onClick={() => processInput(m.name)}
                className="w-full flex items-center justify-between bg-red-50 hover:bg-red-100 border border-red-200 rounded-lg px-3 py-2 text-xs transition-colors">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-3.5 w-3.5 text-red-500 flex-shrink-0" />
                  <span className="font-semibold text-gray-800">{m.name}</span>
                </div>
                <div className="flex items-center gap-3 text-gray-500">
                  <span>{m.stockQuantity ?? 0} / {m.minStockLevel ?? 0}</span>
                  <Badge className="bg-red-100 text-red-700 text-xs border-0">{m.category}</Badge>
                </div>
              </button>
            ))}
          </div>
        </div>
      );
    }

    if (msg.type === 'success') {
      return (
        <div className="flex items-start gap-2 rounded-xl border border-green-200 bg-green-50 p-3">
          <CheckCircle className="h-5 w-5 text-green-600 flex-shrink-0 mt-0.5" />
          <p className="text-sm font-medium text-green-900">{msg.content}</p>
        </div>
      );
    }

    if (msg.type === 'error_card') {
      return (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3">
          <XCircle className="h-5 w-5 text-red-500 flex-shrink-0 mt-0.5" />
          <p className="text-sm font-medium text-red-900">{msg.content}</p>
        </div>
      );
    }

    // Default
    return (
      <p className="text-sm leading-relaxed">
        {msg.content}
        {msg.streaming && <span className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-current rounded-sm animate-pulse" />}
      </p>
    );
  };

  // ── Status bar text ──────────────────────────────────────────────
  const stepLabel = {
    [STEPS.IDLE]: 'Ready',
    [STEPS.PENDING_ORDERS_LIST]: 'Reviewing Pending Orders',
    [STEPS.PENDING_ORDERS_ACTION]: `Order ${pendingOrderIdx + 1} of ${pendingOrders.length}`,
    [STEPS.PENDING_ORDERS_REJECT_REASON]: 'Enter Rejection Reason',
    [STEPS.ORDER_HISTORY]: 'Order History',
    [STEPS.PRESCRIPTIONS_LIST]: 'Loading Prescriptions',
    [STEPS.PRESCRIPTIONS_ACTION]: `Prescription ${prescriptionIdx + 1} of ${prescriptions.length}`,
    [STEPS.PRESCRIPTIONS_REJECT_REASON]: 'Enter Rejection Reason',
    [STEPS.INVENTORY_SELECT]: 'Select Medicine',
    [STEPS.INVENTORY_OPERATION]: 'Choose Operation',
    [STEPS.INVENTORY_QUANTITY]: 'Enter Quantity',
    [STEPS.INVENTORY_REASON]: 'Enter Reason',
    [STEPS.LOW_STOCK_SELECT]: 'Select Low-Stock Medicine',
    [STEPS.LOW_STOCK_QUANTITY]: 'Enter Restock Quantity',
  }[step] || 'Ready';

  // ──────────────────────────────────────────────────────────────────
  // RENDER
  // ──────────────────────────────────────────────────────────────────
  return (
    <div className="flex h-[calc(100vh-4rem)] flex-col bg-gradient-to-br from-slate-50 via-blue-50/40 to-indigo-50/30">

      {/* Header */}
      <div className="flex items-center justify-between border-b border-blue-100 bg-white shadow-sm px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl shadow-md" style={{background: 'linear-gradient(135deg,#0c45b3,#117cec)'}}>
            <Bot className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold" style={{color:'#0c45b3'}}>Pharmacist Assistant</h1>
            <div className="flex items-center gap-2">
              <div className="h-2 w-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-xs text-slate-500">{stepLabel}</span>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {isLoading && <Spinner size="sm" color="white" />}
          {/* Stop button — always visible when voice mode is on */}
          {isVoiceMode && (
            <button
              onClick={stopVoice}
              title="Stop voice immediately"
              className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold text-white shadow transition-all ${
                isSpeaking || isListening
                  ? 'bg-red-500 hover:bg-red-600 animate-pulse shadow-red-200'
                  : 'bg-red-500/90 hover:bg-red-600 shadow-red-100'
              }`}
            >
              <Square className="h-3 w-3 fill-white" />
              Stop
            </button>
          )}
          <button
            onClick={toggleVoiceMode}
            className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold border transition-all ${
              isVoiceMode
                ? 'border-transparent text-white shadow shadow-green-200'
                : 'bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-700'
            }`}
            style={isVoiceMode ? {background:'linear-gradient(135deg,#76da65,#9cf06a)',color:'#1a3a0a'} : {}}
          >
            {isVoiceMode ? <Activity className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
            {isVoiceMode ? 'Voice ON' : 'Voice OFF'}
          </button>
          <button
            onClick={resetSession}
            className="flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-600 hover:border-blue-300 hover:text-blue-700 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex items-end gap-2 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            {msg.role === 'assistant' && (
              <div className="shrink-0 mb-0.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full shadow-sm" style={{background:'linear-gradient(135deg,#0c45b3,#117cec)'}}>
                  <Bot className="h-4 w-4 text-white" />
                </div>
              </div>
            )}
            <div
              className={`max-w-[78%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                msg.role === 'user'
                  ? 'rounded-br-sm text-white'
                  : 'rounded-bl-sm bg-white border border-blue-100 text-gray-800 shadow-blue-50'
              }`}
              style={msg.role === 'user' ? {background:'linear-gradient(135deg,#0c45b3,#117cec)'} : {}}
            >
              {msg.role === 'user' ? (
                <p>{msg.content}</p>
              ) : (
                renderMessage(msg)
              )}
              <p className={`mt-1.5 text-right text-[10px] ${msg.role === 'user' ? 'text-blue-200' : 'text-slate-400'}`}>
                {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </p>
            </div>
            {msg.role === 'user' && (
              <div className="shrink-0 mb-0.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-100 text-slate-500 border border-slate-200">
                  <User className="h-4 w-4" />
                </div>
              </div>
            )}
          </div>
        ))}

        {isLoading && (
          <div className="flex items-end gap-2 justify-start">
            <div className="shrink-0 mb-0.5 flex h-8 w-8 items-center justify-center rounded-full shadow-sm" style={{background:'linear-gradient(135deg,#0c45b3,#117cec)'}}>
              <Bot className="h-4 w-4 text-white" />
            </div>
            <div className="rounded-2xl rounded-bl-sm bg-white border border-blue-100 px-4 py-3 shadow-sm shadow-blue-50">
              <div className="flex items-center gap-1.5">
                {[0, 150, 300].map((delay) => (
                  <span
                    key={delay}
                    className="h-2 w-2 rounded-full animate-bounce"
                    style={{ animationDelay: `${delay}ms`, backgroundColor:'#117cec' }}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Voice status animation bar — Listening / Processing / Speaking */}
      {(isListening || isSpeaking || isLoading) && (() => {
        // Priority: Processing > Speaking > Listening
        const state = isLoading ? 'processing' : isSpeaking ? 'speaking' : 'listening';
        const config = {
          listening:  { border: 'border-green-200',  bg: 'bg-green-50',   bar: 'bg-green-500',  text: 'text-green-700',  label: 'Listening…' },
          processing: { border: 'border-amber-200',  bg: 'bg-amber-50',   bar: 'bg-amber-500',  text: 'text-amber-700',  label: 'Processing…' },
          speaking:   { border: 'border-blue-200',   bg: 'bg-blue-50',    bar: 'bg-[#117cec]',  text: 'text-[#0c45b3]',  label: 'Speaking…' },
        }[state];
        return (
          <div className={`flex items-center gap-2 px-4 py-2 border-t ${config.border} ${config.bg}`}>
            {/* Animated equalizer bars */}
            <div className="flex items-end gap-0.75 h-5">
              {(state === 'processing'
                ? [10, 16, 20, 14, 18, 10, 16]  // taller waves for processing
                : [14, 20, 10, 18, 8, 16, 12]
              ).map((h, i) => (
                <span
                  key={i}
                  className={`w-0.75 rounded-full ${config.bar} ${
                    state === 'processing' ? 'animate-pulse' : 'animate-bounce'
                  }`}
                  style={{
                    height: `${h}px`,
                    animationDelay: `${i * (state === 'processing' ? 120 : 80)}ms`,
                    animationDuration: `${state === 'processing' ? 0.8 + (i % 3) * 0.2 : 0.5 + (i % 3) * 0.15}s`,
                  }}
                />
              ))}
            </div>
            <span className={`text-xs font-semibold tracking-wide ${config.text}`}>
              {config.label}
            </span>
            {(isSpeaking || isListening) && (
              <button
                onClick={stopVoice}
                className="ml-auto flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2 py-1 text-[10px] font-bold text-red-500 hover:bg-red-50 transition-colors"
              >
                <VolumeX className="h-3 w-3" /> Mute
              </button>
            )}
          </div>
        );
      })()}

      {/* Quick action chips — shown only when IDLE */}
      {step === STEPS.IDLE && (
        <div className="flex gap-2 overflow-x-auto border-t border-blue-100 bg-white px-4 py-2 scrollbar-hide">
          {[
            { label: '📦 Pending Orders', cmd: 'Pending Orders',  bg: '#0c45b3' },
            { label: '🕘 Order History',  cmd: 'Order History',   bg: '#7c3aed' },
            { label: '📋 Prescriptions',  cmd: 'Prescriptions',   bg: '#0891b2' },
            { label: '🏷️ Inventory',      cmd: 'Inventory',       bg: '#059669' },
            { label: '⚠️ Low Stock',      cmd: 'Low Stock',       bg: '#dc2626' },
          ].map((chip) => (
            <button
              key={chip.label}
              onClick={() => processInput(chip.cmd)}
              className="shrink-0 rounded-full px-4 py-1.5 text-xs font-bold text-white shadow-sm hover:opacity-90 active:scale-95 transition-all"
              style={{backgroundColor: chip.bg}}
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {/* Input bar */}
      <div className="border-t border-blue-100 bg-white px-4 py-3">
        <div className="flex items-center gap-2 rounded-2xl bg-slate-50 px-3 py-2 border border-slate-200 focus-within:border-[#117cec] focus-within:ring-2 focus-within:ring-blue-100 transition-all">
          <input
            className="flex-1 bg-transparent text-sm text-gray-800 placeholder-slate-400 outline-none"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={
              step === STEPS.IDLE
                ? 'Say or type: Pending Orders, Inventory, Low Stock…'
                : step === STEPS.INVENTORY_SELECT
                ? 'Type medicine name…'
                : step === STEPS.INVENTORY_QUANTITY || step === STEPS.LOW_STOCK_QUANTITY
                ? 'Type quantity (e.g. 50)…'
                : 'Type your response…'
            }
          />
          <button
            onClick={micPress}
            className={`flex h-8 w-8 items-center justify-center rounded-full transition-all ${
              isListening
                ? 'bg-red-500 shadow shadow-red-200 animate-pulse'
                : 'bg-slate-200 hover:bg-slate-300 text-slate-600'
            }`}
          >
            {isListening ? <MicOff className="h-4 w-4 text-white" /> : <Mic className="h-4 w-4" />}
          </button>
          <button
            onClick={handleSend}
            disabled={!input.trim() || isLoading}
            className="flex h-8 w-8 items-center justify-center rounded-full text-white shadow-sm disabled:opacity-40 disabled:cursor-not-allowed transition-all hover:scale-105 active:scale-95"
            style={{background:'linear-gradient(135deg,#0c45b3,#117cec)'}}
          >
            <Send className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-1.5 flex items-center justify-center gap-1">
          <BarChart2 className="h-3 w-3 text-slate-400" />
          <span className="text-[10px] text-slate-400">All actions sync live to MongoDB Atlas</span>
        </div>
      </div>
    </div>
  );
}
