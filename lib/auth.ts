// Real Authentication System with AsyncStorage (Ready for Backend Migration)
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from './types';

const AUTH_TOKEN_KEY = '@veritas_auth_token';
const CURRENT_USER_KEY = '@veritas_current_user';
const USERS_KEY = '@veritas_users';

// Demo accounts for testing
export const DEMO_ACCOUNTS = [
  { username: 'yuki_truths', email: 'yuki@veritas.app', password: 'demo123', bio: 'Capturing authentic moments in Tokyo 🗾', avatar: 'https://i.pravatar.cc/150?u=yuki' },
  { username: 'mountain_seeker', email: 'mountain@veritas.app', password: 'demo123', bio: 'Real adventures, no filters needed', avatar: 'https://i.pravatar.cc/150?u=mountain' },
  { username: 'island_wanderer', email: 'island@veritas.app', password: 'demo123', bio: 'Island life, authentic vibes 🏝️', avatar: 'https://i.pravatar.cc/150?u=island' },
  { username: 'urban_truth', email: 'urban@veritas.app', password: 'demo123', bio: 'Street photography, real moments', avatar: 'https://i.pravatar.cc/150?u=urban' },
];

export interface AuthResult {
  success: boolean;
  user?: User;
  token?: string;
  error?: string;
}

export interface RegisterData {
  username: string;
  email: string;
  password: string;
  bio?: string;
}

export interface LoginData {
  emailOrUsername: string;
  password: string;
}

// Simple hash function (replace with proper crypto in production)
const hashPassword = async (password: string): Promise<string> => {
  // In production, use expo-crypto or backend hashing
  // This is a simple implementation for demo purposes
  let hash = 0;
  const salted = password + 'veritas_salt_v1';
  for (let i = 0; i < salted.length; i++) {
    const char = salted.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return `hash_${Math.abs(hash).toString(16)}`;
};

// Generate auth token
const generateToken = (): string => {
  return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};

class AuthService {
  private currentUser: User | null = null;
  private token: string | null = null;

  // Initialize - check for existing session
  async init(): Promise<boolean> {
    try {
      const [token, userJson] = await Promise.all([
        AsyncStorage.getItem(AUTH_TOKEN_KEY),
        AsyncStorage.getItem(CURRENT_USER_KEY),
      ]);

      if (token && userJson) {
        this.token = token;
        this.currentUser = JSON.parse(userJson);
        return true;
      }

      // Initialize demo accounts if first run
      await this.initDemoAccounts();
      return false;
    } catch (error) {
      console.error('Auth init error:', error);
      return false;
    }
  }

  // Initialize demo accounts
  private async initDemoAccounts(): Promise<void> {
    const existingUsers = await AsyncStorage.getItem(USERS_KEY);
    if (!existingUsers) {
      const hashedDemoAccounts = await Promise.all(
        DEMO_ACCOUNTS.map(async (account) => ({
          id: `user_${account.username}`,
          username: account.username,
          email: account.email,
          passwordHash: await hashPassword(account.password),
          bio: account.bio,
          avatar: account.avatar,
          photos: [],
          journals: [],
          followers: [],
          following: [],
          joinedAt: Date.now() - Math.floor(Math.random() * 365 * 24 * 60 * 60 * 1000),
          isVerified: true,
        }))
      );
      await AsyncStorage.setItem(USERS_KEY, JSON.stringify(hashedDemoAccounts));
    }
  }

  // Register new user
  async register(data: RegisterData): Promise<AuthResult> {
    try {
      // Validation
      if (!data.username || data.username.length < 3) {
        return { success: false, error: 'Username must be at least 3 characters' };
      }
      if (!data.email || !data.email.includes('@')) {
        return { success: false, error: 'Please enter a valid email' };
      }
      if (!data.password || data.password.length < 6) {
        return { success: false, error: 'Password must be at least 6 characters' };
      }

      // Check if username exists
      const users = await this.getAllUsers();
      if (users.find(u => u.username.toLowerCase() === data.username.toLowerCase())) {
        return { success: false, error: 'Username already taken' };
      }
      if (users.find(u => u.email.toLowerCase() === data.email.toLowerCase())) {
        return { success: false, error: 'Email already registered' };
      }

      // Create new user
      const passwordHash = await hashPassword(data.password);
      const newUser: User = {
        id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        username: data.username,
        email: data.email,
        bio: data.bio || '',
        avatar: `https://i.pravatar.cc/150?u=${data.username}`,
        photos: [],
        journals: [],
        followers: [],
        following: [],
        joinedAt: Date.now(),
        isVerified: false,
      };

      // Save user
      const userWithPassword = { ...newUser, passwordHash };
      users.push(userWithPassword);
      await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users));

      // Create session
      const token = generateToken();
      this.token = token;
      this.currentUser = newUser;

      await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
      await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(newUser));

      return { success: true, user: newUser, token };
    } catch (error) {
      console.error('Register error:', error);
      return { success: false, error: 'Registration failed. Please try again.' };
    }
  }

  // Login user
  async login(data: LoginData): Promise<AuthResult> {
    try {
      const users = await this.getAllUsers();
      
      // Find user by email or username
      const user = users.find(
        u => u.email.toLowerCase() === data.emailOrUsername.toLowerCase() ||
             u.username.toLowerCase() === data.emailOrUsername.toLowerCase()
      );

      if (!user) {
        return { success: false, error: 'Invalid credentials' };
      }

      // Verify password
      const passwordHash = await hashPassword(data.password);
      if (user.passwordHash !== passwordHash) {
        return { success: false, error: 'Invalid credentials' };
      }

      // Create session
      const token = generateToken();
      this.token = token;
      
      // Remove passwordHash from user object
      const { passwordHash: _, ...userWithoutPassword } = user;
      this.currentUser = userWithoutPassword as User;

      await AsyncStorage.setItem(AUTH_TOKEN_KEY, token);
      await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(userWithoutPassword));

      return { success: true, user: this.currentUser, token };
    } catch (error) {
      console.error('Login error:', error);
      return { success: false, error: 'Login failed. Please try again.' };
    }
  }

  // Logout
  async logout(): Promise<void> {
    this.token = null;
    this.currentUser = null;
    await AsyncStorage.multiRemove([AUTH_TOKEN_KEY, CURRENT_USER_KEY]);
  }

  // Get current user
  getCurrentUser(): User | null {
    return this.currentUser;
  }

  // Get token
  getToken(): string | null {
    return this.token;
  }

  // Check if authenticated
  isAuthenticated(): boolean {
    return !!this.token && !!this.currentUser;
  }

  // Update current user data
  async updateUser(updates: Partial<User>): Promise<User | null> {
    if (!this.currentUser) return null;

    try {
      const users = await this.getAllUsers();
      const userIndex = users.findIndex(u => u.id === this.currentUser!.id);
      
      if (userIndex === -1) return null;

      // Update user
      const updatedUser = { ...users[userIndex], ...updates };
      users[userIndex] = updatedUser;
      
      await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users));
      
      // Update current session
      const { passwordHash: _, ...userWithoutPassword } = updatedUser;
      this.currentUser = userWithoutPassword as User;
      await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(userWithoutPassword));

      return this.currentUser;
    } catch (error) {
      console.error('Update user error:', error);
      return null;
    }
  }

  // Get all users (internal use)
  private async getAllUsers(): Promise<any[]> {
    const usersJson = await AsyncStorage.getItem(USERS_KEY);
    return usersJson ? JSON.parse(usersJson) : [];
  }

  // Get user by ID
  async getUserById(userId: string): Promise<User | null> {
    const users = await this.getAllUsers();
    const user = users.find(u => u.id === userId);
    if (!user) return null;
    
    const { passwordHash: _, ...userWithoutPassword } = user;
    return userWithoutPassword as User;
  }

  // Get user by username
  async getUserByUsername(username: string): Promise<User | null> {
    const users = await this.getAllUsers();
    const user = users.find(u => u.username.toLowerCase() === username.toLowerCase());
    if (!user) return null;
    
    const { passwordHash: _, ...userWithoutPassword } = user;
    return userWithoutPassword as User;
  }

  // Search users
  async searchUsers(query: string): Promise<User[]> {
    const users = await this.getAllUsers();
    const searchTerm = query.toLowerCase();
    
    return users
      .filter(u => 
        u.username.toLowerCase().includes(searchTerm) ||
        u.bio.toLowerCase().includes(searchTerm)
      )
      .map(u => {
        const { passwordHash: _, ...userWithoutPassword } = u;
        return userWithoutPassword as User;
      });
  }

  // Follow/Unfollow user
  async followUser(userId: string): Promise<boolean> {
    if (!this.currentUser) return false;
    
    try {
      const users = await this.getAllUsers();
      
      // Update current user (add to following)
      const currentUserIndex = users.findIndex(u => u.id === this.currentUser!.id);
      if (currentUserIndex === -1) return false;
      
      if (!users[currentUserIndex].following.includes(userId)) {
        users[currentUserIndex].following.push(userId);
      }
      
      // Update target user (add to followers)
      const targetUserIndex = users.findIndex(u => u.id === userId);
      if (targetUserIndex === -1) return false;
      
      if (!users[targetUserIndex].followers.includes(this.currentUser.id)) {
        users[targetUserIndex].followers.push(this.currentUser.id);
      }
      
      await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users));
      
      // Update current session
      const { passwordHash: _, ...userWithoutPassword } = users[currentUserIndex];
      this.currentUser = userWithoutPassword as User;
      await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(userWithoutPassword));
      
      return true;
    } catch (error) {
      console.error('Follow error:', error);
      return false;
    }
  }

  async unfollowUser(userId: string): Promise<boolean> {
    if (!this.currentUser) return false;
    
    try {
      const users = await this.getAllUsers();
      
      // Update current user (remove from following)
      const currentUserIndex = users.findIndex(u => u.id === this.currentUser!.id);
      if (currentUserIndex === -1) return false;
      
      users[currentUserIndex].following = users[currentUserIndex].following.filter(
        id => id !== userId
      );
      
      // Update target user (remove from followers)
      const targetUserIndex = users.findIndex(u => u.id === userId);
      if (targetUserIndex === -1) return false;
      
      users[targetUserIndex].followers = users[targetUserIndex].followers.filter(
        id => id !== this.currentUser!.id
      );
      
      await AsyncStorage.setItem(USERS_KEY, JSON.stringify(users));
      
      // Update current session
      const { passwordHash: _, ...userWithoutPassword } = users[currentUserIndex];
      this.currentUser = userWithoutPassword as User;
      await AsyncStorage.setItem(CURRENT_USER_KEY, JSON.stringify(userWithoutPassword));
      
      return true;
    } catch (error) {
      console.error('Unfollow error:', error);
      return false;
    }
  }
}

export const authService = new AuthService();
