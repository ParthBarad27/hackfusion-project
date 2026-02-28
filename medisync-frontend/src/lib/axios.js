import axios from 'axios';
import { API_BASE } from './constants';

const api = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 120000, // 120 second timeout for large file uploads
});

let isRefreshing = false;
let pendingRequests = [];

const processQueue = (error, token = null) => {
  pendingRequests.forEach((promise) => {
    if (error) {
      promise.reject(error);
    } else {
      promise.resolve(token);
    }
  });
  pendingRequests = [];
};

api.interceptors.request.use(
  (config) => {
    const accessToken = window.localStorage.getItem('accessToken');
    if (accessToken) {
      // eslint-disable-next-line no-param-reassign
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    // Ensure headers object exists
    if (!config.headers) {
      // eslint-disable-next-line no-param-reassign
      config.headers = {};
    }
    // For FormData, don't override Content-Type - let axios set it with boundary
    if (config.data instanceof FormData) {
      // Delete any explicit Content-Type to allow axios to auto-detect
      delete config.headers['Content-Type'];
      // Ensure CORS credentials are sent
      // eslint-disable-next-line no-param-reassign
      config.withCredentials = true;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

api.interceptors.response.use(
  (response) => {
    // Return the full response - don't auto-extract .data
    // Let each service handle its own response structure
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (!error.response) {
      return Promise.reject(error);
    }

    if (
      error.response.status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url.includes('/auth/refresh-token')
    ) {
      originalRequest._retry = true;

      const refreshToken = window.localStorage.getItem('refreshToken');

      if (!refreshToken) {
        window.localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          pendingRequests.push({
            resolve,
            reject,
          });
        })
          .then((newToken) => {
            // eslint-disable-next-line no-param-reassign
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      isRefreshing = true;

      try {
        const { data } = await axios.post(
          `${API_BASE}/auth/refresh-token`,
          { refreshToken },
          { withCredentials: true },
        );

        const newAccessToken = data?.accessToken;

        if (newAccessToken) {
          window.localStorage.setItem('accessToken', newAccessToken);
          processQueue(null, newAccessToken);

          // eslint-disable-next-line no-param-reassign
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        }

        throw new Error('No access token returned from refresh-token endpoint');
      } catch (refreshError) {
        processQueue(refreshError, null);
        window.localStorage.clear();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

export default api;

