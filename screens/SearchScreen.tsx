import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  FlatList,
  TouchableOpacity,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { RootStackParamList, User } from '../lib/types';
import { apiService } from '../lib/api';
import NeumorphicCard from '../components/NeumorphicCard';

const COLORS = {
  background: '#F9F7F2',
  ink: '#2F2F2F',
  pencil: '#8B8680',
  accent: '#8B7355',
  paper: '#FAFAFA',
};

type SearchScreenNavigationProp = NativeStackNavigationProp<RootStackParamList, 'MainTabs'>;

interface SearchScreenProps {
  navigation: SearchScreenNavigationProp;
}

const TRENDING_SEARCHES = ['#NoFilter', '#RealMoments', '#Tokyo', '#MountainLife', '#Sunset', '#StreetPhotography'];

export const SearchScreen: React.FC<SearchScreenProps> = ({ navigation }) => {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<User[]>([]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (query.trim()) {
        performSearch(query);
      } else {
        setResults([]);
      }
    }, 300);
    return () => clearTimeout(timeout);
  }, [query]);

  const performSearch = async (searchQuery: string) => {
    try {
      const users = await apiService.searchUsers(searchQuery);
      setResults(users);
    } catch (error) {
      console.error('Search error:', error);
    }
  };

  const renderUserItem = ({ item }: { item: User }) => (
    <TouchableOpacity
      style={styles.userItem}
      onPress={() => navigation.navigate('UserProfile', { userId: item.id })}
    >
      <Image source={{ uri: item.avatar }} style={styles.userAvatar} />
      <View style={styles.userInfo}>
        <Text style={styles.username}>{item.username}</Text>
        <Text style={styles.bio} numberOfLines={1}>
          {item.bio}
        </Text>
      </View>
      <TouchableOpacity style={styles.followButton}>
        <Text style={styles.followButtonText}>Follow</Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Discover</Text>
        <Text style={styles.headerSubtitle}>探索</Text>
      </View>

      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons name="search" size={20} color={COLORS.pencil} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search users, hashtags..."
            placeholderTextColor={COLORS.pencil}
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={20} color={COLORS.pencil} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {query.trim() ? (
        <FlatList
          data={results}
          keyExtractor={(item) => item.id}
          renderItem={renderUserItem}
          contentContainerStyle={styles.resultsList}
          ListEmptyComponent={
            <View style={styles.emptyResults}>
              <Text style={styles.emptyText}>No users found</Text>
            </View>
          }
        />
      ) : (
        <View style={styles.trendingSection}>
          <Text style={styles.sectionTitle}>Trending</Text>
          <View style={styles.hashtagsContainer}>
            {TRENDING_SEARCHES.map((tag) => (
              <TouchableOpacity key={tag} style={styles.hashtagButton} onPress={() => setQuery(tag)}>
                <Text style={styles.hashtagText}>{tag}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { paddingHorizontal: 20, paddingTop: 50, paddingBottom: 16 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: COLORS.ink, letterSpacing: -1 },
  headerSubtitle: { fontSize: 14, color: COLORS.pencil, letterSpacing: 4, marginTop: -4 },
  searchContainer: { paddingHorizontal: 20, marginBottom: 16 },
  searchInputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.paper,
    borderRadius: 12,
    paddingHorizontal: 16,
    height: 48,
    shadowColor: '#D1D1D1',
    shadowOffset: { width: 4, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 4,
  },
  searchInput: { flex: 1, fontSize: 16, color: COLORS.ink, marginLeft: 12 },
  resultsList: { paddingHorizontal: 20, paddingBottom: 100 },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.paper,
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  userAvatar: { width: 56, height: 56, borderRadius: 28 },
  userInfo: { flex: 1, marginLeft: 16 },
  username: { fontSize: 16, fontWeight: '700', color: COLORS.ink },
  bio: { fontSize: 14, color: COLORS.pencil },
  followButton: { backgroundColor: COLORS.ink, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 20 },
  followButtonText: { color: COLORS.paper, fontSize: 14, fontWeight: '600' },
  emptyResults: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 16, color: COLORS.pencil },
  trendingSection: { flex: 1 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: COLORS.ink, paddingHorizontal: 20, marginBottom: 12 },
  hashtagsContainer: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 20 },
  hashtagButton: { backgroundColor: 'rgba(139, 115, 85, 0.1)', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, marginRight: 8, marginBottom: 8 },
  hashtagText: { color: COLORS.accent, fontSize: 14, fontWeight: '600' },
});

export default SearchScreen;
