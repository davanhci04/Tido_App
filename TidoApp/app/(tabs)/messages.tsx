import React, { useState, useEffect, useCallback } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { useAuth } from '@/src/context/AuthContext';
import chatService from '@/src/services/chatService';
import { Conversation } from '@/src/types/chat';
import { useSocket } from '@/src/context/SocketContext';

function getRelativeTime(dateString: string | undefined): string {
  if (!dateString) return '';
  const now = new Date();
  const date = new Date(dateString);
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffMin < 1) return 'Vừa xong';
  if (diffMin < 60) return `${diffMin}p`;
  if (diffHours < 24) return `${diffHours}h`;
  if (diffDays < 7) return `${diffDays}d`;
  return date.toLocaleDateString('vi-VN');
}

export default function MessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const { socket, isConnected } = useSocket();

  const fetchConversations = useCallback(async () => {
    try {
      const data = await chatService.getConversations();
      // FIX: guard that data is array before setting state
      setConversations(Array.isArray(data) ? data : []);
    } catch (error) {
      console.log('[Messages] Error:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Handle Socket Events for real-time list updates
  useEffect(() => {
    if (!socket || !isConnected) return;

    const handleUpdate = () => {
      // For simplicity, we just refetch the whole list when a conversation is updated
      // This ensures sorting and unread counts are accurate
      fetchConversations();
    };

    socket.on('conversation_updated', handleUpdate);
    socket.on('new_message', handleUpdate);

    // Specifically handle mark as read to clear badges without a full refetch
    const handleRead = (payload: { conversationId: string }) => {
      setConversations((prev) =>
        prev.map((conv) =>
          conv.id === payload.conversationId
            ? { ...conv, unreadCount: 0 }
            : conv
        )
      );
    };
    socket.on('messages_read', handleRead);

    return () => {
      socket.off('conversation_updated', handleUpdate);
      socket.off('new_message', handleUpdate);
      socket.off('messages_read', handleRead);
    };
  }, [socket, isConnected, fetchConversations]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchConversations();
  };

  const renderConversation = ({ item }: { item: Conversation }) => {
    // Use the resolved recipient from backend
    const otherUser = item.recipient;
    const hasUnread = (item.unreadCount || 0) > 0;
    const lastMsg = item.lastMessage;

    return (
      <TouchableOpacity
        style={styles.conversationItem}
        activeOpacity={0.7}
        onPress={() => router.push(`/chat/${item.id}`)}
      >
        <View style={styles.avatar}>
          {(() => {
            const hasRealAvatar = !!otherUser?.avatarUrl &&
              !otherUser.avatarUrl.includes('ui-avatars.com') &&
              otherUser.avatarUrl !== 'null';

            if (hasRealAvatar) {
              return <Image source={{ uri: otherUser.avatarUrl! }} style={styles.avatarImage} />;
            }
            return (
              <Text style={styles.avatarText}>
                {otherUser?.fullName?.charAt(0)?.toUpperCase() || 'T'}
              </Text>
            );
          })()}
        </View>

        <View style={styles.conversationContent}>
          <View style={styles.topRow}>
            <Text style={[styles.userName, hasUnread && styles.userNameBold]} numberOfLines={1}>
              {otherUser?.fullName || 'Người dùng'}
            </Text>
            <Text style={styles.timeText}>
              {getRelativeTime(lastMsg?.createdAt || item.updatedAt)}
            </Text>
          </View>
          <Text
            style={[styles.lastMessage, hasUnread && styles.lastMessageUnread]}
            numberOfLines={1}
          >
            {lastMsg?.content || 'Bắt đầu trò chuyện...'}
          </Text>
        </View>

        {hasUnread && (
          <View style={styles.unreadBadge}>
            <Text style={styles.unreadText}>{item.unreadCount}</Text>
          </View>
        )}
      </TouchableOpacity>
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>💬</Text>
        <Text style={styles.emptyTitle}>Chưa có tin nhắn</Text>
        <Text style={styles.emptyText}>
          Liên hệ người đăng bài để bắt đầu cuộc trò chuyện.
        </Text>
      </View>
    );
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Tin nhắn</Text>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Tin nhắn</Text>
      </View>

      <FlatList
        data={conversations}
        renderItem={renderConversation}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ paddingBottom: 96 }} // Account for floating tab bar
        ListEmptyComponent={renderEmpty}
        showsVerticalScrollIndicator={false}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6366f1"
            colors={['#6366f1']}
          />
        }
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { paddingHorizontal: 20, paddingVertical: 12 },
  headerTitle: { fontSize: 28, fontWeight: '700', color: '#111827' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  conversationItem: {
    flexDirection: 'row', alignItems: 'center',
    paddingHorizontal: 20, paddingVertical: 14, backgroundColor: '#ffffff',
  },
  avatar: {
    width: 50, height: 50, borderRadius: 25, backgroundColor: '#6366f1',
    justifyContent: 'center', alignItems: 'center', marginRight: 14,
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  avatarText: { fontSize: 32, fontWeight: '700', color: '#ffffff' },
  conversationContent: { flex: 1, gap: 3 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  userName: { fontSize: 15, fontWeight: '500', color: '#111827', flex: 1, marginRight: 8 },
  userNameBold: { fontWeight: '700' },
  timeText: { fontSize: 12, color: '#9ca3af' },
  lastMessage: { fontSize: 14, color: '#9ca3af' },
  lastMessageUnread: { color: '#111827', fontWeight: '500' },
  unreadBadge: {
    backgroundColor: '#6366f1', width: 22, height: 22, borderRadius: 11,
    justifyContent: 'center', alignItems: 'center', marginLeft: 8,
  },
  unreadText: { color: '#ffffff', fontSize: 11, fontWeight: '700' },
  separator: { height: 1, backgroundColor: '#f3f4f6', marginLeft: 84 },
  emptyContainer: { alignItems: 'center', paddingVertical: 80 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#374151', marginBottom: 6 },
  emptyText: { fontSize: 14, color: '#9ca3af', textAlign: 'center', paddingHorizontal: 40 },
});
