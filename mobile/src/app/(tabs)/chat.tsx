import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MessageSquarePlus, MessagesSquare, User as UserIcon } from 'lucide-react-native';
import {
  ChatUser,
  Conversation,
  fetchConversations,
  getOrCreateConversation,
  searchChatUsers,
} from '../../api/chat';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppText,
  Avatar,
  BottomSheet,
  EmptyState,
  ErrorState,
  IconButton,
  LoadingState,
  SearchBar,
  SegmentedControl,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useChatWebSocket } from '../../hooks/useChatWebSocket';
import { useDebounce } from '../../hooks/useDebounce';
import { formatTime } from '../../utils/format';

export default function ChatInboxScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [onlineOverrides, setOnlineOverrides] = useState<Record<number, boolean>>({});
  const [newChatVisible, setNewChatVisible] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [startingUserId, setStartingUserId] = useState<number | null>(null);
  const debouncedUserSearch = useDebounce(userSearch, 300);

  const {
    data: conversations = [],
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['conversations'],
    queryFn: fetchConversations,
    enabled: Boolean(user),
  });

  const { data: searchedUsers = [], isFetching: searchingUsers } = useQuery({
    queryKey: ['chat-user-search', debouncedUserSearch],
    queryFn: () => searchChatUsers(debouncedUserSearch),
    enabled: Boolean(user && newChatVisible),
  });

  useFocusEffect(
    useCallback(() => {
      if (user) {
        queryClient.invalidateQueries({ queryKey: ['conversations'] });
      }
    }, [user, queryClient])
  );

  useChatWebSocket({
    enabled: Boolean(user),
    onEvent: useCallback(
      (evt) => {
        if (evt.type === 'user_status') {
          setOnlineOverrides((prev) => ({
            ...prev,
            [evt.user_id]: evt.status === 'online',
          }));
        } else if (
          evt.type === 'chat_message' ||
          evt.type === 'message_read' ||
          evt.type === 'message_deleted' ||
          evt.type === 'message_edited'
        ) {
          queryClient.invalidateQueries({ queryKey: ['conversations'] });
        }
      },
      [queryClient]
    ),
  });

  const getPeer = useCallback(
    (conv: Conversation): ChatUser | undefined =>
      conv.participants_details?.find((p) => p.id !== user?.id) ||
      conv.participants_details?.[0],
    [user?.id]
  );

  const unreadTotal = useMemo(
    () => conversations.filter((c) => (c.unread_count || 0) > 0).length,
    [conversations]
  );

  const filteredConversations = useMemo(() => {
    const q = search.trim().toLowerCase();
    return conversations.filter((conv) => {
      if (tab === 'unread' && (conv.unread_count || 0) <= 0) return false;
      if (!q) return true;
      const peer = getPeer(conv);
      const name = (
        conv.is_group
          ? conv.group_name
          : peer?.full_name || peer?.username || ''
      ).toLowerCase();
      const preview = (conv.last_message?.content || '').toLowerCase();
      return name.includes(q) || preview.includes(q);
    });
  }, [conversations, tab, search, getPeer]);

  const handleStartConversation = async (peer: ChatUser) => {
    setStartingUserId(peer.id);
    try {
      const conv = await getOrCreateConversation(peer.id);
      setNewChatVisible(false);
      setUserSearch('');
      await queryClient.invalidateQueries({ queryKey: ['conversations'] });
      router.push(`/chat/${conv.id}`);
    } finally {
      setStartingUserId(null);
    }
  };

  if (!user) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader
          title="Messages"
          includeSafeTop
          rightActions={<TopBarActions showCart={false} />}
        />
        <EmptyState
          icon={<MessagesSquare size={36} color={colors.brand.text} />}
          title="Sign in to message farmers"
          description="Ask about harvest dates, organic practices, bulk pre-bookings, and delivery windows."
          actionTitle="Sign In"
          onAction={() => router.push('/(auth)/login')}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title="Messages"
        subtitle={
          user.user_type === 'farmer'
            ? 'Direct buyer inquiries & harvest chats'
            : 'Direct chat with farm growers'
        }
        includeSafeTop
        rightActions={
          <View style={styles.headerActionsRow}>
            <IconButton
              icon={<MessageSquarePlus size={19} color={colors.brand.text} />}
              variant="tinted"
              accessibilityLabel="Start new conversation"
              onPress={() => setNewChatVisible(true)}
            />
            <TopBarActions showCart={false} showNotifications />
          </View>
        }
      />

      {isLoading && conversations.length === 0 ? (
        <LoadingState message="Loading your conversations..." />
      ) : (
        <FlatList<Conversation>
          data={filteredConversations}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 90 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.brand.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.headerControls}>
              <SearchBar
                value={search}
                onChangeText={setSearch}
                placeholder="Search farmers, buyers, or messages..."
              />
              <SegmentedControl
                tabs={[
                  { key: 'all', label: 'All Chats', count: conversations.length },
                  { key: 'unread', label: 'Unread', count: unreadTotal },
                ]}
                activeTab={tab}
                onTabChange={(k) => setTab(k as 'all' | 'unread')}
              />
            </View>
          }
          renderItem={({ item }) => {
            const peer = getPeer(item);
            const title = item.is_group
              ? item.group_name || 'Group Chat'
              : peer?.full_name || peer?.username || 'Farmket User';
            const avatarSrc = item.is_group
              ? item.group_icon_url
              : peer?.profile_picture;
            const isOnline =
              !item.is_group && peer
                ? onlineOverrides[peer.id] ?? Boolean(peer.is_online)
                : false;
            const hasUnread = (item.unread_count || 0) > 0;
            const lastMsg = item.last_message;
            const previewText = lastMsg
              ? lastMsg.is_deleted
                ? 'Message was deleted'
                : lastMsg.content || `[${lastMsg.message_type}]`
              : 'Tap to start chatting';
            const timeLabel = formatTime(lastMsg?.created_at || item.updated_at);

            return (
              <AppCard
                variant={hasUnread ? 'tinted' : 'elevated'}
                padding="md"
                onPress={() => router.push(`/chat/${item.id}`)}
              >
                <View style={styles.convRow}>
                  <Avatar
                    src={avatarSrc}
                    name={title}
                    size={52}
                    isOnline={isOnline}
                  />

                  <View style={styles.convBody}>
                    <View style={styles.convTopLine}>
                      <View style={styles.nameGroup}>
                        <AppText
                          variant="body"
                          weight={hasUnread ? 'bold' : 'semibold'}
                          numberOfLines={1}
                        >
                          {title}
                        </AppText>
                        {peer?.user_type ? (
                          <AppBadge
                            label={peer.user_type === 'farmer' ? 'Farmer' : 'Buyer'}
                            variant={peer.user_type === 'farmer' ? 'brand' : 'info'}
                            size="xs"
                          />
                        ) : null}
                      </View>
                      <AppText
                        variant="caption"
                        color={hasUnread ? colors.brand.text : colors.text.muted}
                        weight={hasUnread ? 'bold' : 'normal'}
                      >
                        {timeLabel}
                      </AppText>
                    </View>

                    <View style={styles.convBottomLine}>
                      <AppText
                        variant="bodySmall"
                        color={hasUnread ? colors.text.primary : colors.text.secondary}
                        weight={hasUnread ? 'semibold' : 'normal'}
                        numberOfLines={1}
                        style={styles.flexOne}
                      >
                        {previewText}
                      </AppText>

                      {hasUnread ? (
                        <View
                          style={[
                            styles.unreadPill,
                            {
                              backgroundColor: colors.brand.primary,
                              borderRadius: radius.full,
                            },
                          ]}
                        >
                          <AppText
                            variant="caption"
                            weight="bold"
                            color={colors.text.onPrimary}
                            tabularNums
                          >
                            {item.unread_count > 99 ? '99+' : item.unread_count}
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </View>
              </AppCard>
            );
          }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            isError ? (
              <ErrorState
                title="Unable to load messages"
                description="Please check your connection and try again."
                onRetry={() => refetch()}
                retrying={isRefetching}
              />
            ) : (
              <EmptyState
                icon={<MessagesSquare size={36} color={colors.brand.text} />}
                title={search || tab === 'unread' ? 'No matching chats' : 'No conversations yet'}
                description={
                  search || tab === 'unread'
                    ? 'Try clearing your filter or search query.'
                    : 'Tap New Chat above to reach out directly to a farmer or buyer.'
                }
                actionTitle={
                  search || tab === 'unread' ? 'Show All Chats' : 'Start New Chat'
                }
                onAction={() => {
                  if (search || tab === 'unread') {
                    setSearch('');
                    setTab('all');
                  } else {
                    setNewChatVisible(true);
                  }
                }}
              />
            )
          }
        />
      )}

      <BottomSheet
        visible={newChatVisible}
        onClose={() => {
          setNewChatVisible(false);
          setUserSearch('');
        }}
        title="Start New Conversation"
        subtitle={
          user.user_type === 'farmer'
            ? 'Find a buyer or grower on Farmket'
            : 'Search verified farmers to ask about crops'
        }
      >
        <View style={styles.sheetBody}>
          <SearchBar
            value={userSearch}
            onChangeText={setUserSearch}
            placeholder="Search by name or username..."
          />

          {searchingUsers ? (
            <LoadingState size="small" message="Searching Farmket directory..." />
          ) : searchedUsers.length === 0 ? (
            <EmptyState
              icon={<UserIcon size={28} color={colors.brand.text} />}
              title={
                debouncedUserSearch.trim()
                  ? 'No users found'
                  : 'Discover people to message'
              }
              description={
                debouncedUserSearch.trim()
                  ? 'Try searching a different name or username.'
                  : 'Recent suggested contacts or search results will appear here.'
              }
            />
          ) : (
            <View style={styles.userList}>
              {searchedUsers.map((candidate) => (
                <TouchableOpacity
                  key={candidate.id}
                  disabled={startingUserId === candidate.id}
                  onPress={() => handleStartConversation(candidate)}
                  style={[
                    styles.userRow,
                    {
                      backgroundColor: colors.background.container,
                      borderColor: colors.border.subtle,
                      borderRadius: radius.lg,
                    },
                  ]}
                >
                  <Avatar
                    src={candidate.profile_picture}
                    name={candidate.full_name || candidate.username}
                    size={42}
                    isOnline={Boolean(candidate.is_online)}
                  />
                  <View style={styles.flexOne}>
                    <AppText variant="body" weight="bold">
                      {candidate.full_name || candidate.username}
                    </AppText>
                    <AppText variant="caption" color={colors.text.secondary}>
                      @{candidate.username}
                      {candidate.user_type ? ` • ${candidate.user_type}` : ''}
                    </AppText>
                  </View>
                  <AppText variant="label" weight="bold" color={colors.brand.text}>
                    {startingUserId === candidate.id ? 'Opening...' : 'Chat →'}
                  </AppText>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  headerControls: {
    gap: 12,
    marginBottom: 14,
  },
  convRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  convBody: {
    flex: 1,
    gap: 4,
  },
  convTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  convBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  flexOne: {
    flex: 1,
  },
  unreadPill: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  separator: {
    height: 10,
  },
  sheetBody: {
    gap: 12,
    paddingBottom: 16,
  },
  userList: {
    gap: 8,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    minHeight: 62,
  },
});
