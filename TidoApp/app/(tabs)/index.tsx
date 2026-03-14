import React, { useState, useCallback, useEffect } from 'react';
import {
  StyleSheet,
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Modal,
  Pressable,
  Platform,
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { useAuth } from '@/src/context/AuthContext';
import PostCard from '@/src/components/PostCard';
import postService from '@/src/services/postService';
import categoryService, { Category } from '@/src/services/categoryService';
import { Post, PostType } from '@/src/types/post';

type FilterType = 'ALL' | PostType;

interface FilterDef {
  label: string;
  value: FilterType;
  icon: keyof typeof Ionicons.glyphMap;
  activeColor: string;
  activeBg: string;
}

const FILTERS: FilterDef[] = [
  { label: 'Tất cả', value: 'ALL', icon: 'grid-outline', activeColor: '#6366f1', activeBg: '#eef2ff' },
  { label: 'Thất lạc', value: 'LOST', icon: 'search-outline', activeColor: '#dc2626', activeBg: '#fef2f2' },
  { label: 'Tìm thấy', value: 'FOUND', icon: 'checkmark-circle-outline', activeColor: '#16a34a', activeBg: '#f0fdf4' },
];

export default function HomeScreen() {
  const { user } = useAuth();
  const router = useRouter();
  const [posts, setPosts] = useState<Post[]>([]);
  const [activeFilter, setActiveFilter] = useState<FilterType>('ALL');
  const [activeCategoryId, setActiveCategoryId] = useState<number | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [showCategoryDropdown, setShowCategoryDropdown] = useState(false);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    categoryService.getAll().then(setCategories).catch(console.log);
  }, []);

  const fetchPosts = useCallback(
    async (cursor?: string | null, isRefresh: boolean = false) => {
      try {
        const query: any = { limit: 20 };
        if (cursor) query.cursor = cursor;
        if (activeFilter !== 'ALL') query.type = activeFilter;
        // FIX: use !== null — truthy check fails for id=0
        if (activeCategoryId !== null) query.catId = activeCategoryId;

        const result = await postService.getPosts(query);
        // FIX: optional chaining on result.data
        const newPosts = Array.isArray(result?.data) ? result.data : [];

        if (isRefresh || !cursor) {
          setPosts(newPosts);
        } else {
          setPosts((prev) => [...prev, ...newPosts]);
        }

        setHasMore(result.meta?.hasNextPage ?? false);
        setNextCursor(result.meta?.nextCursor ?? null);
      } catch (error) {
        console.log('[Home] Error fetching posts:', error);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [activeFilter, activeCategoryId]
  );

  useEffect(() => {
    setLoading(true);
    setNextCursor(null);
    fetchPosts(null);
  }, [activeFilter, activeCategoryId]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    fetchPosts(null, true);
  }, [fetchPosts]);

  const onLoadMore = () => {
    if (hasMore && !loading && nextCursor) fetchPosts(nextCursor);
  };

  // Sync saved posts when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setSavedIds(new Set());
        return;
      }
      postService.getSavedPosts()
        .then((savedPosts) => {
          setSavedIds(new Set(savedPosts.map((p) => p.id)));
        })
        .catch(() => { });
    }, [user])
  );

  const firstName = user?.fullName?.split(' ').pop() || 'bạn';

  const renderHeader = () => (
    <View style={styles.headerSection}>
      {/* Top bar with avatar */}
      <View style={styles.topBar}>
        <View style={styles.topBarLeft}>
          <View style={styles.avatar}>
            {(() => {
              const hasRealAvatar = !!user?.avatarUrl &&
                !user?.avatarUrl.includes('ui-avatars.com') &&
                user?.avatarUrl !== 'null';

              if (hasRealAvatar) {
                return <Image source={{ uri: user?.avatarUrl! }} style={styles.avatarImage} />;
              }
              return (
                <Text style={styles.avatarText}>
                  {user?.fullName?.charAt(0)?.toUpperCase() || 'T'}
                </Text>
              );
            })()}
          </View>
          <View>
            <Text style={styles.greeting}>Xin chào, {firstName}</Text>
            <Text style={styles.subtitle}>Tìm kiếm đồ thất lạc</Text>
          </View>
        </View>
      </View>

      {/* Filter pills */}
      <View style={styles.filterRow}>
        {FILTERS.map((filter) => {
          const isActive = activeFilter === filter.value;
          return (
            <TouchableOpacity
              key={filter.value}
              style={[
                styles.filterPill,
                isActive && { backgroundColor: filter.activeBg, borderColor: filter.activeColor },
              ]}
              onPress={() => setActiveFilter(filter.value)}
              activeOpacity={0.7}
            >
              <Ionicons
                name={filter.icon}
                size={14}
                color={isActive ? filter.activeColor : '#9ca3af'}
              />
              <Text
                style={[
                  styles.filterPillText,
                  isActive && { color: filter.activeColor },
                ]}
              >
                {filter.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Category dropdown */}
      <TouchableOpacity
        style={styles.categoryDropdown}
        onPress={() => setShowCategoryDropdown(true)}
        activeOpacity={0.7}
      >
        <Ionicons name="pricetag-outline" size={16} color="#6b7280" />
        <Text style={activeCategoryId ? styles.categoryDropdownValue : styles.categoryDropdownPlaceholder}>
          {activeCategoryId
            ? (() => {
              // FIX: optional chaining on categories.find
              const cat = categories?.find((c) => c.id === activeCategoryId);
              return cat ? `${cat.iconCode ? cat.iconCode + ' ' : ''}${cat.name}` : 'Tất cả danh mục';
            })()
            : 'Tất cả danh mục'}
        </Text>
        <Ionicons name="chevron-down" size={16} color="#9ca3af" />
      </TouchableOpacity>

      <Modal visible={showCategoryDropdown} transparent animationType="fade">
        <Pressable style={styles.modalOverlay} onPress={() => setShowCategoryDropdown(false)}>
          <Pressable style={styles.modalContent}>
            <Text style={styles.modalTitle}>Chọn danh mục</Text>
            <TouchableOpacity
              style={[styles.modalItem, activeCategoryId === null && styles.modalItemActive]}
              onPress={() => { setActiveCategoryId(null); setShowCategoryDropdown(false); }}
            >
              <Text style={[styles.modalItemText, activeCategoryId === null && styles.modalItemTextActive]}>
                Tất cả danh mục
              </Text>
              {activeCategoryId === null && <Ionicons name="checkmark" size={20} color="#6366f1" />}
            </TouchableOpacity>
            <FlatList
              data={categories}
              keyExtractor={(item) => item.id.toString()}
              renderItem={({ item }) => {
                const isActive = activeCategoryId === item.id;
                return (
                  <TouchableOpacity
                    style={[styles.modalItem, isActive && styles.modalItemActive]}
                    onPress={() => { setActiveCategoryId(item.id); setShowCategoryDropdown(false); }}
                  >
                    <Text style={[styles.modalItemText, isActive && styles.modalItemTextActive]}>
                      {item.iconCode ? `${item.iconCode} ` : ''}{item.name}
                    </Text>
                    {isActive && <Ionicons name="checkmark" size={20} color="#6366f1" />}
                  </TouchableOpacity>
                );
              }}
              style={{ maxHeight: 300 }}
            />
          </Pressable>
        </Pressable>
      </Modal>

      {/* Results count
      {!loading && posts.length > 0 && (
        <Text style={styles.resultCount}>
          {`${posts.length} bài đăng`}
        </Text>
      )} */}
    </View>
  );

  console.log(user?.avatarUrl);

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <View style={styles.emptyIconWrap}>
          <Ionicons name="file-tray-outline" size={40} color="#d1d5db" />
        </View>
        <Text style={styles.emptyTitle}>Chưa có tin nào</Text>
        <Text style={styles.emptyText}>
          {activeFilter === 'ALL'
            ? 'Hãy là người đầu tiên đăng tin!'
            : 'Không tìm thấy tin phù hợp. Thử bộ lọc khác.'}
        </Text>
        <TouchableOpacity style={styles.emptyRefreshBtn} onPress={onRefresh}>
          <Ionicons name="refresh-outline" size={16} color="#6366f1" />
          <Text style={styles.emptyRefreshText}>Làm mới</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderFooter = () => {
    if (!hasMore || posts.length === 0) return null;
    return (
      <View style={styles.loadingMore}>
        <ActivityIndicator size="small" color="#6366f1" />
        <Text style={styles.loadingMoreText}>Đang tải thêm...</Text>
      </View>
    );
  };

  if (loading && posts.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        {renderHeader()}
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366f1" />
          <Text style={styles.loadingText}>Đang tải...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        data={posts}
        renderItem={({ item }) => <PostCard post={item} initialSaved={savedIds.has(item.id)} />}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={renderEmpty}
        ListFooterComponent={renderFooter}
        showsVerticalScrollIndicator={false}
        onEndReached={onLoadMore}
        onEndReachedThreshold={0.3}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#6366f1"
            colors={['#6366f1']}
          />
        }
      />

      {/* Floating Action Button (FAB) for Creating a Post */}
      <TouchableOpacity
        style={styles.fab}
        activeOpacity={0.8}
        onPress={() => router.push('/create-post')}
      >
        <Ionicons name="add" size={32} color="#ffffff" />
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f9fafb',
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 96, // Account for slimmer floating tab bar
  },

  // Header
  headerSection: {
    marginBottom: 16,
    paddingTop: 4,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  topBarLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44, height: 44, borderRadius: 22,
    backgroundColor: '#6366f1',
    justifyContent: 'center', alignItems: 'center',
    overflow: 'hidden',
  },
  avatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#ffffff',
  },
  avatarImage: { width: '100%', height: '100%' },
  greeting: {
    fontSize: 20,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 1,
  },
  subtitle: {
    fontSize: 13,
    color: '#9ca3af',
  },

  // Filters
  filterRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#ffffff',
    borderWidth: 1.5,
    borderColor: '#e5e7eb',
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6b7280',
  },

  // Category dropdown
  categoryDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 14,
    gap: 8,
  },
  categoryDropdownValue: {
    flex: 1,
    fontSize: 14,
    color: '#111827',
    fontWeight: '500',
  },
  categoryDropdownPlaceholder: {
    flex: 1,
    fontSize: 14,
    color: '#9ca3af',
  },

  // Category Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    paddingHorizontal: 30,
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 8,
    maxHeight: '60%',
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#111827',
    textAlign: 'center',
    marginBottom: 12,
  },
  modalItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 13,
    paddingHorizontal: 16,
    borderRadius: 10,
    marginHorizontal: 4,
  },
  modalItemActive: { backgroundColor: '#eef2ff' },
  modalItemText: { fontSize: 15, color: '#374151' },
  modalItemTextActive: { color: '#6366f1', fontWeight: '600' },

  // Result count
  resultCount: {
    fontSize: 12,
    color: '#9ca3af',
    marginBottom: 4,
  },

  // Empty
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 48,
    paddingHorizontal: 32,
  },
  emptyIconWrap: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#f3f4f6',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 6,
  },
  emptyText: {
    fontSize: 14,
    color: '#9ca3af',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 20,
  },
  emptyRefreshBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#eef2ff',
  },
  emptyRefreshText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6366f1',
  },

  // Loading
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#9ca3af',
  },
  loadingMore: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 16,
  },
  loadingMoreText: {
    fontSize: 13,
    color: '#9ca3af',
  },

  // Floating Action Button
  fab: {
    position: 'absolute',
    bottom: Platform.OS === 'ios' ? 96 : 84, // Lowered following tab bar height reduction
    right: 20,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#6366f1',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#4f46e5',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
});
