// Database Service for Photos, Journals, Messages, and Feed
import AsyncStorage from '@react-native-async-storage/async-storage';
import { VeritasPhoto, JournalEntry, Message, Conversation, Notification } from './types';
import { authService } from './auth';

const PHOTOS_KEY = '@veritas_photos';
const JOURNALS_KEY = '@veritas_journals';
const CONVERSATIONS_KEY = '@veritas_conversations';
const NOTIFICATIONS_KEY = '@veritas_notifications';
const FEED_KEY = '@veritas_feed';

class DatabaseService {
  // ========== PHOTOS ==========
  
  async savePhoto(photo: VeritasPhoto): Promise<boolean> {
    try {
      const photos = await this.getAllPhotos();
      photos.unshift(photo); // Add to beginning
      await AsyncStorage.setItem(PHOTOS_KEY, JSON.stringify(photos));
      return true;
    } catch (error) {
      console.error('Save photo error:', error);
      return false;
    }
  }

  async getAllPhotos(): Promise<VeritasPhoto[]> {
    const photosJson = await AsyncStorage.getItem(PHOTOS_KEY);
    return photosJson ? JSON.parse(photosJson) : [];
  }

  async getUserPhotos(userId: string): Promise<VeritasPhoto[]> {
    const photos = await this.getAllPhotos();
    return photos.filter(p => p.userId === userId);
  }

  async getFeedPhotos(): Promise<VeritasPhoto[]> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return [];

    const photos = await this.getAllPhotos();
    
    // Get photos from followed users + own photos
    const relevantUserIds = [...currentUser.following, currentUser.id];
    
    return photos
      .filter(p => relevantUserIds.includes(p.userId))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async likePhoto(photoId: string): Promise<boolean> {
    try {
      const currentUser = authService.getCurrentUser();
      if (!currentUser) return false;

      const photos = await this.getAllPhotos();
      const photoIndex = photos.findIndex(p => p.id === photoId);
      
      if (photoIndex === -1) return false;
      
      if (!photos[photoIndex].likes.includes(currentUser.id)) {
        photos[photoIndex].likes.push(currentUser.id);
        await AsyncStorage.setItem(PHOTOS_KEY, JSON.stringify(photos));
      }
      
      return true;
    } catch (error) {
      console.error('Like photo error:', error);
      return false;
    }
  }

  async unlikePhoto(photoId: string): Promise<boolean> {
    try {
      const currentUser = authService.getCurrentUser();
      if (!currentUser) return false;

      const photos = await this.getAllPhotos();
      const photoIndex = photos.findIndex(p => p.id === photoId);
      
      if (photoIndex === -1) return false;
      
      photos[photoIndex].likes = photos[photoIndex].likes.filter(
        id => id !== currentUser.id
      );
      
      await AsyncStorage.setItem(PHOTOS_KEY, JSON.stringify(photos));
      return true;
    } catch (error) {
      console.error('Unlike photo error:', error);
      return false;
    }
  }

  // ========== JOURNALS ==========
  
  async saveJournal(journal: JournalEntry, userId: string): Promise<boolean> {
    try {
      const journals = await this.getAllJournals();
      journals.push({ ...journal, userId });
      await AsyncStorage.setItem(JOURNALS_KEY, JSON.stringify(journals));
      return true;
    } catch (error) {
      console.error('Save journal error:', error);
      return false;
    }
  }

  async getAllJournals(): Promise<(JournalEntry & { userId: string })[]> {
    const journalsJson = await AsyncStorage.getItem(JOURNALS_KEY);
    return journalsJson ? JSON.parse(journalsJson) : [];
  }

  async getUserJournals(userId: string): Promise<JournalEntry[]> {
    const journals = await this.getAllJournals();
    return journals
      .filter(j => j.userId === userId)
      .map(({ userId: _, ...journal }) => journal);
  }

  async updateJournal(journal: JournalEntry, userId: string): Promise<boolean> {
    try {
      const journals = await this.getAllJournals();
      const index = journals.findIndex(j => j.id === journal.id && j.userId === userId);
      
      if (index === -1) return false;
      
      journals[index] = { ...journal, userId };
      await AsyncStorage.setItem(JOURNALS_KEY, JSON.stringify(journals));
      return true;
    } catch (error) {
      console.error('Update journal error:', error);
      return false;
    }
  }

  async deleteJournal(journalId: string, userId: string): Promise<boolean> {
    try {
      const journals = await this.getAllJournals();
      const filtered = journals.filter(
        j => !(j.id === journalId && j.userId === userId)
      );
      await AsyncStorage.setItem(JOURNALS_KEY, JSON.stringify(filtered));
      return true;
    } catch (error) {
      console.error('Delete journal error:', error);
      return false;
    }
  }

  // ========== MESSAGES ==========
  
  async getConversations(): Promise<Conversation[]> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return [];

    const conversationsJson = await AsyncStorage.getItem(CONVERSATIONS_KEY);
    const conversations: Conversation[] = conversationsJson ? JSON.parse(conversationsJson) : [];
    
    // Filter conversations where current user is a participant
    return conversations.filter(c => c.participants.includes(currentUser.id));
  }

  async getMessages(conversationId: string): Promise<Message[]> {
    const conversations = await this.getConversations();
    const conversation = conversations.find(c => c.id === conversationId);
    return conversation?.messages || [];
  }

  async sendMessage(conversationId: string, text: string): Promise<Message | null> {
    try {
      const currentUser = authService.getCurrentUser();
      if (!currentUser) return null;

      const conversationsJson = await AsyncStorage.getItem(CONVERSATIONS_KEY);
      const conversations: Conversation[] = conversationsJson ? JSON.parse(conversationsJson) : [];
      
      const conversationIndex = conversations.findIndex(c => c.id === conversationId);
      if (conversationIndex === -1) return null;

      const newMessage: Message = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        senderId: currentUser.id,
        text,
        timestamp: Date.now(),
        read: false,
      };

      conversations[conversationIndex].messages.push(newMessage);
      conversations[conversationIndex].lastMessage = newMessage;
      
      await AsyncStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
      return newMessage;
    } catch (error) {
      console.error('Send message error:', error);
      return null;
    }
  }

  async createConversation(userId: string): Promise<Conversation | null> {
    try {
      const currentUser = authService.getCurrentUser();
      if (!currentUser) return null;

      // Check if conversation already exists
      const conversations = await this.getConversations();
      const existing = conversations.find(
        c => c.participants.includes(userId) && c.participants.includes(currentUser.id)
      );
      
      if (existing) return existing;

      // Create new conversation
      const newConversation: Conversation = {
        id: `conv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        participants: [currentUser.id, userId],
        messages: [],
        unreadCount: 0,
      };

      const allConversationsJson = await AsyncStorage.getItem(CONVERSATIONS_KEY);
      const allConversations: Conversation[] = allConversationsJson ? JSON.parse(allConversationsJson) : [];
      allConversations.push(newConversation);
      
      await AsyncStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(allConversations));
      return newConversation;
    } catch (error) {
      console.error('Create conversation error:', error);
      return null;
    }
  }

  // ========== NOTIFICATIONS ==========
  
  async getNotifications(): Promise<Notification[]> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return [];

    const notificationsJson = await AsyncStorage.getItem(NOTIFICATIONS_KEY);
    const notifications: Notification[] = notificationsJson ? JSON.parse(notificationsJson) : [];
    
    return notifications
      .filter(n => n.targetId === currentUser.id)
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  async addNotification(notification: Omit<Notification, 'id'>): Promise<boolean> {
    try {
      const notificationsJson = await AsyncStorage.getItem(NOTIFICATIONS_KEY);
      const notifications: Notification[] = notificationsJson ? JSON.parse(notificationsJson) : [];
      
      const newNotification: Notification = {
        ...notification,
        id: `notif_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      };
      
      notifications.push(newNotification);
      await AsyncStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(notifications));
      return true;
    } catch (error) {
      console.error('Add notification error:', error);
      return false;
    }
  }

  async markNotificationRead(notificationId: string): Promise<boolean> {
    try {
      const notificationsJson = await AsyncStorage.getItem(NOTIFICATIONS_KEY);
      const notifications: Notification[] = notificationsJson ? JSON.parse(notificationsJson) : [];
      
      const index = notifications.findIndex(n => n.id === notificationId);
      if (index === -1) return false;
      
      notifications[index].read = true;
      await AsyncStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(notifications));
      return true;
    } catch (error) {
      console.error('Mark notification read error:', error);
      return false;
    }
  }

  // ========== CLEAR ALL (for testing) ==========
  
  async clearAll(): Promise<void> {
    await AsyncStorage.multiRemove([
      PHOTOS_KEY,
      JOURNALS_KEY,
      CONVERSATIONS_KEY,
      NOTIFICATIONS_KEY,
      FEED_KEY,
    ]);
  }
}

export const databaseService = new DatabaseService();
