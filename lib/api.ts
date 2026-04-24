// Complete Mock Backend API
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User, VeritasPhoto, JournalEntry, Message, Conversation, Notification, Story, AuthResult } from './types';
import { authService } from './auth';

// Mock data generators
const generateId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

// Demo users
export const MOCK_USERS: User[] = [
  {
    id: 'user_yuki',
    username: 'yuki_truths',
    email: 'yuki@veritas.app',
    bio: 'Capturing authentic moments in Tokyo 📸',
    avatar: 'https://i.pravatar.cc/150?u=yuki',
    photos: [],
    journals: [],
    followers: ['user_mountain', 'user_island'],
    following: ['user_mountain', 'user_island', 'user_urban'],
    joinedAt: Date.now() - 86400000 * 365,
    isVerified: true,
  },
  {
    id: 'user_mountain',
    username: 'mountain_seeker',
    email: 'mountain@veritas.app',
    bio: 'Real adventures, no filters needed',
    avatar: 'https://i.pravatar.cc/150?u=mountain',
    photos: [],
    journals: [],
    followers: ['user_yuki', 'user_island'],
    following: ['user_yuki', 'user_island', 'user_urban'],
    joinedAt: Date.now() - 86400000 * 200,
    isVerified: true,
  },
  {
    id: 'user_island',
    username: 'island_wanderer',
    email: 'island@veritas.app',
    bio: 'Island life, authentic vibes 🏝️',
    avatar: 'https://i.pravatar.cc/150?u=island',
    photos: [],
    journals: [],
    followers: ['user_mountain'],
    following: ['user_yuki', 'user_mountain'],
    joinedAt: Date.now() - 86400000 * 100,
    isVerified: false,
  },
  {
    id: 'user_urban',
    username: 'urban_truth',
    email: 'urban@veritas.app',
    bio: 'Street photography, real moments',
    avatar: 'https://i.pravatar.cc/150?u=urban',
    photos: [],
    journals: [],
    followers: [],
    following: ['user_yuki'],
    joinedAt: Date.now() - 86400000 * 50,
    isVerified: false,
  },
];

// Storage keys
const STORAGE_KEYS = {
  USERS: '@veritas_users',
  PHOTOS: '@veritas_photos',
  CONVERSATIONS: '@veritas_conversations',
  NOTIFICATIONS: '@veritas_notifications',
};

class APIService {
  // Initialize mock data
  async init(): Promise<void> {
    const users = await AsyncStorage.getItem(STORAGE_KEYS.USERS);
    if (!users) {
      await AsyncStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(MOCK_USERS));
    }
  }

  // ========== USER API ==========
  async getUserById(userId: string): Promise<User | null> {
    const users = await this.getAllUsers();
    return users.find(u => u.id === userId) || null;
  }

  async getUserByUsername(username: string): Promise<User | null> {
    const users = await this.getAllUsers();
    return users.find(u => u.username.toLowerCase() === username.toLowerCase()) || null;
  }

  async searchUsers(query: string): Promise<User[]> {
    const users = await this.getAllUsers();
    const searchTerm = query.toLowerCase();
    return users.filter(
      u => u.username.toLowerCase().includes(searchTerm) ||
           u.bio.toLowerCase().includes(searchTerm)
    );
  }

  async followUser(userId: string): Promise<boolean> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return false;

    await authService.followUser(userId);
    return true;
  }

  async unfollowUser(userId: string): Promise<boolean> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return false;

    await authService.unfollowUser(userId);
    return true;
  }

  // ========== FEED API ==========
  async getFeed(): Promise<VeritasPhoto[]> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return [];

    const photos = await this.getAllPhotos();
    const relevantUserIds = [...currentUser.following, currentUser.id];
    
    // Generate mock feed if empty
    if (photos.length === 0) {
      return this.generateMockFeed();
    }

    return photos
      .filter(p => relevantUserIds.includes(p.userId))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async likePhoto(photoId: string): Promise<void> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return;

    const photos = await this.getAllPhotos();
    const photo = photos.find(p => p.id === photoId);
    if (photo && !photo.likes.includes(currentUser.id)) {
      photo.likes.push(currentUser.id);
      await AsyncStorage.setItem(STORAGE_KEYS.PHOTOS, JSON.stringify(photos));
    }
  }

  async unlikePhoto(photoId: string): Promise<void> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return;

    const photos = await this.getAllPhotos();
    const photo = photos.find(p => p.id === photoId);
    if (photo) {
      photo.likes = photo.likes.filter(id => id !== currentUser.id);
      await AsyncStorage.setItem(STORAGE_KEYS.PHOTOS, JSON.stringify(photos));
    }
  }

  // ========== MESSAGES API ==========
  async getConversations(): Promise<Conversation[]> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return [];

    const conversationsJson = await AsyncStorage.getItem(STORAGE_KEYS.CONVERSATIONS);
    const conversations: Conversation[] = conversationsJson ? JSON.parse(conversationsJson) : [];

    // Return mock conversations if empty
    if (conversations.length === 0) {
      return this.generateMockConversations(currentUser.id);
    }

    return conversations.filter(c => c.participants.includes(currentUser.id));
  }

  async getMessages(conversationId: string): Promise<Message[]> {
    const conversations = await this.getConversations();
    const conversation = conversations.find(c => c.id === conversationId);
    return conversation?.messages || [];
  }

  async sendMessage(conversationId: string, text: string): Promise<Message | null> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return null;

    const newMessage: Message = {
      id: generateId('msg'),
      senderId: currentUser.id,
      text,
      timestamp: Date.now(),
      read: false,
    };

    return newMessage;
  }

  async createConversation(userId: string): Promise<Conversation | null> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return null;

    const newConversation: Conversation = {
      id: generateId('conv'),
      participants: [currentUser.id, userId],
      messages: [],
      unreadCount: 0,
    };

    return newConversation;
  }

  // ========== STORIES API ==========
  async getStories(): Promise<Story[]> {
    return [
      {
        id: 'story_1',
        userId: 'user_yuki',
        username: 'yuki_truths',
        avatar: 'https://i.pravatar.cc/150?u=yuki',
        uri: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=400',
        timestamp: Date.now() - 1800000,
        viewed: false,
      },
      {
        id: 'story_2',
        userId: 'user_mountain',
        username: 'mountain_seeker',
        avatar: 'https://i.pravatar.cc/150?u=mountain',
        uri: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=400',
        timestamp: Date.now() - 3600000,
        viewed: true,
      },
    ];
  }

  // ========== NOTIFICATIONS API ==========
  async getNotifications(): Promise<Notification[]> {
    const currentUser = authService.getCurrentUser();
    if (!currentUser) return [];

    return [
      {
        id: 'notif_1',
        type: 'follow',
        actorId: 'user_yuki',
        targetId: currentUser.id,
        text: 'yuki_truths started following you',
        timestamp: Date.now() - 3600000,
        read: false,
      },
      {
        id: 'notif_2',
        type: 'like',
        actorId: 'user_mountain',
        targetId: currentUser.id,
        photoId: 'photo_1',
        text: 'mountain_seeker liked your photo',
        timestamp: Date.now() - 7200000,
        read: true,
      },
    ];
  }

  // ========== PRIVATE HELPERS ==========
  private async getAllUsers(): Promise<User[]> {
    const usersJson = await AsyncStorage.getItem(STORAGE_KEYS.USERS);
    return usersJson ? JSON.parse(usersJson) : MOCK_USERS;
  }

  private async getAllPhotos(): Promise<VeritasPhoto[]> {
    const photosJson = await AsyncStorage.getItem(STORAGE_KEYS.PHOTOS);
    return photosJson ? JSON.parse(photosJson) : [];
  }

  private generateMockFeed(): VeritasPhoto[] {
    return [
      {
        id: 'feed_1',
        uri: 'https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?w=600',
        metadata: {
          id: 'meta_1',
          timestamp: Date.now() - 3600000,
          ntpTime: new Date(Date.now() - 3600000).toISOString(),
          latitude: 35.6762,
          longitude: 139.6503,
          altitude: 40,
          gyroscopeX: 0.02,
          gyroscopeY: -0.01,
          gyroscopeZ: 0.15,
          isStationary: false,
          cityName: 'Tokyo',
          veritasHash: 'VERA7B3C9D2',
        },
        caption: 'Morning commute, unfiltered reality',
        userId: 'user_yuki',
        username: 'yuki_truths',
        userAvatar: 'https://i.pravatar.cc/150?u=yuki',
        likes: ['user_mountain', 'user_island'],
        comments: [],
        createdAt: Date.now() - 3600000,
      },
      {
        id: 'feed_2',
        uri: 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600',
        metadata: {
          id: 'meta_2',
          timestamp: Date.now() - 7200000,
          ntpTime: new Date(Date.now() - 7200000).toISOString(),
          latitude: 46.8182,
          longitude: 8.2275,
          altitude: 1500,
          gyroscopeX: 0.05,
          gyroscopeY: 0.03,
          gyroscopeZ: -0.08,
          isStationary: false,
          cityName: 'Swiss Alps',
          veritasHash: 'VERF8E2A1B5',
        },
        caption: 'No AI can capture this cold air 🏔️',
        userId: 'user_mountain',
        username: 'mountain_seeker',
        userAvatar: 'https://i.pravatar.cc/150?u=mountain',
        likes: ['user_yuki', 'user_island'],
        comments: [],
        createdAt: Date.now() - 7200000,
      },
    ];
  }

  private generateMockConversations(userId: string): Conversation[] {
    return [
      {
        id: 'conv_1',
        participants: [userId, 'user_yuki'],
        messages: [
          {
            id: 'msg_1',
            senderId: 'user_yuki',
            text: 'Hey! Love your latest polaroid 📸',
            timestamp: Date.now() - 3600000,
            read: true,
          },
          {
            id: 'msg_2',
            senderId: userId,
            text: 'Thanks! Your Tokyo shots are amazing too',
            timestamp: Date.now() - 3500000,
            read: true,
          },
        ],
        lastMessage: {
          id: 'msg_2',
          senderId: userId,
          text: 'Thanks! Your Tokyo shots are amazing too',
          timestamp: Date.now() - 3500000,
          read: true,
        },
        unreadCount: 0,
      },
      {
        id: 'conv_2',
        participants: [userId, 'user_mountain'],
        messages: [
          {
            id: 'msg_3',
            senderId: 'user_mountain',
            text: 'Did you see that sunset yesterday?',
            timestamp: Date.now() - 7200000,
            read: false,
          },
        ],
        lastMessage: {
          id: 'msg_3',
          senderId: 'user_mountain',
          text: 'Did you see that sunset yesterday?',
          timestamp: Date.now() - 7200000,
          read: false,
        },
        unreadCount: 1,
      },
    ];
  }
}

export const apiService = new APIService();
