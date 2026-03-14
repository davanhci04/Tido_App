export type NotificationType =
  | 'NEW_MESSAGE'
  | 'POST_MATCH'
  | 'POST_STATUS_CHANGED'
  | 'SYSTEM_ALERT'
  | 'CONTACT_REQUEST';

export interface NotificationData {
  postId?: string;
  senderId?: string;
  senderName?: string;
  senderAvatar?: string;
  message?: string;
  title?: string;
  text?: string;
  [key: string]: any;
}

export interface AppNotification {
  id: string;
  userId: string;
  type: NotificationType;
  title: string;
  body: string;
  data: NotificationData;
  isRead: boolean;
  createdAt: string;
  updatedAt: string;
}
