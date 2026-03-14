import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PostImageList from '@/src/components/PostImageList';
import postService from '@/src/services/postService';
import chatService from '@/src/services/chatService';
import contactRequestService from '@/src/services/contactRequestService';
import { useAuth } from '@/src/context/AuthContext';
import { Post } from '@/src/types/post';

function getRelativeTime(dateString: string | null): string {
  if (!dateString) return '';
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
}

export default function PostDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [contacting, setContacting] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  // Security Question Modal State (Alert.prompt is iOS only)
  const [isSecurityModalVisible, setSecurityModalVisible] = useState(false);
  const [securityAnswer, setSecurityAnswer] = useState('');

  useEffect(() => {
    if (!id) return;
    setLoading(true);

    // ✅ FIX: GET /posts/:id does NOT return isSaved field
    // Must always check saved state via saved posts list
    Promise.all([
      postService.getPostById(id),
      postService.getSavedPosts().catch(() => []),
    ])
      .then(([data, savedList]) => {
        setPost(data);
        // ✅ FIX: getSavedPosts returns Post[] with isSaved:true
        const savedIds = Array.isArray(savedList)
          ? savedList.map((sp: Post) => sp.id)
          : [];
        setSaved(savedIds.includes(id));
        setError(false);
      })
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
        </View>
      </SafeAreaView>
    );
  }

  if (error || !post) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorIcon}>❌</Text>
          <Text style={styles.errorText}>Không tìm thấy bài đăng</Text>
          <TouchableOpacity onPress={() => router.back()}>
            <Text style={styles.errorLink}>Quay lại</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const isLost = post.type === 'LOST';
  const isClosed = post.status === 'CLOSED';
  const isOwnPost = user?.id === post.userId;

  const handleContact = async () => {
    if (!user?.id || !post.userId) {
      Alert.alert('Lỗi', 'Vui lòng đăng nhập để liên hệ.');
      return;
    }
    if (isOwnPost) {
      Alert.alert('Thông báo', 'Đây là bài đăng của bạn.');
      return;
    }

    setContacting(true);
    try {
      const conv = await chatService.createConversation({
        participants: [user.id, post.userId],
        postId: post.id,
      });
      router.push(`/chat/${conv.id}`);
    } catch (err: any) {
      console.log('[Contact] Error:', err);
      Alert.alert('Lỗi', 'Không thể tạo cuộc trò chuyện. Vui lòng thử lại.');
    } finally {
      setContacting(false);
    }
  };

  const handleClaimOwnership = async () => {
    if (!user?.id || !post.userId) {
      Alert.alert('Lỗi', 'Vui lòng đăng nhập để xác nhận.');
      return;
    }
    if (isOwnPost) {
      Alert.alert('Thông báo', 'Đây là bài đăng của bạn.');
      return;
    }

    // If post has security question, show it first
    if (post.securityQuestion) {
      setSecurityAnswer('');
      setSecurityModalVisible(true);
      return;
    }

    // No security question — go directly to chat
    setContacting(true);
    try {
      const conv = await chatService.createConversation({
        participants: [user.id, post.userId],
        postId: post.id,
      });
      router.push(`/chat/${conv.id}`);
    } catch (err: any) {
      Alert.alert('Lỗi', 'Không thể liên hệ. Vui lòng thử lại.');
    } finally {
      setContacting(false);
    }
  };

  const handleToggleSave = async () => {
    if (saving || !post) return;
    setSaving(true);
    const prevSaved = saved;
    setSaved(!saved); // optimistic
    try {
      await postService.toggleSavePost(post.id);
    } catch {
      setSaved(prevSaved); // rollback
    } finally {
      setSaving(false);
    }
  };

  const handleSubmitSecurityAnswer = async () => {
    if (!securityAnswer.trim()) {
      Alert.alert('Lỗi', 'Câu trả lời không được để trống.');
      return;
    }
    setSecurityModalVisible(false);
    setContacting(true);
    try {
      await contactRequestService.createRequest(post!.id, { answer: securityAnswer.trim() });
      Alert.alert('Thành công', 'Yêu cầu xác minh của bạn đã được gửi đến người đăng. Vui lòng chờ phản hồi.');
    } catch (err: any) {
      console.log('[ClaimOwnership] Error:', err);
      const msg = err.response?.data?.message || err.message || 'Không thể gửi yêu cầu. Vui lòng thử lại.';
      Alert.alert('Thông báo', Array.isArray(msg) ? msg[0] : msg);
    } finally {
      setContacting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Chi tiết</Text>
        <TouchableOpacity onPress={handleToggleSave} style={styles.backButton} activeOpacity={0.6}>
          <Ionicons
            name={saved ? 'bookmark' : 'bookmark-outline'}
            size={24}
            color={saved ? '#6366f1' : '#111827'}
          />
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false} bounces>
        {/* Images */}
        {post.images && post.images.length > 0 && (
          <PostImageList images={post.images} height={280} />
        )}

        <View style={styles.content}>
          {/* 1. Type Badge (no emoji icons) */}
          <View style={styles.badgeRow}>
            <View style={[styles.typeBadge, isLost ? styles.lostBadge : styles.foundBadge]}>
              <Text style={[styles.typeBadgeText, isLost ? styles.lostText : styles.foundText]}>
                {isLost ? 'Mất đồ' : 'Nhặt được'}
              </Text>
            </View>
            {post.hasReward && (
              <View style={styles.rewardBadge}>
                <Text style={styles.rewardText}>Có hậu tạ</Text>
              </View>
            )}
            {isClosed && (
              <View style={styles.closedBadge}>
                <Text style={styles.closedText}>Đã đóng</Text>
              </View>
            )}
          </View>

          {/* 2. Title + Time */}
          <Text style={styles.title}>{post.title}</Text>
          <Text style={styles.timeText}>Đăng {getRelativeTime(post.createdAt)}</Text>

          <View style={styles.divider} />

          {/* 3. Info Section: Author, Category */}
          <View style={styles.infoSection}>
            {/* Author */}
            {post.user && (
              <View style={styles.infoRow}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="person-outline" size={18} color="#6366f1" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Người đăng</Text>
                  <Text style={styles.infoValue}>{post.user.fullName}</Text>
                  {post.contactVisible && post.user.email && (
                    <Text style={styles.infoSub}>{post.user.email}</Text>
                  )}
                </View>
              </View>
            )}

            {/* Category */}
            {post.category && (
              <View style={styles.infoRow}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="pricetag-outline" size={18} color="#6366f1" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Danh mục</Text>
                  <Text style={styles.infoValue}>
                    {post.category.iconCode ? `${post.category.iconCode} ` : ''}{post.category.name}
                  </Text>
                </View>
              </View>
            )}

            {/* Time */}
            <View style={styles.infoRow}>
              <View style={styles.infoIconWrap}>
                <Ionicons name="time-outline" size={18} color="#6366f1" />
              </View>
              <View style={styles.infoContent}>
                <Text style={styles.infoLabel}>Thời gian</Text>
                <Text style={styles.infoValue}>
                  {post.happenedAt
                    ? new Date(post.happenedAt).toLocaleDateString('vi-VN', {
                      day: '2-digit', month: '2-digit', year: 'numeric',
                      hour: '2-digit', minute: '2-digit',
                    })
                    : getRelativeTime(post.createdAt)}
                </Text>
              </View>
            </View>

            {/* Location */}
            {post.location && (
              <View style={styles.infoRow}>
                <View style={styles.infoIconWrap}>
                  <Ionicons name="location-outline" size={18} color="#6366f1" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={styles.infoLabel}>Địa điểm</Text>
                  <Text style={styles.infoValue}>{post.location}</Text>
                </View>
              </View>
            )}

            {/* Reward */}
            {post.hasReward && (
              <View style={[styles.infoRow, styles.highlightBox, styles.rewardBox]}>
                <View style={[styles.infoIconWrap, styles.rewardIconWrap]}>
                  <Ionicons name="gift-outline" size={18} color="#ca8a04" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={[styles.infoLabel, { color: '#ca8a04' }]}>Hậu tạ</Text>
                  <Text style={[styles.infoValue, { color: '#a16207' }]}>Người đăng có nhã ý hậu tạ người tìm thấy</Text>
                </View>
              </View>
            )}

            {/* Security Question (Only show existence/hint) */}
            {post.securityQuestion && (
              <View style={[styles.infoRow, styles.highlightBox, styles.securityBox]}>
                <View style={[styles.infoIconWrap, styles.securityIconWrap]}>
                  <Ionicons name="shield-checkmark-outline" size={18} color="#059669" />
                </View>
                <View style={styles.infoContent}>
                  <Text style={[styles.infoLabel, { color: '#059669' }]}>Bảo mật</Text>
                  <Text style={[styles.infoValue, { color: '#047857' }]}>Bạn cần trả lời câu hỏi xác minh: "{post.securityQuestion}" khi liên hệ.</Text>
                </View>
              </View>
            )}
          </View>

          <View style={styles.divider} />

          {/* 4. Description */}
          <Text style={styles.sectionTitle}>Mô tả chi tiết</Text>
          <Text style={styles.description}>{post.description || 'Không có mô tả.'}</Text>
        </View>
      </ScrollView>

      {/* Bottom Action Bar */}
      {!isClosed && !isOwnPost && (
        <View style={styles.bottomBar}>
          {isLost ? (
            <TouchableOpacity
              style={[styles.actionButton, styles.contactButton, contacting && styles.actionButtonDisabled]}
              onPress={handleContact}
              disabled={contacting}
              activeOpacity={0.8}
            >
              {contacting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="chatbubble-ellipses-outline" size={20} color="#fff" />
                  <Text style={styles.actionButtonText}>Liên hệ người đăng</Text>
                </>
              )}
            </TouchableOpacity>
          ) : (
            <TouchableOpacity
              style={[styles.actionButton, styles.claimButton, contacting && styles.actionButtonDisabled]}
              onPress={handleClaimOwnership}
              disabled={contacting}
              activeOpacity={0.8}
            >
              {contacting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <>
                  <Ionicons name="hand-right-outline" size={20} color="#fff" />
                  <Text style={styles.actionButtonText}>Tôi là chủ nhân</Text>
                </>
              )}
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Custom Modal for Security Question (Because Alert.prompt is iOS only) */}
      <Modal visible={isSecurityModalVisible} transparent animationType="fade" onRequestClose={() => setSecurityModalVisible(false)}>
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Câu hỏi bảo mật</Text>
            <Text style={styles.modalSubtitle}>{post?.securityQuestion}</Text>
            <TextInput
              style={styles.modalInput}
              placeholder="Nhập câu trả lời..."
              value={securityAnswer}
              onChangeText={setSecurityAnswer}
              autoFocus
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.modalBtnCancel} onPress={() => setSecurityModalVisible(false)}>
                <Text style={styles.modalBtnCancelText}>Hủy</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalBtnSubmit} onPress={handleSubmitSecurityAnswer}>
                <Text style={styles.modalBtnSubmitText}>Gửi câu trả lời</Text>
              </TouchableOpacity>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    paddingHorizontal: 16, paddingVertical: 12, backgroundColor: '#f9fafb',
  },
  backButton: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 17, fontWeight: '600', color: '#111827' },
  scrollView: { flex: 1 },
  content: { padding: 20 },

  // Badges
  badgeRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginBottom: 14 },
  typeBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8 },
  lostBadge: { backgroundColor: '#fef2f2' },
  foundBadge: { backgroundColor: '#f0fdf4' },
  typeBadgeText: { fontSize: 13, fontWeight: '700' },
  lostText: { color: '#dc2626' },
  foundText: { color: '#16a34a' },
  rewardBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8, backgroundColor: '#fefce8' },
  rewardText: { fontSize: 13, fontWeight: '600', color: '#ca8a04' },
  closedBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 8, backgroundColor: '#f3f4f6' },
  closedText: { fontSize: 13, fontWeight: '600', color: '#6b7280' },

  // Title + Time
  title: { fontSize: 22, fontWeight: '700', color: '#111827', lineHeight: 30, marginBottom: 6 },
  timeText: { fontSize: 13, color: '#9ca3af' },

  divider: { height: 1, backgroundColor: '#f3f4f6', marginVertical: 20 },

  // Info Section
  infoSection: { gap: 16 },
  infoRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 14 },
  infoIconWrap: {
    width: 36, height: 36, borderRadius: 10, backgroundColor: '#eef2ff',
    justifyContent: 'center', alignItems: 'center', marginTop: 2,
  },
  infoContent: { flex: 1 },
  infoLabel: { fontSize: 12, color: '#9ca3af', marginBottom: 2 },
  infoValue: { fontSize: 15, fontWeight: '600', color: '#111827' },
  infoSub: { fontSize: 13, color: '#6b7280', marginTop: 2 },

  highlightBox: { padding: 12, borderRadius: 12, marginTop: 4, alignItems: 'center' },
  rewardBox: { backgroundColor: '#fefce8' },
  rewardIconWrap: { backgroundColor: '#fef9c3' },
  securityBox: { backgroundColor: '#ecfdf5' },
  securityIconWrap: { backgroundColor: '#d1fae5' },

  // Description
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginBottom: 10 },
  description: { fontSize: 15, color: '#374151', lineHeight: 24 },

  // Bottom bar
  bottomBar: { padding: 16, paddingBottom: 24, backgroundColor: '#ffffff', borderTopWidth: 1, borderTopColor: '#f3f4f6' },
  actionButton: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 8, paddingVertical: 15, borderRadius: 14,
  },
  actionButtonDisabled: { opacity: 0.7 },
  contactButton: { backgroundColor: '#6366f1' },
  claimButton: { backgroundColor: '#16a34a' },
  actionButtonText: { color: '#ffffff', fontSize: 16, fontWeight: '700' },

  // Error
  errorContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  errorIcon: { fontSize: 48 },
  errorText: { fontSize: 16, color: '#6b7280' },
  errorLink: { fontSize: 15, color: '#6366f1', fontWeight: '600' },

  // Modal (Security Question)
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' },
  modalContent: { width: '85%', backgroundColor: '#fff', borderRadius: 16, padding: 24, elevation: 5 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 8 },
  modalSubtitle: { fontSize: 15, color: '#374151', marginBottom: 16 },
  modalInput: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 12, fontSize: 15, marginBottom: 20 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12 },
  modalBtnCancel: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  modalBtnCancelText: { color: '#6b7280', fontSize: 15, fontWeight: '600' },
  modalBtnSubmit: { backgroundColor: '#6366f1', paddingVertical: 10, paddingHorizontal: 16, borderRadius: 8 },
  modalBtnSubmitText: { color: '#fff', fontSize: 15, fontWeight: '600' },
});
