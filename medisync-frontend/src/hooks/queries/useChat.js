import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { chatService } from '../../services/chat.service';
import toast from 'react-hot-toast';

export const useChatSession = (sessionId) =>
  useQuery({
    queryKey: ['chat-session', sessionId],
    queryFn: () => chatService.getSession(sessionId),
    enabled: !!sessionId,
  });

export const useChatHistory = (sessionId) =>
  useQuery({
    queryKey: ['chat-history', sessionId],
    queryFn: () => chatService.getHistory(sessionId),
    enabled: !!sessionId,
  });

export const useSendMessage = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ message, sessionId, file }) => {
      if (file) {
        const formData = new FormData();
        formData.append('file', file);
        formData.append('message', message);
        formData.append('sessionId', sessionId);
        return chatService.sendMessage(formData);
      }
      return chatService.sendMessage({ message, sessionId });
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries(['chat-history', variables.sessionId]);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to send message');
    },
  });
};

export const useSendVoice = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ audioBlob, sessionId }) => {
      const formData = new FormData();
      formData.append('audio', audioBlob, 'voice.webm');
      formData.append('sessionId', sessionId);
      return chatService.sendVoice(formData);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries(['chat-history', variables.sessionId]);
    },
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to send voice message');
    },
  });
};

export const useCreateSession = () => {
  return useMutation({
    mutationFn: () => chatService.createSession(),
    onError: (error) => {
      toast.error(error.response?.data?.message || 'Failed to create chat session');
    },
  });
};
