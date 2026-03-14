// Types matching backend IPost interface

export type PostType = 'LOST' | 'FOUND';
export type PostStatus = 'OPEN' | 'CLOSED' | 'HIDDEN';

export interface PostAuthor {
  id?: string;
  fullName: string;
  avatarUrl: string | null;
  phoneNumber?: string | null;
  email?: string;
}

export interface PostCategory {
  id?: number;
  name: string;
  slug: string;
  iconCode?: string | null;
}

export interface Post {
  id: string;
  userId: string;
  title: string;
  description: string | null;
  images: string[];
  type: PostType;
  status: PostStatus;
  hasReward?: boolean;
  securityQuestion?: string | null;
  contactVisible: boolean;
  location?: string | null;
  happenedAt: string | null;
  createdAt: string;
  updatedAt: string;
  user?: PostAuthor;
  category?: PostCategory;
  isSaved?: boolean;
}
