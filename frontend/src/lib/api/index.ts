import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { API_BASE_URL } from '@/config/env';
import {
  MissingRefreshTokenError,
  isAuthRefreshExcludedRoute,
  refreshSessionAccessToken,
  subscribeSessionAccessTokenRefreshed,
} from './tokenRefresh';

const REFRESH_ENDPOINT = `${API_BASE_URL}/accounts/login/refresh/`;

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

// Synchronize Axios default Authorization header whenever Axios or RTK Query refreshes JWTs
subscribeSessionAccessTokenRefreshed((newToken) => {
  api.defaults.headers.common['Authorization'] = `Bearer ${newToken}`;
});

// Request interceptor — attach latest JWT access token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

// Response interceptor — shared single-flight refresh on 401
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !isAuthRefreshExcludedRoute(originalRequest.url)
    ) {
      originalRequest._retry = true;

      try {
        const newAccessToken = await refreshSessionAccessToken(REFRESH_ENDPOINT);
        originalRequest.headers.set('Authorization', `Bearer ${newAccessToken}`);
        return api(originalRequest);
      } catch (refreshError) {
        if (refreshError instanceof MissingRefreshTokenError) {
          return Promise.reject(error);
        }
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

export default api;
