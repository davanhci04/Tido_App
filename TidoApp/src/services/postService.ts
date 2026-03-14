import api from '@/src/constants/api';
import { Post, PostType } from '@/src/types/post';

export interface GetPostsQuery {
  limit?: number;
  cursor?: string;
  search?: string;
  type?: PostType;
  catId?: number;
  catSlug?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CursorPaginatedResponse<T> {
  meta: {
    limit: number;
    hasNextPage: boolean;
    nextCursor: string | null;
  };
  data: T[];
}

// Backend GET /posts/saved returns Post[] (with isSaved: true on each item)

export interface CreatePostData {
  title: string;
  categoryId: number;
  type: PostType;
  description?: string;
  images?: string[];
  happenedAt?: string;
  location?: string;
  contactVisible?: boolean;
  hasReward?: boolean;
  securityQuestion?: string;
}

const postService = {
  getPosts: async (query: GetPostsQuery = {}): Promise<CursorPaginatedResponse<Post>> => {
    const params = new URLSearchParams();
    if (query.limit) params.append('limit', query.limit.toString());
    if (query.cursor) params.append('cursor', query.cursor);
    if (query.search) params.append('search', query.search);
    if (query.type) params.append('type', query.type);
    // ✅ FIX: !== undefined — truthy check skips catId=0
    if (query.catId !== undefined) params.append('catId', query.catId.toString());
    // ✅ FIX: forward catSlug param (was missing)
    if (query.catSlug) params.append('catSlug', query.catSlug);
    if (query.sortOrder) params.append('sortOrder', query.sortOrder);

    // ✅ FIX: gọi GET /posts không có Authorization header
    // Backend: khi có JWT → `where.userId = { not: userId }` → exclude bài của mình
    // Khi anonymous → không filter → trả TẤT CẢ bài (kể cả bài của mình)
    const res = await api.get(`/posts?${params.toString()}`, {
      headers: { Authorization: undefined },
    });
    return res.data;
  },

  getPostById: async (id: string): Promise<Post> => {
    const res = await api.get(`/posts/${id}`);
    return res.data;
  },

  // Get current user's own posts.
  getMyPosts: async (userId: string, query: GetPostsQuery = {}): Promise<Post[]> => {
    const params = new URLSearchParams();
    params.append('limit', '100');
    if (query.cursor) params.append('cursor', query.cursor);
    if (query.type) params.append('type', query.type);

    const res = await api.get(`/posts/me?${params.toString()}`);

    const allPosts: Post[] = Array.isArray(res.data?.data)
      ? res.data.data
      : Array.isArray(res.data)
        ? res.data
        : [];

    return allPosts;
  },

  createPost: async (data: CreatePostData): Promise<Post> => {
    const res = await api.post('/posts', data);
    return res.data;
  },

  updatePost: async (id: string, data: Partial<CreatePostData & { status?: string }>): Promise<Post> => {
    const res = await api.patch(`/posts/${id}`, data);
    return res.data;
  },

  deletePost: async (id: string): Promise<boolean> => {
    const res = await api.delete(`/posts/${id}`);
    return res.data;
  },

  // GET /posts/saved → backend returns Post[] with isSaved:true on each item
  getSavedPosts: async (): Promise<Post[]> => {
    const res = await api.get('/posts/saved');
    return Array.isArray(res.data) ? res.data : [];
  },

  toggleSavePost: async (id: string): Promise<boolean> => {
    const res = await api.post(`/posts/${id}/save`);
    return res.data;
  },
};

export default postService;
