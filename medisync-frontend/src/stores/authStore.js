import { create } from 'zustand';

const STORAGE_KEYS = {
  user: 'user',
  accessToken: 'accessToken',
  refreshToken: 'refreshToken',
  role: 'role',
};

const normalizeRole = (value) => {
  const role = (value || '').toString().trim().toLowerCase();
  if (!role) return null;
  if (role === 'patient') return 'user';
  return role;
};

const parseStoredJson = (value) => {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
};

const useAuthStore = create((set) => ({
  user: null,
  accessToken: null,
  role: null,
  isLoggedIn: false,
  isInitialized: false,

  setAuth: (user, accessToken, role, refreshToken) => {
    const normalizedRole = normalizeRole(role || (user && user.role));
    window.localStorage.setItem(STORAGE_KEYS.user, JSON.stringify(user));
    window.localStorage.setItem(STORAGE_KEYS.accessToken, accessToken || '');
    if (refreshToken) {
      window.localStorage.setItem(STORAGE_KEYS.refreshToken, refreshToken);
    }
    window.localStorage.setItem(STORAGE_KEYS.role, normalizedRole || '');

    set({
      user,
      accessToken,
      role: normalizedRole,
      isLoggedIn: Boolean(accessToken),
      isInitialized: true,
    });
  },

  logout: () => {
    Object.values(STORAGE_KEYS).forEach((key) => {
      window.localStorage.removeItem(key);
    });

    set({
      user: null,
      accessToken: null,
      role: null,
      isLoggedIn: false,
      isInitialized: true,
    });
  },

  initialize: () => {
    const storedUser = parseStoredJson(
      window.localStorage.getItem(STORAGE_KEYS.user),
    );
    const accessToken = window.localStorage.getItem(STORAGE_KEYS.accessToken);
    const role = normalizeRole(
      window.localStorage.getItem(STORAGE_KEYS.role) ||
      (storedUser && storedUser.role),
    );

    set({
      user: storedUser,
      accessToken: accessToken || null,
      role,
      isLoggedIn: Boolean(accessToken),
      isInitialized: true,
    });
  },
}));

export default useAuthStore;

