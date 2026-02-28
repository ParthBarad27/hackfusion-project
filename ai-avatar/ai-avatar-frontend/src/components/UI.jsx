import { useRef, useState, useEffect } from 'react';
import { useChat, LANGUAGE_OPTIONS } from '../hooks/useChat';
import SpeechRecognition, { useSpeechRecognition } from 'react-speech-recognition';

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
  const { transcript, listening, resetTranscript, browserSupportsSpeechRecognition } = useSpeechRecognition();
  const [voiceNotification, setVoiceNotification] = useState(false);
  const [showLanguageMenu, setShowLanguageMenu] = useState(false);
  const currentLang = LANGUAGE_OPTIONS.find((l) => l.key === selectedLanguage) || LANGUAGE_OPTIONS[0];
  const languageMenuOptions = LANGUAGE_OPTIONS.filter((lang) =>
    ['english', 'hindi', 'marathi'].includes(lang.key)
  );
  const speechLocale = currentLang.speechLocale;

  const sendMessage = () => {
    let text = '';
    
    // Prefer voice transcript over typed text
    if (transcript.trim()) {
      text = transcript.trim();
    } else if (input.current.value.trim()) {
      text = input.current.value.trim();
    }
    
    if (!loading && !message && text) {
      console.log('📤 Sending to avatar:', text);
      chat(text);
      input.current.value = '';
      resetTranscript();
    }
  };

  // Auto-send message when speech recognition ends
  useEffect(() => {
    if (!listening && transcript.trim() && !loading && !message) {
      const timer = setTimeout(() => {
        console.log('🎙️ Voice ended, auto-sending:', transcript);
        sendMessage();
        setVoiceNotification(false);
      }, 2000); // Increased to 2 seconds - user can talk longer
      return () => clearTimeout(timer);
    }
  }, [listening, transcript, loading, message]);

  // Show notification when listening starts
  useEffect(() => {
    if (listening) {
      setVoiceNotification(true);
    }
  }, [listening]);

  if (hidden) {
    return null;
  }

  return (
    <>
      <div className="fixed top-0 left-0 right-0 bottom-0 z-10 flex justify-between p-4 flex-col pointer-events-none">
        {/* Error Toast */}
        {error && (
          <div className="fixed top-8 left-1/2 transform -translate-x-1/2 z-50 pointer-events-auto">
            <div className="bg-red-600 text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-3">
              <span className="font-semibold">⚠️ {error}</span>
              <button onClick={() => setError(null)} className="ml-3 text-white font-bold text-lg leading-none">&times;</button>
            </div>
          </div>
        )}

        {/* Voice Notification Popup */}
        {voiceNotification && (
          <div className="fixed top-8 left-1/2 transform -translate-x-1/2 z-50 pointer-events-none">
            <div className={`${
              listening 
                ? 'bg-red-500 animate-pulse' 
                : 'bg-green-500'
            } text-white px-6 py-3 rounded-full shadow-lg flex items-center gap-3`}>
              <div className="flex items-center gap-2">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5 animate-pulse" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 1a3 3 0 00-3 3v8a3 3 0 006 0V4a3 3 0 00-3-3z" />
                  <path d="M19 11a1 1 0 10-2 0 5 5 0 01-10 0 1 1 0 10-2 0 7 7 0 006 6.92V21h-3a1 1 0 100 2h8a1 1 0 100-2h-3v-3.08A7 7 0 0019 11z" />
                </svg>
                <span className="font-semibold">
                  {listening ? '🎤 Recording...' : transcript ? '✅ Sending...' : '⏳ Processing...'}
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
            placeholder="Type or speak your message..."
            ref={input}
            disabled={listening}
            onChange={(e) => {
              input.current.value = e.target.value;
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !listening) {
                sendMessage();
              }
            }}
          />

          {/* Send Button */}
          <button
            disabled={loading || message || listening}
            onClick={sendMessage}
            className={`bg-[#ffcc7e] hover:bg-[#fda625] text-black p-4 px-10 font-semibold uppercase rounded-md transition ${
              loading || message || listening ? 'cursor-not-allowed opacity-30' : ''
            }`}
            title="Send message"
          >
            Send
          </button>

          <button
            onClick={() => {
              SpeechRecognition.stopListening();
              resetTranscript();
              setVoiceNotification(false);
              stopAvatar();
            }}
            disabled={!message && !loading && !listening}
            className={`bg-red-500 hover:bg-red-600 text-white p-4 px-6 font-semibold uppercase rounded-md transition ${
              !message && !loading && !listening ? 'cursor-not-allowed opacity-40' : ''
            }`}
            title="Stop avatar speaking"
          >
            Stop
          </button>

          {/* Microphone Button */}
          <button
            onClick={() => {
              if (listening) {
                SpeechRecognition.stopListening();
              } else {
                resetTranscript();
                SpeechRecognition.startListening({ 
                  continuous: true,  // Continuous mode - don't interrupt before user finishes
                  language: speechLocale,
                  interimResults: true
                });
              }
            }}
            disabled={loading || message}
            className={`ml-2 pointer-events-auto p-4 rounded-full transition ${
              listening 
                ? 'bg-red-500 hover:bg-red-600' 
                : 'bg-[#ffcc7e] hover:bg-[#fda625]'
            } ${loading || message ? 'opacity-30 cursor-not-allowed' : ''}`}
            title={listening ? 'Keep talking... Click to stop when done' : 'Click to record voice'}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className={`w-6 h-6 ${listening ? 'animate-pulse text-white' : 'text-black'}`}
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
