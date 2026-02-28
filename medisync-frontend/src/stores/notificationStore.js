import { create } from 'zustand';

const useNotificationStore = create((set) => ({
  unreadCount: 0,

  setUnreadCount: (count) =>
    set({
      unreadCount: typeof count === 'number' ? count : 0,
    }),

  incrementCount: () =>
    set((state) => ({
      unreadCount: state.unreadCount + 1,
    })),

  decrementCount: () =>
    set((state) => ({
      unreadCount: Math.max(0, state.unreadCount - 1),
    })),
}));

export default useNotificationStore;

