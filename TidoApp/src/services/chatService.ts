import api from '@/src/constants/api';
import { Conversation, ChatMessage, MessagesResponse, SearchUserResult } from '@/src/types/chat';

export interface CreateConversationData {
  participants: string[];
  postId?: string;
}

export interface SendMessageData {
  content: string;
  type?: 'text' | 'image';
  imageUrls?: string[];
}

const chatService = {
  getConversations: async (): Promise<Conversation[]> => {
    const res = await api.get('/chats/conversations');
    return res.data;
  },

  getMessages: async (
    conversationId: string,
    limit: number = 50,
    cursor?: string
  ): Promise<MessagesResponse> => {
    const params = new URLSearchParams();
    params.append('limit', limit.toString());
    if (cursor) params.append('cursor', cursor);

    const res = await api.get(
      `/chats/conversation/${conversationId}/messages?${params.toString()}`
    );
    return res.data;
  },

  sendMessage: async (
    conversationId: string,
    data: SendMessageData
  ): Promise<ChatMessage> => {
    const res = await api.post(
      `/chats/conversation/${conversationId}/messages`,
      data
    );
    return res.data;
  },

  createConversation: async (data: CreateConversationData): Promise<any> => {
    const res = await api.post('/chats', data);
    return res.data;
  },

  deleteConversation: async (id: string): Promise<void> => {
    await api.delete(`/chats/conversation/${id}`);
  },

  getUnreadCount: async (): Promise<number> => {
    const res = await api.get('/chats/unread-count');
    return res.data;
  },

  searchUsers: async (query: string): Promise<SearchUserResult[]> => {
    const encoded = encodeURIComponent(query);
    const res = await api.get(`/chats/search?query=${encoded}`);
    return res.data;
  },
};

export default chatService;
