import React, { useState, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Image, Alert } from 'react-native';

import notificationService from '@/src/services/notificationService';
import contactRequestService from '@/src/services/contactRequestService';
import { AppNotification } from '@/src/types/notification';

export default function NotificationsScreen() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [handledNotifs, setHandledNotifs] = useState<Set<string>>(new Set());
  const [requestsStatusMap, setRequestsStatusMap] = useState<Record<string, string>>({});

  const fetchNotifications = useCallback(async () => {
    try {
      const [data, acceptedReqs, rejectedReqs] = await Promise.all([
        notificationService.getNotifications(),
        contactRequestService.getMyRequests('ACCEPTED'),
        contactRequestService.getMyRequests('REJECTED'),
      ]);

      // Build a map of requestId -> status
      const statusMap: Record<string, string> = {};
      acceptedReqs.forEach((r) => statusMap[r.id] = 'ACCEPTED');
      rejectedReqs.forEach((r) => statusMap[r.id] = 'REJECTED');
      
      setRequestsStatusMap(statusMap);
      setNotifications(data);
    } catch (error) {
      console.log('[Notifications] Error fetching:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchNotifications();
  };

  const handleMarkAllAsRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications((prev) =>
        prev.map((n) => ({ ...n, isRead: true }))
      );
    } catch (error) {
      console.log('[Notifications] Error marking all as read:', error);
    }
  };

  const markAsReadIfNeed = async (notif: AppNotification) => {
    if (!notif.isRead) {
      try {
        await notificationService.markAsRead(notif.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === notif.id ? { ...n, isRead: true } : n))
        );
      } catch (error) {
        console.log('[Notifications] Error marking as read:', error);
      }
    }
  };

  const handlePressNotification = async (notif: AppNotification) => {
    await markAsReadIfNeed(notif);

    // Navigate based on type
    if (notif.type === 'CONTACT_REQUEST') {
      if (notif.data?.postId) {
        router.push(`/post/${notif.data.postId}`);
      }
    } else if (notif.data?.postId) {
      router.push(`/post/${notif.data.postId}`);
    } else if (notif.type === 'NEW_MESSAGE' && notif.data?.senderId) {
      router.push('/messages');
    }
  };

  const handleActionRequest = async (notif: AppNotification, action: 'ACCEPTED' | 'REJECTED') => {
    if (!notif.data?.contactRequestId) return;
    try {
      setLoading(true);
      await markAsReadIfNeed(notif); // Mark as read when action is taken

      const res = await contactRequestService.updateStatus(notif.data.contactRequestId as string, action);

      // If accepted, backend returns conversationId
      if (action === 'ACCEPTED' && res.conversationId) {
        setLoading(false);
        router.push(`/chat/${res.conversationId}`);
      } else {
        setLoading(false);
      }

      // Update local status map for immediate & persistent feedback
      setRequestsStatusMap((prev) => ({
        ...prev,
        [notif.data.contactRequestId as string]: action,
      }));

      // Also keep handledNotifs for this session's immediate logic if needed
      setHandledNotifs((prev) => new Set(prev).add(notif.id));

      fetchNotifications();
    } catch (err: any) {
      console.log('[Notification Action Error]', err);
      const msg = err?.response?.data?.message || err.message || 'Đã xảy ra lỗi.';
      Alert.alert('Lỗi', Array.isArray(msg) ? msg[0] : msg);
      setLoading(false);
    }
  };

  const formatTime = (dateString: string) => {
    if (!dateString) return '';
    try {
      const now = new Date();
      const date = new Date(dateString);
      const diffMs = now.getTime() - date.getTime();
      const diffMin = Math.floor(diffMs / 60000);
      const diffHours = Math.floor(diffMin / 60);
      const diffDays = Math.floor(diffHours / 24);

      if (diffMin < 1) return 'Vừa xong';
      if (diffMin < 60) return `${diffMin} phút trước`;
      if (diffHours < 24) return `${diffHours} giờ trước`;
      if (diffDays < 7) return `${diffDays} ngày trước`;
      return date.toLocaleDateString('vi-VN');
    } catch {
      return '';
    }
  };

  const renderIcon = (type: AppNotification['type']) => {
    switch (type) {
      case 'NEW_MESSAGE':
        return <Ionicons name="chatbubbles-outline" size={24} color="#3b82f6" />;
      case 'POST_MATCH':
        return <Ionicons name="bulb-outline" size={24} color="#f59e0b" />;
      case 'CONTACT_REQUEST':
        return <Ionicons name="shield-checkmark-outline" size={24} color="#059669" />;
      case 'POST_STATUS_CHANGED':
        return <Ionicons name="checkmark-circle-outline" size={24} color="#10b981" />;
      case 'SYSTEM_ALERT':
        return <Ionicons name="warning-outline" size={24} color="#ef4444" />;
      default:
        return <Ionicons name="notifications-outline" size={24} color="#6366f1" />;
    }
  };

  const renderItem = ({ item }: { item: AppNotification }) => {
    const isContactReq = item.type === 'CONTACT_REQUEST';
    const requestId = item.data?.contactRequestId as string;
    const isHandled = handledNotifs.has(item.id) || (requestId && !!requestsStatusMap[requestId]);
    const currentStatus = requestId ? requestsStatusMap[requestId] : null;

    return (
      <View style={[styles.notificationCard, !item.isRead && styles.unreadCard]}>
        <View style={styles.cardHeader}>
          <View style={styles.iconContainer}>
            {isContactReq && item.data?.requesterAvatar ? (
              <Image source={{ uri: item.data.requesterAvatar }} style={styles.avatarImage} />
            ) : (
              renderIcon(item.type)
            )}
          </View>
          <View style={styles.contentContainer}>
            <TouchableOpacity onPress={() => handlePressNotification(item)} activeOpacity={0.7}>
              {!isContactReq ? (
                <>
                  <Text style={[styles.title, !item.isRead && styles.unreadText]}>
                    {item.title}
                  </Text>
                  <Text style={styles.body} numberOfLines={2}>
                    {item.body}
                  </Text>
                  <Text style={styles.time}>{formatTime(item.createdAt)}</Text>
                </>
              ) : (
                <>
                  <Text style={[styles.body, { color: '#374151', fontSize: 15 }]}>
                    <Text style={{ fontWeight: '700', color: '#111827' }}>
                      {item.data?.requesterName || 'Người dùng'}
                    </Text>
                    {' đã trả lời câu hỏi xác minh cho bài '}
                    <Text style={{ fontWeight: '700', color: '#111827' }}>
                      "{item.data?.postTitle || 'Bài viết'}"
                    </Text>
                  </Text>
                  {item.data?.answerPreview && (
                    <Text style={styles.answerText}>
                      Câu trả lời: "{item.data.answerPreview}"
                    </Text>
                  )}
                </>
              )}
            </TouchableOpacity>

            {isContactReq && !isHandled && (
              <View style={styles.actionRow}>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.acceptBtn]}
                  onPress={() => handleActionRequest(item, 'ACCEPTED')}
                >
                  <Ionicons name="checkmark" size={16} color="#fff" />
                  <Text style={styles.acceptBtnText}>Chấp nhận</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.actionBtn, styles.rejectBtn]}
                  onPress={() => handleActionRequest(item, 'REJECTED')}
                >
                  <Ionicons name="close" size={16} color="#4b5563" />
                  <Text style={styles.rejectBtnText}>Từ chối</Text>
                </TouchableOpacity>
              </View>
            )}

            {isContactReq && isHandled && (
              <View style={[styles.actionRow, { justifyContent: 'flex-start' }]}>
                <Text style={{ fontSize: 13, color: currentStatus === 'REJECTED' ? '#ef4444' : '#10b981', fontWeight: '600' }}>
                  <Ionicons 
                    name={currentStatus === 'REJECTED' ? "close-circle" : "checkmark-circle"} 
                    size={14} 
                    color={currentStatus === 'REJECTED' ? '#ef4444' : '#10b981'} 
                  /> 
                  {currentStatus === 'REJECTED' ? ' Đã từ chối yêu cầu' : ' Đã xử lý yêu cầu'}
                </Text>
              </View>
            )}

            {isContactReq && (
              <Text style={[styles.time, { marginTop: 8 }]}>{formatTime(item.createdAt)}</Text>
            )}
          </View>
          {!item.isRead && <View style={styles.unreadDot} />}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Thông báo</Text>
        <TouchableOpacity onPress={handleMarkAllAsRead} style={styles.markReadBtn}>
          <Text style={styles.markReadText}>Đánh dấu đã đọc</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
        </View>
      ) : (
        <FlatList
          data={notifications}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#6366f1"
              colors={['#6366f1']}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="notifications-off-outline" size={48} color="#d1d5db" />
              <Text style={styles.emptyTitle}>Chưa có thông báo nào</Text>
              <Text style={styles.emptyText}>
                Bạn sẽ nhận được thông báo khi có người nhắn tin hoặc cập nhật mới.
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '700',
    color: '#111827',
  },
  markReadBtn: {
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  markReadText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6366f1',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    flexGrow: 1,
    paddingBottom: 96, // Account for slimmer floating tab bar
  },
  notificationCard: {
    flexDirection: 'column',
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  unreadCard: {
    backgroundColor: '#eef2ff',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  contentContainer: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  unreadText: {
    color: '#111827',
    fontWeight: '700',
  },
  body: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
    marginBottom: 6,
  },
  time: {
    fontSize: 12,
    color: '#9ca3af',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#6366f1',
    marginTop: 6,
    marginLeft: 8,
  },
  cardHeader: {
    flexDirection: 'row',
  },
  avatarImage: {
    width: 48,
    height: 48,
    borderRadius: 24,
  },
  answerText: {
    fontSize: 14,
    color: '#6b7280',
    marginTop: 4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 12,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  rejectBtn: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
  },
  rejectBtnText: {
    color: '#374151',
    fontWeight: '600',
    fontSize: 14,
  },
  acceptBtn: {
    backgroundColor: '#0284c7', // Ocean Blue
  },
  acceptBtnText: {
    color: '#ffffff',
    fontWeight: '600',
    fontSize: 14,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    marginTop: 60,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#374151',
    marginTop: 16,
    marginBottom: 8,
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 22,
  },
});
