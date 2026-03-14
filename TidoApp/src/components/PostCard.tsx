import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Pressable } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Post } from '@/src/types/post';
import postService from '@/src/services/postService';

interface PostCardProps {
  post: Post;
  initialSaved?: boolean;
}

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

export default function PostCard({ post, initialSaved }: PostCardProps) {
  const router = useRouter();
  // FIX: use post.isSaved from backend as fallback when initialSaved not explicitly set
  const [saved, setSaved] = useState(initialSaved ?? post?.isSaved ?? false);
  const [saving, setSaving] = useState(false);

  const isLost = post.type === 'LOST';
  const isClosed = post.status === 'CLOSED';

  const handleToggleSave = async () => {
    if (saving) return;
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

  return (
    <Pressable
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]}
      onPress={() => router.push(`/post/${post.id}`)}
    >
      {/* Thumbnail */}
      {post.images && post.images.length > 0 ? (
        <Image
          source={{ uri: post.images[0] }}
          style={styles.thumbnail}
          contentFit="cover"
          transition={200}
        />
      ) : (
        <View style={[styles.thumbnail, styles.noImage]}>
          <Ionicons name="image-outline" size={28} color="#d1d5db" />
        </View>
      )}

      {/* Content */}
      <View style={styles.content}>
        {/* Top row: badges + save button */}
        <View style={styles.topRow}>
          <View style={styles.badgeRow}>
            <View style={[styles.typeBadge, isLost ? styles.lostBadge : styles.foundBadge]}>
              <Text style={[styles.typeBadgeText, isLost ? styles.lostText : styles.foundText]}>
                {isLost ? 'Thất lạc' : 'Tìm thấy'}
              </Text>
            </View>
            {post.hasReward && (
              <View style={styles.rewardBadge}>
                <Text style={styles.rewardText}> Có hậu tạ</Text>
              </View>
            )}
            {isClosed && (
              <View style={styles.closedBadge}>
                <Text style={styles.closedText}>Đã đóng</Text>
              </View>
            )}
          </View>
          <TouchableOpacity
            onPress={(e) => {
              e.stopPropagation();
              handleToggleSave();
            }}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            activeOpacity={0.6}
          >
            <Ionicons
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={20}
              color={saved ? '#6366f1' : '#9ca3af'}
            />
          </TouchableOpacity>
        </View>

        {/* Title */}
        <Text style={styles.title} numberOfLines={2}>
          {post.title}
        </Text>

        {/* Meta row */}
        <View style={styles.metaRow}>
          {post.category ? (
            <Text style={styles.category}>
              {post.category.iconCode || ''} {post.category.name}
            </Text>
          ) : (
            <Text style={styles.category} />
          )}
          <Text style={styles.time}>{getRelativeTime(post.createdAt || post.updatedAt)}</Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 14,
    marginBottom: 12,
    flexDirection: 'row',
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#f3f4f6',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 2,
  },
  thumbnail: {
    width: 110,
    height: 110,
  },
  noImage: {
    backgroundColor: '#f3f4f6',
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
  },
  content: {
    flex: 1,
    padding: 12,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
    flex: 1,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  lostBadge: {
    backgroundColor: '#fef2f2',
  },
  foundBadge: {
    backgroundColor: '#f0fdf4',
  },
  typeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  lostText: {
    color: '#dc2626',
  },
  foundText: {
    color: '#16a34a',
  },
  rewardBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#fefce8',
  },
  rewardText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#ca8a04',
  },
  closedBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: '#f3f4f6',
  },
  closedText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6b7280',
  },
  title: {
    fontSize: 15,
    fontWeight: '600',
    color: '#111827',
    lineHeight: 20,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  category: {
    fontSize: 12,
    color: '#6b7280',
  },
  time: {
    fontSize: 12,
    color: '#9ca3af',
  },
});
