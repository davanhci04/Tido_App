import React, { useState, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import PostCard from '@/src/components/PostCard';
import postService from '@/src/services/postService';
import { useAuth } from '@/src/context/AuthContext';
import { Post, PostType } from '@/src/types/post';

type FilterType = 'ALL' | 'OPEN' | 'CLOSED_HIDDEN';

const FILTERS: { label: string; value: FilterType }[] = [
  { label: 'Tất cả', value: 'ALL' },
  { label: 'Đang hiển thị', value: 'OPEN' },
  { label: 'Đã ẩn/Đã xong', value: 'CLOSED_HIDDEN' },
];

export default function MyPostsScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [allPosts, setAllPosts] = useState<Post[]>([]);
  const [filter, setFilter] = useState<FilterType>('ALL');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchMyPosts = useCallback(async () => {
    if (!user?.id) return;
    try {
      const data = await postService.getMyPosts(user.id);
      setAllPosts(data);
    } catch (error) {
      console.log('[MyPosts] Error:', error);
      Alert.alert('Lỗi', 'Không thể tải bài đăng. Vui lòng thử lại.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.id]);

  useEffect(() => {
    fetchMyPosts();
  }, [fetchMyPosts]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchMyPosts();
  }, [fetchMyPosts]);

  const posts = filter === 'ALL'
    ? allPosts
    : allPosts.filter((p) => filter === 'OPEN' ? p.status === 'OPEN' : (p.status === 'CLOSED' || p.status === 'HIDDEN'));

  const handleDeletePost = (postId: string) => {
    Alert.alert(
      'Xóa bài đăng',
      'Bạn có chắc muốn xóa bài đăng này không?',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Xóa',
          style: 'destructive',
          onPress: async () => {
            try {
              await postService.deletePost(postId);
              setAllPosts((prev) => prev.filter((p) => p.id !== postId));
            } catch {
              Alert.alert('Lỗi', 'Không thể xóa bài đăng. Vui lòng thử lại.');
            }
          },
        },
      ]
    );
  };

  const handleMarkAsDone = (post: Post) => {
    const actionName = post.type === 'FOUND' ? 'Đã trao trả' : 'Đã tìm thấy';
    Alert.alert(
      'Xác nhận',
      `Bạn chắc chắn muốn đánh dấu bài đăng này là "${actionName}"?`,
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Đồng ý',
          onPress: async () => {
            try {
              setLoading(true);
              const updated = await postService.updatePost(post.id, { status: 'CLOSED' });
              setAllPosts((prev) => prev.map((p) => p.id === updated.id ? updated : p));
            } catch {
              Alert.alert('Lỗi', `Cập nhật thất bại. Vui lòng thử lại.`);
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleHidePost = (post: Post) => {
    Alert.alert(
      'Ẩn bài đăng',
      'Bạn có chắc muốn ẩn bài đăng này? Bài đăng sẽ không còn hiển thị, nhưng bạn vẫn có thể xem lại trong Hồ sơ.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Ẩn',
          onPress: async () => {
            try {
              setLoading(true);
              const updated = await postService.updatePost(post.id, { status: 'HIDDEN' });
              setAllPosts((prev) => prev.map((p) => p.id === updated.id ? updated : p));
            } catch {
              Alert.alert('Lỗi', `Cập nhật thất bại. Vui lòng thử lại.`);
            } finally {
              setLoading(false);
            }
          },
        },
      ]
    );
  };

  const renderItem = ({ item }: { item: Post }) => (
    <View style={styles.postWrapper}>
      <PostCard post={item} initialSaved={false} />
      {/* Action row below card */}
      <View style={styles.postActions}>
        <View style={[
          styles.statusBadge,
          item.status === 'OPEN' ? styles.statusOpen
            : item.status === 'CLOSED' ? styles.statusClosed
              : styles.statusHidden,
        ]}>
          <Text style={[
            styles.statusText,
            item.status === 'OPEN' ? styles.statusTextOpen
              : item.status === 'CLOSED' ? styles.statusTextClosed
                : styles.statusTextHidden,
          ]}>
            {item.status === 'OPEN' ? 'Đang mở'
              : item.status === 'CLOSED' ? 'Đã đóng'
                : 'Đã ẩn'}
          </Text>
        </View>
        <View style={styles.actionGroup}>
          {item.status === 'OPEN' && (
            <>
              <TouchableOpacity
                style={[styles.actionBtn, styles.doneBtn]}
                onPress={() => handleMarkAsDone(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="checkmark-circle-outline" size={16} color="#059669" />
                <Text style={styles.doneBtnText}>{item.type === 'FOUND' ? 'Trao trả' : 'Tìm thấy'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.actionBtn, styles.hideBtn]}
                onPress={() => handleHidePost(item)}
                activeOpacity={0.7}
              >
                <Ionicons name="eye-off-outline" size={16} color="#4b5563" />
                <Text style={styles.hideBtnText}>Ẩn</Text>
              </TouchableOpacity>
            </>
          )}
          <TouchableOpacity
            style={[styles.actionBtn, styles.deleteBtn]}
            onPress={() => handleDeletePost(item.id)}
            activeOpacity={0.7}
          >
            <Ionicons name="trash-outline" size={16} color="#dc2626" />
            <Text style={styles.deleteBtnText}>Xóa</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.replace('/(tabs)/profile')} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#111827" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Bài đăng của tôi</Text>
        <View style={styles.backBtn} />
      </View>

      {/* Filter tabs */}
      <View style={styles.filterRow}>
        {FILTERS.map((f) => (
          <TouchableOpacity
            key={f.value}
            style={[styles.filterChip, filter === f.value && styles.filterChipActive]}
            onPress={() => setFilter(f.value)}
            activeOpacity={0.7}
          >
            <Text style={[styles.filterText, filter === f.value && styles.filterTextActive]}>
              {f.label}
            </Text>
          </TouchableOpacity>
        ))}
        <View style={styles.countBadge}>
          <Text style={styles.countText}>{posts.length}</Text>
        </View>
      </View>

      {/* List */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
        </View>
      ) : (
        <FlatList
          data={posts}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#6366f1" colors={['#6366f1']} />
          }
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="create-outline" size={48} color="#d1d5db" />
              <Text style={styles.emptyTitle}>Chưa có bài đăng nào</Text>
              <Text style={styles.emptyText}>Tạo bài đăng đầu tiên của bạn!</Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },

  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'center' },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#111827' },

  filterRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 16, paddingVertical: 12,
    backgroundColor: '#ffffff', borderBottomWidth: 1, borderBottomColor: '#f3f4f6',
  },
  filterChip: {
    paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20,
    backgroundColor: '#f3f4f6', borderWidth: 1, borderColor: 'transparent',
  },
  filterChipActive: { backgroundColor: '#111827', borderColor: '#111827' },
  filterText: { fontSize: 13, fontWeight: '600', color: '#374151' },
  filterTextActive: { color: '#ffffff' },
  countBadge: {
    marginLeft: 'auto',
    backgroundColor: '#eef2ff', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4,
  },
  countText: { fontSize: 13, fontWeight: '700', color: '#6366f1' },

  listContent: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24 },

  postWrapper: { marginBottom: 4 },
  postActions: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 4, paddingBottom: 12, marginTop: -4,
  },
  statusBadge: {
    paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8,
  },
  statusOpen: { backgroundColor: '#f0fdf4' },
  statusClosed: { backgroundColor: '#f3f4f6' },
  statusHidden: { backgroundColor: '#fef2f2' },
  statusText: { fontSize: 12, fontWeight: '600' },
  statusTextOpen: { color: '#16a34a' },
  statusTextClosed: { color: '#6b7280' },
  statusTextHidden: { color: '#dc2626' },
  actionGroup: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end', paddingTop: 8 },
  actionBtn: {
    flexDirection: 'row', alignItems: 'center', gap: 4,
    paddingHorizontal: 10, paddingVertical: 6,
    borderRadius: 8,
  },
  doneBtn: { backgroundColor: '#d1fae5' },
  doneBtnText: { fontSize: 13, fontWeight: '600', color: '#059669' },
  hideBtn: { backgroundColor: '#f3f4f6' },
  hideBtnText: { fontSize: 13, fontWeight: '600', color: '#4b5563' },
  deleteBtn: { backgroundColor: '#fef2f2' },
  deleteBtnText: { fontSize: 13, fontWeight: '600', color: '#dc2626' },

  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyContainer: { alignItems: 'center', paddingVertical: 80, gap: 8 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: '#374151' },
  emptyText: { fontSize: 14, color: '#9ca3af' },
});
