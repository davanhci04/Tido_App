import api from '@/src/constants/api';

// Types matching backend response exactly
export interface User {
  id: string;
  email: string;
  fullName: string;
  role?: string;
  avatarUrl?: string | null;
}

// What the backend AuthResponse looks like inside `data`
interface BackendAuthData {
  user: User;
  access_token: string;
}

// ✅ FIX: backend wraps as { statusCode, success, data } — NOT 'message'
// Now interceptor unwraps this, so response.data = BackendAuthData directly

// Normalized response for the mobile app
export interface AuthResponse {
  token: string;
  user: User;
  message?: string;
}

export interface SignInCredentials {
  email: string;
  password: string;
}

export interface SignUpCredentials {
  fullName: string;
  email: string;
  password: string;
}

export const authService = {
  /**
   * Sign in with email and password
   * POST /auth/signin
   * Backend returns: { statusCode, message, data: { user, access_token } }
   */
  signIn: async (credentials: SignInCredentials): Promise<AuthResponse> => {
    try {
      const response = await api.post('/auth/signin', {
        email: credentials.email,
        password: credentials.password,
      });

      // ✅ FIX: interceptor unwraps { statusCode, success, data } → data = { user, access_token }
      const data = response.data as any;
      const token = data?.access_token;
      const user = data?.user;

      if (!token || !user) {
        throw new Error('Invalid response from server');
      }

      return { token, user };
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Failed to sign in. Please try again.';
      throw new Error(message);
    }
  },

  /**
   * Sign up with full name, email, and password
   * POST /auth/signup
   * Backend returns: { statusCode, message, data: { user, access_token } }
   */
  signUp: async (credentials: SignUpCredentials): Promise<AuthResponse> => {
    try {
      const response = await api.post('/auth/signup', {
        fullName: credentials.fullName,
        email: credentials.email,
        password: credentials.password,
      });

      // ✅ FIX: same as signIn — interceptor unwraps automatically
      const data = response.data as any;
      const token = data?.access_token;
      const user = data?.user;

      if (!token || !user) {
        throw new Error('Invalid response from server');
      }

      return { token, user };
    } catch (error: any) {
      const message = error.response?.data?.message || error.message || 'Failed to create account. Please try again.';
      throw new Error(message);
    }
  },
};

export default authService;
