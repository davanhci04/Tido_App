import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { BASE_URL } from '@/src/constants/api';

interface SocketContextType {
  socket: Socket | null;
  isConnected: boolean;
  status: 'connecting' | 'connected' | 'disconnected' | 'error';
}

const SocketContext = createContext<SocketContextType>({
  socket: null,
  isConnected: false,
  status: 'disconnected',
});

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { token, isAuthenticated } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [status, setStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (isAuthenticated && token) {
      console.log('[Socket] Initializing connection to:', BASE_URL);
      setStatus('connecting');
      
      // Connect to socket server
      const newSocket = io(BASE_URL, {
        auth: { token },
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 1000,
      });

      newSocket.on('connect', () => {
        console.log('[Socket] Event: connect');
        setIsConnected(true);
        setStatus('connected');
        newSocket.emit('authenticate');
      });

      newSocket.on('disconnect', (reason) => {
        console.log('[Socket] Event: disconnect, reason:', reason);
        setIsConnected(false);
        setStatus('disconnected');
      });

      newSocket.on('connect_error', (error) => {
        console.log('[Socket] Event: connect_error:', error.message);
        setStatus('error');
      });

      newSocket.on('error', (error) => {
        console.log('[Socket] Event: error:', error);
        setStatus('error');
      });

      setSocket(newSocket);
      socketRef.current = newSocket;

      return () => {
        console.log('[Socket] Cleaning up connection');
        newSocket.disconnect();
        socketRef.current = null;
      };
    } else {
      if (socketRef.current) {
        socketRef.current.disconnect();
        setSocket(null);
        setIsConnected(false);
        setStatus('disconnected');
      }
    }
  }, [isAuthenticated, token]);

  return (
    <SocketContext.Provider value={{ socket, isConnected, status }}>
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => useContext(SocketContext);

export default SocketContext;
