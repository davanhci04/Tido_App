import axios from 'axios';
import { Platform } from 'react-native';

/**
 * Determine the correct BASE_URL based on platform:
 * - Android Emulator: 10.0.2.2 is the special alias for host loopback
 * - iOS Simulator/Others: localhost works directly
 */
const getBaseUrl = (): string => {
  if (Platform.OS === 'android') {
    return 'https://api.tido.page';
  }
  return 'https://api.tido.page';
};

export const BASE_URL = getBaseUrl();

// Create axios instance with default config
const api = axios.create({
  baseURL: BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor for logging (helpful for debugging)
api.interceptors.request.use(
  (config) => {
    console.log(`[API] ${config.method?.toUpperCase()} ${config.baseURL}${config.url}`);
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor: auto-unwrap BackendResponse wrapper + error handling
// Backend wraps ALL successful responses in { statusCode, message, data }
api.interceptors.response.use(
  (response) => {
    const d = response.data;
    // ✅ FIX: Backend wraps as { statusCode, success, data } — NOT { statusCode, message, data }
    // The old check for 'message' NEVER matched, so nothing was ever unwrapped
    if (d && typeof d === 'object' && 'data' in d && 'statusCode' in d) {
      response.data = d.data;
    }
    return response;
  },
  (error) => {
    const status = error.response?.status;
    const body = error.response?.data;
    console.log(`[API] Error ${status}:`, JSON.stringify(body, null, 2));
    return Promise.reject(error);
  }
);

export default api;
