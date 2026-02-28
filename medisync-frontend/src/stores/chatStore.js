import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const useChatStore = create(
  persist(
    (set) => ({
      sessionId: null,
      isOpen: false,
      messages: [],
      draftMessage: '',
      sessions: [], // Array of previous chat sessions
      currentSessionId: null,

      setSession: (sessionId) =>
        set({
          sessionId,
        }),

      toggleChat: () =>
        set((state) => ({
          isOpen: !state.isOpen,
        })),

      openChat: () =>
        set({
          isOpen: true,
        }),

      setDraftMessage: (draftMessage) =>
        set({
          draftMessage,
        }),

      addMessage: (message) =>
        set((state) => ({
          messages: [...state.messages, message],
        })),

      // Update an existing message by id (used by streaming to append tokens)
      // patch can be a plain object OR a function (prevMsg) => patch
      updateMessage: (id, patch) =>
        set((state) => ({
          messages: state.messages.map((m) => {
            if (m.id !== id) return m;
            const resolved = typeof patch === 'function' ? patch(m) : patch;
            return { ...m, ...resolved };
          }),
        })),

      clearMessages: () =>
        set({
          messages: [],
        }),

      // Save current chat as session
      saveCurrentSession: (title) =>
        set((state) => {
          const sessionId = `session_${Date.now()}`;
          const newSession = {
            id: sessionId,
            title: title || `Chat ${new Date().toLocaleDateString()}`,
            messages: state.messages,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          };
          return {
            sessions: [newSession, ...state.sessions],
            currentSessionId: sessionId,
          };
        }),

      // Load a previous session
      loadSession: (sessionId) =>
        set((state) => {
          const session = state.sessions.find((s) => s.id === sessionId);
          if (session) {
            return {
              currentSessionId: sessionId,
              messages: session.messages,
              sessionId: sessionId,
            };
          }
          return state;
        }),

      // Delete a session
      deleteSession: (sessionId) =>
        set((state) => ({
          sessions: state.sessions.filter((s) => s.id !== sessionId),
          currentSessionId:
            state.currentSessionId === sessionId ? null : state.currentSessionId,
        })),

      // Get all sessions
      getSessions: () => (state) => state.sessions,

      // Start new chat
      startNewChat: () =>
        set({
          currentSessionId: null,
          messages: [],
          draftMessage: '',
        }),
    }),
    {
      name: 'chat-storage', // Storage key
      partialize: (state) => ({
        sessions: state.sessions,
        currentSessionId: state.currentSessionId,
        messages: state.messages,
        draftMessage: state.draftMessage,
      }),
    }
  )
);

export default useChatStore;

