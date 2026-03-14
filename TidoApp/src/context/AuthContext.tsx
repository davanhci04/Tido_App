import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { authService, User, SignInCredentials, SignUpCredentials } from '@/src/services/authService';
import api, { BASE_URL } from '@/src/constants/api';

// Storage keys
const TOKEN_KEY = '@TidoApp:token';
const USER_KEY = '@TidoApp:user';

// Types
interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
}

interface AuthContextType extends AuthState {
  signIn: (credentials: SignInCredentials) => Promise<void>;
  signUp: (credentials: SignUpCredentials) => Promise<void>;
  signOut: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<AuthState>({
    user: null,
    token: null,
    isLoading: true,
  });

  // Load stored auth data on mount
  useEffect(() => {
    const loadStoredAuth = async () => {
      try {
        const [storedToken, storedUserJson] = await Promise.all([
          AsyncStorage.getItem(TOKEN_KEY),
          AsyncStorage.getItem(USER_KEY),
        ]);

        if (storedToken && storedUserJson) {
          const storedUser = JSON.parse(storedUserJson) as User;

          // Set the token on the axios instance for future requests
          api.defaults.headers.common['Authorization'] = `Bearer ${storedToken}`;

          setState({
            user: storedUser,
            token: storedToken,
            isLoading: false,
          });
        } else {
          setState((prev) => ({ ...prev, isLoading: false }));
        }
      } catch (error) {
        console.error('Error loading auth state:', error);
        // Clear potentially corrupted data
        await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
        setState({ user: null, token: null, isLoading: false });
      }
    };

    loadStoredAuth();
  }, []);

  // Sign in
  const signIn = useCallback(async (credentials: SignInCredentials) => {
    const response = await authService.signIn(credentials);

    // Set token on axios instance
    api.defaults.headers.common['Authorization'] = `Bearer ${response.token}`;

    // Store token and user
    await Promise.all([
      AsyncStorage.setItem(TOKEN_KEY, response.token),
      AsyncStorage.setItem(USER_KEY, JSON.stringify(response.user)),
    ]);

    setState({
      user: response.user,
      token: response.token,
      isLoading: false,
    });
  }, []);

  // Sign up
  const signUp = useCallback(async (credentials: SignUpCredentials) => {
    const response = await authService.signUp(credentials);

    // Set token on axios instance
    api.defaults.headers.common['Authorization'] = `Bearer ${response.token}`;

    // Store token and user
    await Promise.all([
      AsyncStorage.setItem(TOKEN_KEY, response.token),
      AsyncStorage.setItem(USER_KEY, JSON.stringify(response.user)),
    ]);

    setState({
      user: response.user,
      token: response.token,
      isLoading: false,
    });
  }, []);


  // Sign out
  const signOut = useCallback(async () => {
    try {
      // Remove token from axios
      delete api.defaults.headers.common['Authorization'];

      // Clear storage
      await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);

      setState({
        user: null,
        token: null,
        isLoading: false,
      });
    } catch (error) {
      console.error('Error signing out:', error);
      throw error;
    }
  }, []);

  const value = useMemo<AuthContextType>(() => ({
    ...state,
    signIn,
    signUp,
    signOut,
    isAuthenticated: !!state.user && !!state.token,
  }), [state, signIn, signUp, signOut]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export default AuthContext;
