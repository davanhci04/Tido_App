// Types matching backend chat interfaces

export interface ConversationLastMessage {
  content: string;
  senderId: string;
  createdAt: string;
  isRead: boolean;
}

export interface ConversationRecipient {
  id: string;
  fullName: string;
  avatarUrl: string | null;
}

export interface Conversation {
  id: string;
  participants: string[]; // array of user IDs
  postId?: string;
  lastMessage?: ConversationLastMessage | null;
  recipient: ConversationRecipient; // resolved "other" user
  unreadCount: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  type: 'text' | 'image';
  imageUrl?: string;
  imageUrls?: string[];
  isRead?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface MessagesResponse {
  messages: ChatMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface SearchUserResult {
  id: string;
  fullName: string;
  avatarUrl: string | null;
}
