import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '@/src/context/AuthContext';
import chatService from '@/src/services/chatService';
import { ChatMessage, Conversation } from '@/src/types/chat';
import { useSocket } from '@/src/context/SocketContext';

export default function ChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const flatListRef = useRef<FlatList>(null);
  const { user } = useAuth();
  const currentUserId = user?.id || '';

  const [conversation, setConversation] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const { socket, isConnected, status } = useSocket();

  const fetchData = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      const convs = await chatService.getConversations();
      const conv = convs.find((c) => c.id === id);
      if (conv) setConversation(conv);

      const result = await chatService.getMessages(id);
      setMessages(result.messages || []);
    } catch (error) {
      console.log('[Chat] Error:', error);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Handle Socket Events
  useEffect(() => {
    if (!socket || !isConnected || !id) return;

    // Join room
    socket.emit('join_room', { conversationId: id });

    // Mark as read immediately when entering
    socket.emit('mark_as_read', { conversationId: id });

    // Listen for new messages
    const handleNewMessage = (msg: ChatMessage) => {
      if (msg.conversationId === id) {
        setMessages((prev) => {
          // Prevent duplicates
          if (prev.find((p) => p.id === msg.id)) return prev;

          // If it's my message, check if there's an optimistic one to replace
          const isMine = msg.senderId === currentUserId;
          if (isMine) {
            const tempIdx = prev.findIndex((p) => p.id.startsWith('temp-') && p.content === msg.content);
            if (tempIdx !== -1) {
              const newMsgs = [...prev];
              newMsgs[tempIdx] = msg;
              return newMsgs;
            }
          }

          return [...prev, msg];
        });
        setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      }
    };

    socket.on('new_message', handleNewMessage);

    return () => {
      socket.emit('leave_room', { conversationId: id });
      socket.off('new_message', handleNewMessage);
    };
  }, [socket, isConnected, id]);

  useEffect(() => {
    if (messages.length > 0 && !loading) {
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: false }), 100);
    }
  }, [loading]);

  useEffect(() => {
    console.log(`[Chat] Local ID: ${id}, Socket Status: ${status}, Connected: ${isConnected}`);
  }, [id, status, isConnected]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
        </View>
      </SafeAreaView>
    );
  }

  if (!conversation) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>Cuộc trò chuyện không tồn tại</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.errorLink}>Quay lại</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const otherUser = conversation.recipient;

  const handleSend = () => {
    const text = inputText.trim();
    if (!text) return;

    if (!socket || !isConnected) {
      Alert.alert('Lỗi kết nối', 'Chưa kết nối đến máy chủ. Vui lòng đợi trong giây lát.');
      return;
    }

    // Send via socket (backend handles persistence)
    socket.emit('send_message', {
      conversationId: id,
      content: text,
      type: 'text',
      imageUrls: [],
    });

    // Optimistic local append for immediate responsiveness
    const tempMsg: ChatMessage = {
      id: `temp-${Date.now()}`,
      conversationId: id || '',
      senderId: currentUserId,
      content: text,
      type: 'text',
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, tempMsg]);
    setInputText('');
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 50);
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isMine = item.senderId === currentUserId;

    return (
      <View style={[styles.messageBubbleRow, isMine ? styles.myMessageRow : styles.otherMessageRow]}>
        <View style={[styles.messageBubble, isMine ? styles.myBubble : styles.otherBubble]}>
          <Text style={[styles.messageText, isMine ? styles.myText : styles.otherText]}>
            {item.content}
          </Text>
          <Text style={[styles.messageTime, isMine ? styles.myTime : styles.otherTime]}>
            {item.createdAt
              ? new Date(item.createdAt).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
              : ''}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/messages')} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerName} numberOfLines={1}>
            {otherUser?.fullName || 'Người dùng'}
          </Text>
          {/* <View style={styles.statusRow}>
            <View style={[styles.statusDot, isConnected ? styles.statusOnline : styles.statusOffline]} />
            <Text style={styles.statusLabel}>{isConnected ? 'Đang trực tuyến' : 'Đang kết nối...'}</Text>
          </View> */}
        </View>
      </View>

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.messagesList}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => {
            if (messages.length > 0) {
              flatListRef.current?.scrollToEnd({ animated: true });
            }
          }}
        />

        <View style={styles.inputBar}>
          <TextInput
            style={styles.textInput}
            placeholder="Nhập tin nhắn..."
            placeholderTextColor="#9ca3af"
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={500}
          />
          <TouchableOpacity
            style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={!inputText.trim()}
            activeOpacity={0.7}
          >
            <Ionicons name="send" size={20} color={inputText.trim() ? '#ffffff' : '#9ca3af'} />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerContent: { flex: 1, marginLeft: 4 },
  headerName: { fontSize: 16, fontWeight: '700', color: '#111827' },
  messagesList: { padding: 16, paddingBottom: 8 },
  messageBubbleRow: { marginBottom: 8 },
  myMessageRow: { alignItems: 'flex-end' },
  otherMessageRow: { alignItems: 'flex-start' },
  messageBubble: { maxWidth: '78%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
  myBubble: { backgroundColor: '#6366f1', borderBottomRightRadius: 4 },
  otherBubble: {
    backgroundColor: '#ffffff', borderBottomLeftRadius: 4,
    borderWidth: 1, borderColor: '#f3f4f6',
  },
  messageText: { fontSize: 15, lineHeight: 21 },
  myText: { color: '#ffffff' },
  otherText: { color: '#111827' },
  messageTime: { fontSize: 10, marginTop: 4 },
  myTime: { color: 'rgba(255,255,255,0.6)', textAlign: 'right' },
  otherTime: { color: '#9ca3af' },
  inputBar: {
    flexDirection: 'row', alignItems: 'flex-end', paddingHorizontal: 12,
    paddingVertical: 10, paddingBottom: 16, backgroundColor: '#ffffff',
    borderTopWidth: 1, borderTopColor: '#f3f4f6', gap: 10,
  },
  textInput: {
    flex: 1, backgroundColor: '#f3f4f6', borderRadius: 22,
    paddingHorizontal: 16, paddingVertical: 10, fontSize: 15, color: '#111827', maxHeight: 100,
  },
  sendButton: {
    width: 42, height: 42, borderRadius: 21, backgroundColor: '#6366f1',
    justifyContent: 'center', alignItems: 'center',
  },
  sendButtonDisabled: { backgroundColor: '#e5e7eb' },
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  errorText: { fontSize: 16, color: '#6b7280' },
  errorLink: { fontSize: 15, color: '#6366f1', fontWeight: '600' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statusOnline: { backgroundColor: '#10b981' },
  statusOffline: { backgroundColor: '#9ca3af' },
  statusLabel: { fontSize: 11, color: '#6b7280' },
});
