import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bot, MessageCircle, Pill, Send, X, Mic, Upload, Image as ImageIcon, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import toast from 'react-hot-toast';
import { chatService } from '../../services/chat.service';
import { prescriptionService } from '../../services/prescription.service';
import useChatStore from '../../stores/chatStore';
import useAuthStore from '../../stores/authStore';
import { Button, FileUpload, Spinner, Modal } from '../ui';

const chatbotLogo = '/image.png?v=2';

// Detect if user is trying to order medicine (redirect them to /chat)
const isOrderRelatedMessage = (message) => {
  const lowerMessage = message.toLowerCase();
  const orderKeywords = ['order', 'buy', 'medicine', 'prescription', 'medication', 'remedy', 'treatment', 'price', 'cost', 'delivery', 'payment', 'proceed', 'purchase', 'add to cart', 'checkout'];
  return orderKeywords.some(keyword => lowerMessage.includes(keyword));
};

export function ChatbotWidget() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const {
    sessionId,
    isOpen,
    messages,
    draftMessage,
    setSession,
    toggleChat,
    openChat,
    setDraftMessage,
    addMessage,
    updateMessage,
  } = useChatStore();
  const { user, role } = useAuthStore();
  const [isLoading, setIsLoading] = useState(false);
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [imagePreview, setImagePreview] = useState(null);
  const [selectedImage, setSelectedImage] = useState(null);
  const imageInputRef = useRef(null);
  const recognitionRef = useRef(null);
  const messagesEndRef = useRef(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isOpen]);

  useEffect(() => {
    if (draftMessage && isOpen) {
      setInput(draftMessage);
      setDraftMessage('');
    }
  }, [draftMessage, isOpen, setDraftMessage]);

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
    recognition.onerror = () => setIsListening(false);
    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0]?.transcript || '')
        .join(' ')
        .trim();

      if (transcript) {
        handleSend(transcript);
      }
    };

    recognitionRef.current = recognition;

    return () => {
      recognition.stop();
      recognitionRef.current = null;
    };
  }, []);

  const ensureSession = async () => {
    if (sessionId) return sessionId;
    const data = await chatService.startSession();
    setSession(data.sessionId);
    return data.sessionId;
  };

  const handleNewChat = async () => {
    try {
      const data = await chatService.startSession();
      // Start fresh: new session ID + clear messages
      useChatStore.getState().clearMessages();
      setSession(data.sessionId);
    } catch (e) {
      console.error('Failed to start new chat:', e);
    }
  };

  const handleSend = async (overrideText) => {
    // Guard: ignore event objects accidentally passed as overrideText (e.g. from onClick)
    const override = typeof overrideText === 'string' ? overrideText : undefined;
    const text = (override ?? input).trim();
    if (!text) return;

    // Intercept order-related messages → redirect to /chat
    if (isOrderRelatedMessage(text)) {
      setInput('');
      addMessage({ id: Date.now(), role: 'user', type: 'text', content: text });
      addMessage({
        id: Date.now() + 1,
        role: 'assistant',
        content: '🛒 For ordering medicines, please use our dedicated **Chat Page** or **AI Avatar** which have the full ordering flow with cart, checkout, and payment integration.\n\n👉 Redirecting you to the Chat Page...',
      });
      setTimeout(() => {
        toggleChat();
        navigate('/chat');
      }, 2000);
      return;
    }

    // Require login for all chat interactions
    const { isLoggedIn } = useAuthStore.getState();
    if (!isLoggedIn) {
      setInput('');
      addMessage({ id: Date.now(), role: 'user', type: 'text', content: text });
      addMessage({
        id: Date.now() + 1,
        role: 'assistant',
        content: '🔒 Please sign in to chat with the pharmacy assistant. Your conversation history will be saved once you log in.',
      });
      return;
    }

    setInput('');
    addMessage({ id: Date.now(), role: 'user', type: 'text', content: text });

    // Add a streaming placeholder that fills token-by-token (groqApproch.md: streaming UX)
    const streamId = Date.now() + 1;
    addMessage({ id: streamId, role: 'assistant', content: '', streaming: true });
    setIsLoading(true);

    try {
      const sid = await ensureSession();

      chatService.streamMessage({
        sessionId: sid,
        message: text,
        onDelta: (token) => {
          updateMessage(streamId, (prev) => ({
            content: (prev?.content || '') + token,
          }));
        },
        onDone: (fullText) => {
          updateMessage(streamId, { content: fullText, streaming: false });
          setIsLoading(false);
        },
        onError: (errMsg) => {
          if (errMsg?.toLowerCase().includes('session not found') || errMsg?.toLowerCase().includes('session is not active')) {
            setSession(null);
            updateMessage(streamId, {
              content: '🔄 Your session had expired. Please send your message again — a new session has been started.',
              streaming: false,
            });
          } else {
            updateMessage(streamId, {
              content: `⚠️ ${errMsg || 'Something went wrong. Please try again.'}`,
              streaming: false,
            });
          }
          setIsLoading(false);
        },
      });
    } catch (err) {
      const errMsg = err?.response?.data?.message || err?.message || '';
      updateMessage(streamId, {
        content: errMsg.toLowerCase().includes('session')
          ? '🔄 Your session had expired. Please send your message again.'
          : '⚠️ Something went wrong. Please try again.',
        streaming: false,
      });
      if (errMsg.toLowerCase().includes('session')) setSession(null);
      setIsLoading(false);
    }
  };

  const renderMessageContent = (message) => {
    if (message.type === 'prescription_required') {
      return (
        <div className="space-y-3">
          <p className="text-sm">{message.response || message.content}</p>
          <FileUpload
            label="Upload prescription"
            onFileSelect={() => {}}
          />
        </div>
      );
    }

    return (
      <p className="text-sm">
        {message.response || message.content}
        {message.streaming && (
          <span className="ml-0.5 inline-block h-3.5 w-0.5 animate-pulse bg-current opacity-70" />
        )}
      </p>
    );
  };

  const handleToggleVoice = () => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    if (isListening) {
      recognition.stop();
      return;
    }

    recognition.start();
  };

  const handleFileSelect = (files) => {
    if (files) {
      const file = Array.isArray(files) ? files[0] : files;
      setUploadedFile(file);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate file is an image
    if (!file.type.startsWith('image/')) {
      toast.error('Please select a valid image');
      return;
    }

    // Read and preview image
    const reader = new FileReader();
    reader.onload = (event) => {
      const preview = event.target?.result;
      setImagePreview(preview);
      setSelectedImage(file);
    };
    reader.readAsDataURL(file);
  };

  const handleSendImage = async () => {
    if (!selectedImage) return;

    const userMessage = {
      id: Date.now(),
      role: 'user',
      type: 'image',
      content: 'Image sent',
      imageUrl: imagePreview,
      fileName: selectedImage.name
    };

    addMessage(userMessage);
    setImagePreview(null);
    setSelectedImage(null);

    setIsLoading(true);
    try {
      const sid = await ensureSession();
      
      // Create FormData for image upload
      const formData = new FormData();
      formData.append('image', selectedImage);
      formData.append('sessionId', sid);
      formData.append('message', 'I uploaded an image. Can you help me with this?');

      // Send image to backend (will implement this endpoint)
      const response = await chatService.sendImage(formData);

      const assistantContent = response?.message || response?.content || '';
      addMessage({
        id: Date.now() + 1,
        role: 'assistant',
        content: assistantContent,
        ...response,
      });
    } catch (error) {
      console.error('Image send error:', error);
      toast.error('Failed to send image');
    } finally {
      setIsLoading(false);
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
      addMessage({
        id: Date.now(),
        role: 'user',
        type: 'text',
        content: 'I have uploaded my prescription. Can you analyze it and suggest medicines?'
      });
      
      const sid = await ensureSession();
      const response = await chatService.sendMessage({
        sessionId: sid,
        message: 'I have uploaded a prescription. Can you analyze it?',
      });
      
      const assistantContent = response?.message || response?.content || '';
      addMessage({
        id: Date.now() + 1,
        role: 'assistant',
        content: assistantContent,
        ...response,
      });
    } catch (error) {
      console.error('Upload error:', error);
      toast.error('Failed to upload prescription');
    } finally {
      setIsUploading(false);
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => openChat()}
        className="fixed bottom-6 right-6 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-brand.green to-brand.greenDark text-white shadow-xl"
      >
        <span className="absolute -z-10 inline-flex h-14 w-14 animate-pulse_ring rounded-full bg-brand.green/40" />
        <img
          src={chatbotLogo}
          alt="Chatbot"
          className="h-10 w-10 rounded-full object-cover"
        />
      </button>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-40 flex h-[600px] w-[450px] flex-col overflow-hidden rounded-2xl bg-gray-900 shadow-2xl">
      <div className="flex items-center justify-between bg-brand.blue px-4 py-3 text-white">
        <div className="flex items-center gap-2">
          <img
            src={chatbotLogo}
            alt="KlugMed AI"
            className="h-8 w-8 rounded-full object-cover"
          />
          <div>
            <p className="text-sm font-semibold text-white">{t('chatbot.title')}</p>
            <p className="text-xs text-white/75">{t('chatbot.subtitle')}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center justify-center h-8 px-2 gap-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition-all"
            title={t('chat.newChat')}
          >
            <Plus className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">{t('chat.newChat')}</span>
          </button>
          <button
            type="button"
            onClick={() => toggleChat()}
            className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-gradient-to-r from-red-400 to-red-500 hover:from-red-500 hover:to-red-600 text-white font-semibold shadow-sm hover:shadow-md transition-all transform hover:scale-105"
            title={t('chatbot.closeChat')}
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 overflow-y-auto bg-gray-900 px-4 py-3">
        {messages.map((message) => {
          const isUser = message.role === 'user';
          return (
            <div
              key={message.id}
              className={isUser ? 'flex justify-end' : 'flex items-start gap-2'}
            >
              {!isUser && (
                <div className="mt-1 flex h-8 w-8 items-center justify-center rounded-full bg-brand.green">
                  <Pill className="h-4 w-4 text-brand.blue" />
                </div>
              )}
              <div
                className={
                  isUser
                    ? 'max-w-[80%] rounded-2xl bg-brand.blue px-4 py-2.5 text-sm text-white font-medium'
                    : 'max-w-[80%] rounded-2xl bg-gray-800 px-4 py-2.5 text-sm text-gray-100 border border-gray-700'
                }
              >
                {message.type === 'image' && message.imageUrl ? (
                  <div className="space-y-2">
                    <img
                      src={message.imageUrl}
                      alt="User uploaded image"
                      className="max-h-48 w-auto rounded-lg"
                    />
                    {message.content && <p className="text-xs text-gray-500">{message.content}</p>}
                  </div>
                ) : (
                  renderMessageContent(message)
                )}
                {message.traceId && (role === 'admin' || role === 'pharmacist') && (
                  <button
                    type="button"
                    className="mt-1 text-[10px] text-gray-400 underline"
                  >
                    Trace: {message.traceId}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {isLoading && (
          <div className="flex items-center gap-2 text-xs text-gray-400">
            <Spinner size="sm" />
            <span>{t('chat.thinking')}</span>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="border-t border-gray-700 bg-gray-900 px-3 py-2">
        <div className="mb-2 flex flex-wrap gap-2 text-xs">
          <button
            type="button"
            className="rounded-full bg-gray-800 px-2 py-1 text-gray-300 hover:bg-gray-700"
            onClick={() => setInput(t('chatbot.platformIssuePrompt'))}
          >
            🛠️ {t('chatbot.platformIssue')}
          </button>
          <button
            type="button"
            className="rounded-full bg-gray-800 px-2 py-1 text-gray-300 hover:bg-gray-700"
            onClick={() => setInput(t('chatbot.trackOrderPrompt'))}
          >
            📦 {t('chatbot.trackOrder')}
          </button>
          <button
            type="button"
            className="rounded-full bg-gray-800 px-2 py-1 text-gray-300 hover:bg-gray-700"
            onClick={() => setInput(t('chatbot.accountHelpPrompt'))}
          >
            👤 {t('chatbot.accountHelp')}
          </button>
          <button
            type="button"
            className="rounded-full bg-gray-800 px-2 py-1 text-gray-300 hover:bg-gray-700"
            onClick={() => setInput(t('chatbot.paymentIssuePrompt'))}
          >
            💳 {t('chatbot.paymentIssue')}
          </button>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-gray-700 bg-gray-800 px-3 py-1.5">
          <button
            type="button"
            className={`text-gray-400 ${recognitionRef.current ? '' : 'opacity-40'}`}
            aria-label="Voice"
            onClick={handleToggleVoice}
            disabled={!recognitionRef.current}
          >
            <Mic className="h-4 w-4" />
          </button>
          <input
            type="file"
            ref={imageInputRef}
            hidden
            accept="image/*"
            onChange={handleImageSelect}
          />
          <button
            type="button"
            className="text-gray-400 hover:text-gray-200"
            aria-label="Upload image"
            onClick={() => imageInputRef.current?.click()}
          >
            <ImageIcon className="h-4 w-4" />
          </button>
          <input
            type="text"
            className="flex-1 border-none bg-transparent text-sm text-gray-100 outline-none placeholder:text-gray-500"
            placeholder={isListening ? t('chat.listening') : t('chat.placeholder')}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleSend();
            }}
          />
          <button
            type="button"
            onClick={() => handleSend()}
            className="flex h-7 w-7 items-center justify-center rounded-full bg-brand.blue text-white"
          >
            <Send className="h-3 w-3" />
          </button>
        </div>

        {/* Image Preview */}
        {imagePreview && (
          <div className="border-t border-gray-700 bg-gray-900 px-3 py-2">
            <div className="flex items-center gap-2 rounded-lg bg-gray-800 p-2">
              <img
                src={imagePreview}
                alt="Preview"
                className="max-h-24 w-auto rounded"
              />
              <div className="flex flex-1 flex-col gap-1">
                <p className="text-xs font-medium text-gray-300">{selectedImage?.name}</p>
                <div className="flex gap-1">
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={handleSendImage}
                    disabled={isLoading}
                  >
                    Send
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setImagePreview(null);
                      setSelectedImage(null);
                    }}
                  >
                    {t('common.cancel')}
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Upload Prescription Modal */}
      <Modal
        isOpen={isUploadModalOpen}
        onClose={() => {
          setIsUploadModalOpen(false);
          setUploadedFile(null);
        }}
        title={t('chat.uploadPrescription')}
      >
        <div className="space-y-4">
          <FileUpload
            label={t('chat.selectImage')}
            accept="image/*,.pdf"
            onFileSelect={handleFileSelect}
          />
          {uploadedFile && (
            <div className="flex items-center justify-between rounded-lg bg-blue-50 p-3">
              <p className="text-sm font-medium text-gray-700">{uploadedFile.name}</p>
              <button
                type="button"
                onClick={() => setUploadedFile(null)}
                className="text-xs text-red-600 hover:text-red-700"
              >
                {t('chat.removeFile')}
              </button>
            </div>
          )}
          <div className="flex gap-2">
            <Button
              variant="ghost"
              onClick={() => {
                setIsUploadModalOpen(false);
                setUploadedFile(null);
              }}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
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
    </div>
  );
}


