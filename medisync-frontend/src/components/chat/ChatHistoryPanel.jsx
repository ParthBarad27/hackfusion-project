import React, { useState } from 'react';
import { Trash2, Plus, MessageCircle, Clock } from 'lucide-react';
import { Button } from '../ui';
import useChatStore from '../../stores/chatStore';
import toast from 'react-hot-toast';

/**
 * ChatHistoryPanel - Displays saved chat sessions on the sidebar
 * Allows users to resume previous conversations or start new ones
 */
export function ChatHistoryPanel({ onSessionSelect, currentSessionId, isOpen = true }) {
  const {
    sessions,
    saveCurrentSession,
    loadSession,
    deleteSession,
    startNewChat,
  } = useChatStore();

  const handleNewChat = () => {
    startNewChat();
    onSessionSelect?.(null);
    toast.success('Started new chat');
  };

  const handleLoadSession = (sessionId) => {
    loadSession(sessionId);
    onSessionSelect?.(sessionId);
  };

  const handleDeleteSession = (e, sessionId) => {
    e.stopPropagation();
    if (window.confirm('Delete this chat session?')) {
      deleteSession(sessionId);
      toast.success('Chat session deleted');
      if (currentSessionId === sessionId) {
        handleNewChat();
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="flex h-full w-72 flex-col border-r border-gray-200/50 bg-gradient-to-b from-brand.white via-brand.blue/5 to-brand.green/5">
      {/* Enhanced Header */}
      <div className="border-b border-gray-200/50 bg-gradient-to-r from-brand.green/10 to-brand.blue/10 p-4 shadow-sm">
        <Button
          onClick={handleNewChat}
          icon={Plus}
          className="w-full bg-gradient-to-r from-brand.green to-brand.greenDark hover:from-brand.greenDark hover:to-brand.green text-white font-bold shadow-md hover:shadow-lg transition-all transform hover:scale-105"
        >
          + New Chat
        </Button>
      </div>

      {/* Sessions List */}
      <div className="flex-1 overflow-y-auto">
        {sessions && sessions.length > 0 ? (
          <div className="space-y-2 p-3">
            {sessions.map((session, idx) => (
              <div
                key={session.id}
                onClick={() => handleLoadSession(session.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleLoadSession(session.id)}
                className={`w-full cursor-pointer rounded-xl p-3 text-left transition-all animate-fadeInUp overflow-hidden border-2 ${
                  currentSessionId === session.id
                    ? 'border-brand.green bg-gradient-to-r from-brand.green/20 to-brand.greenDark/10 shadow-md'
                    : 'border-gray-200/50 bg-white/80 backdrop-blur hover:border-gray-300 hover:shadow-md'
                }`}
                style={{ animationDelay: `${idx * 50}ms` }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="truncate text-sm font-bold text-gray-900">
                      {session.title}
                    </p>
                    <div className="mt-1 flex items-center gap-1 text-xs text-gray-600">
                      <Clock className="h-3 w-3" />
                      <span>{new Date(session.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                  <button
                    onClick={(e) => handleDeleteSession(e, session.id)}
                    className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-gray-400 hover:bg-red-100 hover:text-red-600 transition-all transform hover:scale-110"
                    title="Delete session"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <p className="text-xs font-medium text-gray-600">
                    💬 {session.messages?.length || 0} messages
                  </p>
                  {currentSessionId === session.id && (
                    <div className="flex h-2 w-2 rounded-full bg-green-500 animate-pulse" />
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="flex h-full items-center justify-center p-4 text-center animate-fadeInUp">
            <div className="space-y-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-gradient-to-br from-gray-200 to-gray-300 mx-auto">
                <MessageCircle className="h-6 w-6 text-gray-600" />
              </div>
              <p className="text-sm font-medium text-gray-700">No chat history</p>
              <p className="text-xs text-gray-500">Start a new chat to begin</p>
            </div>
          </div>
        )}
      </div>

      {/* Enhanced Footer Info */}
      <div className="border-t border-gray-200/50 bg-gradient-to-r from-blue-50/50 to-green-50/50 backdrop-blur p-3">
        <div className="rounded-lg bg-white/70 backdrop-blur border border-gray-200/50 p-2.5">
          <p className="text-xs font-medium text-gray-700">
            💾 Your chats are saved locally and persist across sessions
          </p>
        </div>
      </div>
    </div>
  );
}
