import { useRef, useState, useEffect } from 'react';
import { useChat, LANGUAGE_OPTIONS } from '../hooks/useChat';
import { OrderProgressPanel } from './OrderProgressPanel';

export const UI = ({ hidden, ...props }) => {
  const input = useRef();
  const {
    chat,
    loading,
    cameraZoomed,
    setCameraZoomed,
    message,
    error,
    setError,
    selectedLanguage,
    setSelectedLanguage,
    stopAvatar,
  } = useChat();

  const [voiceNotification, setVoiceNotification] = useState(false);
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);
  const [isVoiceMode, setIsVoiceMode] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [isListening, setIsListening] = useState(false);
  // "busy" = avatar is speaking OR backend is loading  
  const [isBusy, setIsBusy] = useState(false);

  // Refs for stable closure access inside recognition handlers
  const recognitionRef = useRef(null);
  const isBusyRef = useRef(false);           // mirrors isBusy state
  const isVoiceModeRef = useRef(false);
  const loadingRef = useRef(false);
  const messageRef = useRef(null);
  const micRestartTimer = useRef(null);      // so we can cancel pending restarts
  // Stores latest order state from panel — included in every AI request
  const orderStateRef = useRef(null);

  const currentLang = LANGUAGE_OPTIONS.find((l) => l.key === selectedLanguage) || LANGUAGE_OPTIONS[0];
  const languageMenuOptions = LANGUAGE_OPTIONS.filter((lang) =>
    ['english', 'hindi', 'marathi'].includes(lang.key)
  );
  const speechLocale = currentLang.speechLocale;

  // ── Keep refs in sync ─────────────────────────────────────────────────────
  useEffect(() => { isVoiceModeRef.current = isVoiceMode; }, [isVoiceMode]);
  useEffect(() => { loadingRef.current = loading; }, [loading]);
  useEffect(() => { messageRef.current = message; }, [message]);

  // ── Single source of truth: busy = loading OR speaking ───────────────────
  useEffect(() => {
    const busy = loading || !!message;
    setIsBusy(busy);
    isBusyRef.current = busy;

    if (busy) {
      // Avatar is busy — immediately kill mic & cancel any pending restart
      clearTimeout(micRestartTimer.current);
      setVoiceNotification(false);
      try { recognitionRef.current?.abort(); } catch (_) {}
    } else {
      // Avatar went idle — schedule mic restart (only in voice mode)
      clearTimeout(micRestartTimer.current);
      if (isVoiceModeRef.current) {
        micRestartTimer.current = setTimeout(() => {
          // Double-check still idle before actually starting
          if (isVoiceModeRef.current && !isBusyRef.current) {
            try { recognitionRef.current?.start(); } catch (_) {}
          }
        }, 900); // 900ms = enough for audio buffer to drain + lipsync to finish
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, message]);

  // ── Setup raw Web Speech API — rebuilt whenever language changes ──────────
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return;

    // `active` guards the closure: invalidated on cleanup when locale changes.
    // We do NOT set active=false inside onresult — doing so permanently breaks
    // the reused recognition instance for all future voice captures.
    let active = true;

    // Per-utterance guard: resets on every onstart so double-sends are blocked
    // without poisoning the recognition instance for the next session.
    let hasSent = false;

    const recognition = new SR();
    recognition.continuous = false;     // single-utterance; we restart manually
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = speechLocale;

    recognition.onstart = () => {
      if (!active) return;
      hasSent = false;          // ← reset guard for a fresh utterance
      setIsListening(true);
      setVoiceNotification(true);
    };

    recognition.onend = () => {
      if (!active) return;
      setIsListening(false);
      // Only auto-restart if voice mode ON and avatar is completely idle
      if (isVoiceModeRef.current && !isBusyRef.current) {
        clearTimeout(micRestartTimer.current);
        micRestartTimer.current = setTimeout(() => {
          if (active && isVoiceModeRef.current && !isBusyRef.current) {
            try { recognitionRef.current?.start(); } catch (_) {}
          }
        }, 350);
      } else if (!isVoiceModeRef.current) {
        setVoiceNotification(false);
      }
    };

    recognition.onerror = (e) => {
      if (!active) return;
      setIsListening(false);
      if (e.error === 'not-allowed') {
        alert('Microphone permission denied. Please allow microphone access.');
        setVoiceNotification(false);
        return;
      }
      // Silently retry on no-speech / aborted / network
      if (isVoiceModeRef.current && !isBusyRef.current) {
        clearTimeout(micRestartTimer.current);
        micRestartTimer.current = setTimeout(() => {
          if (active && isVoiceModeRef.current && !isBusyRef.current) {
            try { recognitionRef.current?.start(); } catch (_) {}
          }
        }, 500);
      }
    };

    recognition.onresult = (event) => {
      if (!active) return;   // discard results from stale (old-locale) instance
      const results = Array.from(event.results);
      const text = results.map((r) => r[0]?.transcript || '').join(' ').trim();
      setTranscript(text);

      // Act only on the final result
      if (event.results[event.results.length - 1].isFinal) {
        if (text && !isBusyRef.current && !hasSent) {
          hasSent = true;   // per-utterance guard — resets on next onstart
          console.log('🎙️ Voice input:', text);
          // Abort mic immediately — avatar is about to get busy
          try { recognition.abort(); } catch (_) {}
          chat(text, orderStateRef.current);
          setTranscript('');
        }
      }
    };

    recognitionRef.current = recognition;
    return () => {
      active = false;         // invalidate all handlers of this (old) instance
      clearTimeout(micRestartTimer.current);
      try { recognition.abort(); } catch (_) {}  // abort to skip pending onresult
      recognitionRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [speechLocale]);

  const sendMessage = () => {
    const text = transcript.trim() || (input.current?.value?.trim() || '');
    if (!loading && !message && text) {
      console.log('📤 Sending to avatar:', text);
      if (input.current) input.current.value = '';
      setTranscript('');
      chat(text, orderStateRef.current);
    }
  };

  // Toggle manual one-shot mic press (only when not in voice mode)
  const handleToggleMic = () => {
    const recognition = recognitionRef.current;
    if (!recognition) { alert('Voice input not supported. Use Chrome.'); return; }
    if (isListening) {
      recognition.stop();
    } else {
      setTranscript('');
      try { recognition.start(); } catch (e) { console.error('Mic start error:', e); }
    }
  };

  // Toggle continuous hands-free voice mode
  const handleToggleVoiceMode = () => {
    const recognition = recognitionRef.current;
    if (!recognition) { alert('Voice input not supported. Use Chrome.'); return; }
    const newMode = !isVoiceMode;
    setIsVoiceMode(newMode);
    isVoiceModeRef.current = newMode;
    if (newMode) {
      setTranscript('');
      clearTimeout(micRestartTimer.current);
      if (!isBusyRef.current) {
        micRestartTimer.current = setTimeout(() => {
          if (!isBusyRef.current) {
            try { recognition.start(); } catch (_) {}
          }
        }, 300);
      }
    } else {
      clearTimeout(micRestartTimer.current);
      try { recognition.stop(); } catch (_) {}
      setVoiceNotification(false);
    }
  };

  if (hidden) {
    return null;
  }

  return (
    <>
      {/* ── Left Order Progress Panel ─────────────────────────────────── */}
      <div className="fixed top-0 left-0 bottom-0 z-20 pointer-events-none" style={{ width: 340 }}>
        <OrderProgressPanel
          transcript={transcript}
          lastMessage={message}
          onStateChange={(state) => { orderStateRef.current = state; }}
          isListening={isListening}
          isLoading={loading}
          isBusy={isBusy}
          isSpeaking={!!message}
        />
      </div>

      <div
        className="fixed top-0 right-0 bottom-0 z-10 flex justify-between p-4 flex-col pointer-events-none"
        style={{ left: 340 }}
      >
        {/* Error Toast */}
        {error && (
          <div className="fixed top-8 left-1/2 transform -translate-x-1/2 z-50 pointer-events-auto">
            <div className="bg-red-600 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3">
              <span className="font-semibold">⚠️ {error}</span>
              <button onClick={() => setError(null)} className="ml-3 text-white font-bold text-lg leading-none">&times;</button>
            </div>
          </div>
        )}

        {/* Voice Mode indicator bar — centered on full viewport */}
        {isVoiceMode && (
          <div className="fixed top-0 left-0 right-0 z-50 pointer-events-none flex flex-col items-center">
            <div className={`mt-2 w-fit flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold shadow-lg ${
              isListening ? 'bg-red-500 animate-pulse text-white'
              : loading ? 'bg-yellow-500 text-black'
              : isBusy ? 'bg-blue-500 text-white'
              : 'bg-green-600 text-white'
            }`}>
              <span className="w-2 h-2 rounded-full bg-white animate-pulse inline-block" />
              {isListening ? '🎤 Listening…' : loading ? '⏳ Thinking…' : isBusy ? '🔊 Speaking…' : '✅ Ready'}
            </div>
            {/* Live transcript shown while user is speaking */}
            {isListening && transcript && (
              <div className="mt-1.5 max-w-sm px-4 py-2 rounded-xl bg-black bg-opacity-60 backdrop-blur-sm text-white text-sm text-center shadow-lg leading-snug">
                "{transcript}"
              </div>
            )}
          </div>
        )}

        {/* Voice Notification Popup */}
        {voiceNotification && !isVoiceMode && (
          <div className="fixed top-8 left-1/2 transform -translate-x-1/2 z-50 pointer-events-none">
            <div className={`${
              isListening
                ? 'bg-red-500 animate-pulse' 
                : 'bg-green-500'
            } text-white px-6 py-3 rounded-full shadow-lg flex items-center gap-3`}>
              <div className="flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 animate-pulse" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
                  <path d="M19 11a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7 7 0 006 6.92V21h-3a1 1 0 100 2h8a1 1 0 100-2h-3v-3.08A7 7 0 0019 11z" />
                </svg>
                <span className="font-semibold">
                  {isListening ? '🎤 Recording...' : transcript ? '✅ Sending...' : '⏳ Processing...'}
                </span>
              </div>
            </div>
            {transcript && (
              <div className="mt-3 bg-white bg-opacity-90 backdrop-blur-md p-3 rounded-lg max-w-sm text-sm italic text-gray-700 text-center">
                "{transcript}"
              </div>
            )}
          </div>
        )}

        {/* Header */}
        <div className="self-start backdrop-blur-md bg-white bg-opacity-50 p-4 rounded-lg">
          <h1 className="font-black text-xl">My Medicine Assistant</h1>
          <p>How Can I Help You ❤️</p>
        </div>

        {/* Language Button (Top Right) with 3 Options */}
        <div className="fixed top-4 right-4 z-40 pointer-events-auto">
          <div className="relative">
            <button
              onClick={() => setShowLanguageMenu((v) => !v)}
              className="bg-[#ffcc7e] hover:bg-[#fda625] text-black px-4 py-3 rounded-md transition font-semibold flex items-center gap-2 min-w-[170px] justify-between"
              title="Select language"
            >
              <span>{currentLang.flag} {currentLang.label}</span>
              <span>▾</span>
            </button>

            {showLanguageMenu && (
              <div className="absolute right-0 mt-2 w-[170px] backdrop-blur-md bg-white bg-opacity-90 rounded-md shadow-lg p-2 flex flex-col gap-2">
                {languageMenuOptions.map((lang) => (
                  <button
                    key={lang.key}
                    onClick={() => {
                      setSelectedLanguage(lang.key);
                      setShowLanguageMenu(false);
                    }}
                    className={`px-3 py-2 rounded-md text-sm font-semibold border-2 text-left transition ${
                      selectedLanguage === lang.key
                        ? 'bg-[#fda625] border-[#fda625] text-black'
                        : 'bg-white border-gray-300 text-gray-700 hover:border-[#fda625]'
                    }`}
                    title={`Switch to ${lang.label}`}
                  >
                    {lang.flag} {lang.label}
                  </button>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Top Right Buttons */}
        <div className="w-full flex flex-col items-end justify-center gap-4">

          <button
            onClick={() => setCameraZoomed(!cameraZoomed)}
            className="pointer-events-auto bg-[#ffcc7e] hover:bg-[#fda625] text-black p-4 rounded-md transition"
            title="Zoom camera"
          >
            {cameraZoomed ? (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-6 h-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM13.5 10.5h-6"
                />
              </svg>
            ) : (
              <svg
                xmlns="http://www.w3.org/2000/svg"
                fill="none"
                viewBox="0 0 24 24"
                strokeWidth={1.5}
                stroke="currentColor"
                className="w-6 h-6"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607zM10.5 7.5v6m3-3h-6"
                />
              </svg>
            )}
          </button>
          <button
            onClick={() => {
              const body = document.querySelector('body');
              if (body.classList.contains('greenScreen')) {
                body.classList.remove('greenScreen');
              } else {
                body.classList.add('greenScreen');
              }
            }}
            className="pointer-events-auto bg-[#ffcc7e] hover:bg-[#fda625] text-black p-4 rounded-md transition"
            title="Toggle green screen"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={1.5}
              stroke="currentColor"
              className="w-6 h-6"
            >
              <path
                strokeLinecap="round"
                d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z"
              />
            </svg>
          </button>
        </div>

        {/* Input Area */}
        <div className="flex items-center gap-2 pointer-events-auto max-w-screen-sm w-full mx-auto">
          {/* Text Input Field */}
          <input
            className="w-full placeholder:text-gray-800 placeholder:italic p-4 rounded-md bg-opacity-50 bg-white backdrop-blur-md border-2 border-transparent focus:border-[#fda625] outline-none transition"
            placeholder={isListening ? (transcript || 'Listening...') : loading ? 'Thinking...' : isBusy ? 'Speaking...' : 'Type or speak your message...'}
            ref={input}
            disabled={isListening || isBusy}
            onChange={(e) => { if (input.current) input.current.value = e.target.value; }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !isListening && !isBusy) {
                sendMessage();
              }
            }}
          />

          {/* Send Button */}
          <button
            disabled={isBusy || isListening}
            onClick={sendMessage}
            className={`bg-[#ffcc7e] hover:bg-[#fda625] text-black p-4 px-10 font-semibold uppercase rounded-md transition ${
              isBusy || isListening ? 'cursor-not-allowed opacity-30' : ''
            }`}
            title="Send message"
          >
            Send
          </button>

          {/* Stop Button */}
          <button
            onClick={() => {
              clearTimeout(micRestartTimer.current);
              try { recognitionRef.current?.stop(); } catch (_) {}
              setVoiceNotification(false);
              setTranscript('');
              stopAvatar();
            }}
            disabled={!isBusy && !isListening}
            className={`bg-red-500 hover:bg-red-600 text-white p-4 px-6 font-semibold uppercase rounded-md transition ${
              !isBusy && !isListening ? 'cursor-not-allowed opacity-40' : ''
            }`}
            title="Stop avatar speaking"
          >
            Stop
          </button>

          {/* Voice Mode Toggle — hands-free continuous loop */}
          <button
            onClick={handleToggleVoiceMode}
            className={`pointer-events-auto p-4 rounded-full transition font-semibold text-xs ${
              isVoiceMode
                ? 'bg-green-500 hover:bg-green-600 text-white ring-2 ring-green-300 ring-offset-1'
                : 'bg-[#ffcc7e] hover:bg-[#fda625] text-black'
            }`}
            title={isVoiceMode ? 'Voice Mode ON — click to disable' : 'Enable continuous voice mode'}
          >
            {isVoiceMode ? '🎙️' : '🔇'}
          </button>

          {/* Manual Mic Button */}
          <button
            onClick={handleToggleMic}
            disabled={isBusy || isVoiceMode}
            className={`ml-1 pointer-events-auto p-4 rounded-full transition ${
              isListening
                ? 'bg-red-500 hover:bg-red-600'
                : 'bg-[#ffcc7e] hover:bg-[#fda625]'
            } ${isBusy || isVoiceMode ? 'opacity-30 cursor-not-allowed' : ''}`}
            title={isVoiceMode ? 'Manual mic disabled in voice mode' : isListening ? 'Click to stop recording' : 'Click to record voice'}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`w-6 h-6 ${isListening ? 'animate-pulse text-white' : 'text-black'}`}
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
              <path d="M19 11a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7 7 0 006 6.92V21h-3a1 1 0 100 2h8a1 1 0 100-2h-3v-3.08A7 7 0 0019 11z" />
            </svg>
          </button>
        </div>
      </div>
    </>
  );
};
