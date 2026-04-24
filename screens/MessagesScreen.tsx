import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList, Conversation, User } from '../lib/types';
import { apiService } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { formatDistanceToNow } from '../lib/utils';

const COLORS = {
  background: '#F9F7F2',
  ink: '#2F2F2F',
  pencil: '#8B8680',
  accent: '#8B7355',
  paper: '#FAFAFA',
};

type MessagesScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'MainTabs'>;

interface MessagesScreenProps {
  navigation: MessagesScreenNavigationProp;
}

export const MessagesScreen: React.FC<MessagesScreenProps> = ({ navigation }) => {
  const { user } = useAuth();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadConversations();
  }, []);

  const loadConversations = async () => {
    try {
      const convs = await apiService.getConversations();
      setConversations(convs);
    } catch (error) {
      console.error('Error loading conversations:', error);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadConversations();
    setRefreshing(false);
  }, []);

  const getOtherUser = (conv: Conversation): string => {
    return conv.participants.find((id) => id !== user?.id) || '';
  };

  const renderConversation = ({ item }: { item: Conversation }) => {
    const otherUserId = getOtherUser(item);
    // In real app, fetch user details

    return (
      <TouchableOpacity
        style={styles.conversationItem}
        onPress={() =>
          navigation.navigate('Chat', {
            conversationId: item.id,
            user: { id: otherUserId, username: 'user', email: '', bio: '', photos: [], journals: [], followers: [], following: [], joinedAt: 0, isVerified: false },
          })
        }
      >
        <View style={styles.avatarContainer}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{otherUserId.charAt(0).toUpperCase()}</Text>
          </View>
          {item.unreadCount > 0 && (
            <View style={styles.unreadBadge}>
              <Text style={styles.unreadText}>{item.unreadCount}</Text>
            </View>
          )}
        </View>

        <View style={styles.conversationInfo}>
          <Text style={styles.username}>User</Text>
          <Text style={[styles.lastMessage, item.unreadCount > 0 && styles.unreadMessage]} numberOfLines={1}>
            {item.lastMessage?.text || 'No messages yet'}
          </Text>
        </View>

        <View style={styles.rightSection}>
          {item.lastMessage && <Text style={styles.timestamp}>{formatDistanceToNow(item.lastMessage.timestamp)}</Text>}
          <Ionicons name="chevron-forward" size={20} color={COLORS.pencil} />
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.headerTitle}>Messages</Text>
          <Text style={styles.headerSubtitle}>訊息</Text>
        </View>
        <TouchableOpacity style={styles.newMessageButton}>
          <Ionicons name="create-outline" size={24} color={COLORS.ink} />
        </TouchableOpacity>
      </View>

      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        renderItem={renderConversation}
        contentContainerStyle={styles.listContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.ink} />}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="chatbubbles-outline" size={64} color={COLORS.pencil} />
            <Text style={styles.emptyTitle}>No Messages Yet</Text>
            <Text style={styles.emptyText}>Start a conversation with someone</Text>
          </View>
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 16,
  },
  headerTitle: { fontSize: 28, fontWeight: '800', color: COLORS.ink, letterSpacing: -1 },
  headerSubtitle: { fontSize: 14, color: COLORS.pencil, letterSpacing: 4, marginTop: -4 },
  newMessageButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: COLORS.paper,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#D1D1D1',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  listContent: { paddingHorizontal: 20, paddingBottom: 100 },
  conversationItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.paper,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    shadowColor: '#D1D1D1',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  avatarContainer: { position: 'relative' },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.ink,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: { color: COLORS.paper, fontSize: 20, fontWeight: '700' },
  unreadBadge: {
    position: 'absolute',
    top: -2,
    right: -2,
    backgroundColor: '#FF6B6B',
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  unreadText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  conversationInfo: { flex: 1, marginLeft: 16 },
  username: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  lastMessage: { fontSize: 14, color: COLORS.pencil },
  unreadMessage: { color: COLORS.ink, fontWeight: '600' },
  rightSection: { alignItems: 'flex-end' },
  timestamp: { fontSize: 12, color: COLORS.pencil, marginBottom: 4 },
  emptyContainer: { alignItems: 'center', paddingVertical: 80 },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: COLORS.ink, marginTop: 16 },
  emptyText: { fontSize: 14, color: COLORS.pencil, textAlign: 'center', marginTop: 8 },
});

export default MessagesScreen;
