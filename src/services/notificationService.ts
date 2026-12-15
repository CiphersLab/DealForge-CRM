import type { CRMNotification, NotificationType } from '../types/crm';

export const notificationService = {
  createNotification(
    userId: string,
    type: NotificationType,
    title: string,
    message: string,
    relatedLeadId?: string
  ): CRMNotification {
    return {
      id: `notif-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      userId,
      type,
      title,
      message,
      relatedLeadId,
      status: 'UNREAD',
      createdAt: new Date().toISOString(),
    };
  },

  sendBrowserNotification(title: string, options?: NotificationOptions) {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      if (window.Notification.permission === 'granted') {
        try {
          new window.Notification(title, options);
        } catch {
          // ignore in restricted iframe
        }
      }
    }
  },
};
