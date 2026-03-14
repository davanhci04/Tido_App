import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/src/context/AuthContext';

import PostCard from '@/src/components/PostCard';
import postService from '@/src/services/postService';
import categoryService, { Category } from '@/src/services/categoryService';
import { Post, PostType } from '@/src/types/post';

type FilterType = 'ALL' | PostType;

const TYPE_FILTERS: { label: string; value: FilterType }[] = [
  { label: 'Tất cả', value: 'ALL' },
  { label: 'Thất lạc', value: 'LOST' },
  { label: 'Tìm thấy', value: 'FOUND' },
];

export default function SearchScreen() {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<FilterType>('ALL');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');
  const [categoryFilter, setCategoryFilter] = useState<number | null>(null);

  // Modal logic
  const [isFilterModalVisible, setFilterModalVisible] = useState(false);
  const [tempTypeFilter, setTempTypeFilter] = useState<FilterType>('ALL');
  const [tempSortOrder, setTempSortOrder] = useState<'desc' | 'asc'>('desc');
  const [tempCategoryFilter, setTempCategoryFilter] = useState<number | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [savedIds, setSavedIds] = useState<Set<string>>(new Set());
  const debounceTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Fetch categories on mount
  useEffect(() => {
    categoryService.getAll().then(setCategories).catch(console.log);
  }, []);

  const fetchPosts = useCallback(
    async (cursor?: string | null, isNewSearch: boolean = false) => {
      try {
        setLoading(true);
        const params: any = { limit: 20 };
        if (cursor) params.cursor = cursor;
        if (query.trim()) params.search = query.trim();
        if (typeFilter !== 'ALL') params.type = typeFilter;
        if (categoryFilter !== null) params.catId = categoryFilter;
        params.sortOrder = sortOrder;

        const result = await postService.getPosts(params);
        // FIX: guard result.data is actually an array
        const newPosts = Array.isArray(result?.data) ? result.data : [];

        if (isNewSearch || !cursor) {
          setPosts(newPosts);
        } else {
          setPosts((prev) => [...prev, ...newPosts]);
        }

        setHasMore(result.meta?.hasNextPage ?? false);
        setNextCursor(result.meta?.nextCursor ?? null);
      } catch (error) {
        console.log('[Search] Error:', error);
      } finally {
        setLoading(false);
      }
    },
    [query, typeFilter, categoryFilter, sortOrder]
  );

  // Debounced search on query/filter change
  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      fetchPosts(null, true);
    }, 400);
    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [query, typeFilter, categoryFilter, sortOrder]);

  // Sync saved posts when screen comes into focus
  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setSavedIds(new Set());
        return;
      }
      postService.getSavedPosts()
        .then((savedList) => {
          setSavedIds(new Set(savedList.map((p) => p.id)));
        })
        .catch(() => { });
    }, [user])
  );

  const onLoadMore = () => {
    if (hasMore && !loading && nextCursor) {
      fetchPosts(nextCursor);
    }
  };

  const openFilterModal = () => {
    setTempTypeFilter(typeFilter);
    setTempSortOrder(sortOrder);
    setTempCategoryFilter(categoryFilter);
    setFilterModalVisible(true);
  };

  const applyFilters = () => {
    setTypeFilter(tempTypeFilter);
    setSortOrder(tempSortOrder);
    setCategoryFilter(tempCategoryFilter);
    setFilterModalVisible(false);
  };

  const resetFilters = () => {
    setTempTypeFilter('ALL');
    setTempSortOrder('desc');
    setTempCategoryFilter(null);
  };

  // Determine if any custom filter is active
  const hasActiveFilters = typeFilter !== 'ALL' || sortOrder !== 'desc' || categoryFilter !== null;

  const renderHeader = () => {
    if (loading || posts.length === 0) return null;
    return (
      <View style={{ paddingHorizontal: 16, marginTop: 16, marginBottom: 8 }}>
        <Text style={styles.resultCount}>
          {`${posts.length} bài đăng`}
        </Text>
      </View>
    );
  };

  const renderEmpty = () => {
    if (loading) return null;
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyIcon}>🔍</Text>
        <Text style={styles.emptyTitle}>Không tìm thấy kết quả</Text>
        <Text style={styles.emptyText}>Thử thay đổi từ khóa hoặc bộ lọc.</Text>
      </View>
    );
  };

  const renderFooter = () => {
    if (!loading || posts.length === 0) return null;
    return (
      <View style={styles.loadingMore}>
        <ActivityIndicator size="small" color="#6366f1" />
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Tìm kiếm</Text>
      </View>

      <View style={styles.searchBarRow}>
        <View style={styles.searchBarContainer}>
          <Ionicons name="search-outline" size={20} color="#9ca3af" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm kiếm bài đăng..."
            placeholderTextColor="#9ca3af"
            value={query}
            onChangeText={setQuery}
            returnKeyType="search"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} style={styles.clearBtn}>
              <Ionicons name="close-circle" size={20} color="#9ca3af" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity style={styles.filterBtn} onPress={openFilterModal} activeOpacity={0.7}>
          <Ionicons name="options-outline" size={24} color={hasActiveFilters ? '#4f46e5' : '#4b5563'} />
          {hasActiveFilters && <View style={styles.filterBadge} />}
        </TouchableOpacity>
      </View>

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
      />

      {/* Modern Filter Bottom Sheet */}
      <Modal visible={isFilterModalVisible} transparent animationType="slide" onRequestClose={() => setFilterModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setFilterModalVisible(false)} />
          <View style={styles.modalContent}>
            {/* Handle Bar */}
            <View style={styles.modalHandleWrap}>
              <View style={styles.modalHandle} />
            </View>

            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Bộ lọc tìm kiếm</Text>
              <TouchableOpacity onPress={resetFilters}>
                <Text style={styles.modalResetText}>Thiết lập lại</Text>
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator={false}>
              {/* Type Filter */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Loại tin</Text>
                <View style={styles.segmentsRow}>
                  {TYPE_FILTERS.map((filter) => (
                    <TouchableOpacity
                      key={filter.value}
                      style={[styles.segmentBtn, tempTypeFilter === filter.value && styles.segmentBtnActive]}
                      onPress={() => setTempTypeFilter(filter.value)}
                    >
                      <Text style={[styles.segmentText, tempTypeFilter === filter.value && styles.segmentTextActive]}>
                        {filter.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Sort Order */}
              <View style={styles.filterGroup}>
                <Text style={styles.filterLabel}>Sắp xếp theo</Text>
                <View style={styles.segmentsRow}>
                  <TouchableOpacity
                    style={[styles.segmentBtn, tempSortOrder === 'desc' && styles.segmentBtnActive]}
                    onPress={() => setTempSortOrder('desc')}
                  >
                    <Text style={[styles.segmentText, tempSortOrder === 'desc' && styles.segmentTextActive]}>Mới nhất</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.segmentBtn, tempSortOrder === 'asc' && styles.segmentBtnActive]}
                    onPress={() => setTempSortOrder('asc')}
                  >
                    <Text style={[styles.segmentText, tempSortOrder === 'asc' && styles.segmentTextActive]}>Cũ nhất</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Category */}
              {categories.length > 0 && (
                <View style={styles.filterGroup}>
                  <Text style={styles.filterLabel}>Danh mục</Text>
                  <View style={styles.wrapRow}>
                    <TouchableOpacity
                      style={[styles.wrapChip, tempCategoryFilter === null && styles.wrapChipActive]}
                      onPress={() => setTempCategoryFilter(null)}
                    >
                      <Text style={[styles.wrapChipText, tempCategoryFilter === null && styles.wrapChipTextActive]}>
                        Tất cả
                      </Text>
                    </TouchableOpacity>
                    {categories.map((cat) => (
                      <TouchableOpacity
                        key={cat.id}
                        style={[styles.wrapChip, tempCategoryFilter === cat.id && styles.wrapChipActive]}
                        onPress={() => setTempCategoryFilter(cat.id)}
                      >
                        <Text style={[styles.wrapChipText, tempCategoryFilter === cat.id && styles.wrapChipTextActive]}>
                          {cat.iconCode ? `${cat.iconCode} ` : ''}{cat.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity style={styles.applyBtn} onPress={applyFilters}>
                <Text style={styles.applyBtnText}>Áp dụng</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f9fafb' },
  header: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 8 },
  headerTitle: { fontSize: 28, fontWeight: '700', color: '#111827' },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    marginBottom: 8,
    gap: 12,
  },
  searchBarContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    paddingHorizontal: 14,
  },
  searchIcon: { marginRight: 8 },
  searchInput: { flex: 1, paddingVertical: 12, fontSize: 15, color: '#111827' },
  clearBtn: { padding: 4 },
  filterBtn: {
    width: 48,
    height: 48,
    backgroundColor: '#ffffff',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterBadge: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
    borderWidth: 1,
    borderColor: '#ffffff',
  },

  resultCount: {
    fontSize: 16,
    color: '#6b7280',
    fontWeight: '500',
  },
  listContent: { paddingBottom: 96, paddingHorizontal: 16 }, // Accounting for slimmer floating tab bar
  emptyContainer: { alignItems: 'center', paddingVertical: 60, paddingHorizontal: 20 },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 18, fontWeight: '600', color: '#374151', marginBottom: 6 },
  emptyText: { fontSize: 14, color: '#9ca3af', textAlign: 'center', lineHeight: 20 },
  loadingMore: { paddingVertical: 16, alignItems: 'center' },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  modalContent: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '80%',
    paddingBottom: 30, // SafeArea
  },
  modalHandleWrap: {
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 8,
  },
  modalHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#e5e7eb',
    borderRadius: 2,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f3f4f6',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  modalResetText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#6366f1',
  },
  modalScroll: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 24,
  },
  filterGroup: {
    marginBottom: 24,
  },
  filterLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 12,
  },
  segmentsRow: {
    flexDirection: 'row',
    backgroundColor: '#f3f4f6',
    borderRadius: 12,
    padding: 4,
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  segmentBtnActive: {
    backgroundColor: '#ffffff',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
  },
  segmentTextActive: {
    color: '#111827',
    fontWeight: '600',
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  wrapChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#f9fafb',
    borderWidth: 1,
    borderColor: '#e5e7eb',
    borderRadius: 20,
  },
  wrapChipActive: {
    backgroundColor: '#eef2ff',
    borderColor: '#6366f1',
  },
  wrapChipText: {
    fontSize: 14,
    color: '#4b5563',
  },
  wrapChipTextActive: {
    color: '#4f46e5',
    fontWeight: '600',
  },
  modalFooter: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  applyBtn: {
    backgroundColor: '#6366f1',
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  applyBtnText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
