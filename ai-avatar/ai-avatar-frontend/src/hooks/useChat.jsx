import { createContext, useContext, useEffect, useState } from "react";

const backendUrl = import.meta.env.VITE_BACKEND_URL || "http://localhost:3000";

export const LANGUAGE_OPTIONS = [
  { key: "english", label: "English",  flag: "🇬🇧", speechLocale: "en-US" },
  { key: "hindi",   label: "हिंदी",    flag: "🇮🇳", speechLocale: "hi-IN" },
  { key: "marathi", label: "मराठी",   flag: "🇮🇳", speechLocale: "mr-IN" },
  { key: "french",  label: "Français", flag: "🇫🇷", speechLocale: "fr-FR" },
];

const ChatContext = createContext();

export const ChatProvider = ({ children }) => {
  const [messages, setMessages] = useState([]);
  const [message, setMessage] = useState();
  const [loading, setLoading] = useState(false);
  const [cameraZoomed, setCameraZoomed] = useState(true);
  const [error, setError] = useState(null);
  const [selectedLanguage, setSelectedLanguage] = useState("english");
  const [stopSignal, setStopSignal] = useState(0);

  const chat = async (message) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetch(`${backendUrl}/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ message, language: selectedLanguage }),
      });
      if (!data.ok) {
        const errBody = await data.json().catch(() => ({}));
        throw new Error(errBody.error || `Server error: ${data.status}`);
      }
      const json = await data.json();
      const resp = json.messages;
      if (!Array.isArray(resp)) throw new Error("Invalid response from server");
      setMessages((messages) => [...messages, ...resp]);
    } catch (err) {
      console.error("Chat error:", err.message);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };
  const onMessagePlayed = () => {
    setMessages((messages) => messages.slice(1));
  };

  const stopAvatar = () => {
    setMessages([]);
    setMessage(null);
    setLoading(false);
    setStopSignal((signal) => signal + 1);
  };

  useEffect(() => {
    if (messages.length > 0) {
      setMessage(messages[0]);
    } else {
      setMessage(null);
    }
  }, [messages]);

  return (
    <ChatContext.Provider
      value={{
        chat,
        message,
        onMessagePlayed,
        loading,
        error,
        setError,
        cameraZoomed,
        setCameraZoomed,
        selectedLanguage,
        setSelectedLanguage,
        stopAvatar,
        stopSignal,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
};

export const useChat = () => {
  const context = useContext(ChatContext);
  if (!context) {
    throw new Error("useChat must be used within a ChatProvider");
  }
  return context;
};
