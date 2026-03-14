import api from '@/src/constants/api';
import { AppNotification } from '@/src/types/notification';

const notificationService = {
  getNotifications: async (): Promise<AppNotification[]> => {
    const res = await api.get('/notifications');
    // Backend returns directly the list, or { data, ... }. Our interceptor unwraps {statusCode, success, data}.
    return Array.isArray(res.data) ? res.data : [];
  },

  getUnreadCount: async (): Promise<number> => {
    const res = await api.get('/notifications/unread-count');
    return res.data; // Assuming it returns a number directly after interceptor unwrap
  },

  markAsRead: async (id: string): Promise<boolean> => {
    const res = await api.patch(`/notifications/${id}/read`);
    return res.data; // true/false or similar
  },

  markAllAsRead: async (): Promise<boolean> => {
    const res = await api.patch('/notifications/read-all');
    return res.data;
  },
};

export default notificationService;
