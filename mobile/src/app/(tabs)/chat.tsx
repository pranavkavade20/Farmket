import React, { useCallback, useMemo, useState } from 'react';
import {
  FlatList,
  RefreshControl,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Check,
  CheckCheck,
  MessageSquarePlus,
  MessagesSquare,
  Search,
  User as UserIcon,
  X,
} from 'lucide-react-native';
import {
  ChatUser,
  Conversation,
  fetchConversations,
  getOrCreateConversation,
  searchChatUsers,
} from '../../api/chat';
import { TopBarActions } from '../../components/navigation/TopBarActions';
import {
  AppHeader,
  AppText,
  Avatar,
  BottomSheet,
  EmptyState,
  ErrorState,
  LoadingState,
  SearchBar,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useChatWebSocket } from '../../hooks/useChatWebSocket';
import { useDebounce } from '../../hooks/useDebounce';
import { useSafeTopInset } from '../../hooks/useSafeTopInset';
import { formatDate, formatTime } from '../../utils/format';

type InboxFilter = 'all' | 'unread' | 'farmers' | 'buyers';

function formatInboxTimestamp(iso?: string): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const msgDayStart = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  ).getTime();
  const diffDays = Math.round((todayStart - msgDayStart) / 86400000);
  if (diffDays === 0) return formatTime(iso);
  if (diffDays === 1) return 'Yesterday';
  return formatDate(iso);
}

export default function ChatInboxScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const safeTopInset = useSafeTopInset();
  const queryClient = useQueryClient();
  const { colors, isDark, radius, shadows } = useTheme();
  const { user } = useAuth();

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<InboxFilter>('all');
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
      const peer = getPeer(conv);
      const peerType = (peer?.user_type || '').toLowerCase();
      if (filter === 'unread' && (conv.unread_count || 0) <= 0) return false;
      if (filter === 'farmers' && peerType !== 'farmer') return false;
      if (filter === 'buyers' && peerType !== 'buyer') return false;
      if (!q) return true;
      const name = (
        conv.is_group
          ? conv.group_name
          : peer?.full_name || peer?.username || ''
      ).toLowerCase();
      const preview = (conv.last_message?.content || '').toLowerCase();
      return name.includes(q) || preview.includes(q);
    });
  }, [conversations, filter, search, getPeer]);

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
          title="Chats"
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

  const filterChips: { key: InboxFilter; label: string }[] = [
    { key: 'all', label: 'All' },
    {
      key: 'unread',
      label: unreadTotal > 0 ? `Unread ${unreadTotal}` : 'Unread',
    },
    ...(user.user_type === 'farmer'
      ? ([{ key: 'buyers', label: 'Buyers' }] as const)
      : ([{ key: 'farmers', label: 'Farmers' }] as const)),
  ];

  const headerBg = isDark ? colors.background.main : colors.background.surface;

  return (
    <View style={[styles.screen, { backgroundColor: headerBg }]}>
      {/* Latest WhatsApp-Style Top Header */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: safeTopInset + 8,
            backgroundColor: headerBg,
          },
        ]}
      >
        <AppText
          variant="h1"
          weight="bold"
          color={isDark ? colors.text.primary : colors.brand.text}
          style={styles.brandHeaderTitle}
        >
          Chats
        </AppText>

        <View style={styles.topActions}>
          <TopBarActions showCart={false} showNotifications />
        </View>
      </View>

      {isLoading && conversations.length === 0 ? (
        <LoadingState message="Loading conversations..." />
      ) : (
        <FlatList<Conversation>
          data={filteredConversations}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 148 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.brand.primary}
            />
          }
          ListHeaderComponent={
            <View style={[styles.controlsBlock, { backgroundColor: headerBg }]}>
              {/* Rounded Pill Search Input */}
              <View
                style={[
                  styles.searchPill,
                  {
                    backgroundColor: colors.background.container,
                    borderRadius: radius.full,
                  },
                ]}
              >
                <Search size={18} color={colors.text.muted} strokeWidth={2} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search chats..."
                  placeholderTextColor={colors.text.muted}
                  returnKeyType="search"
                  style={[styles.searchInput, { color: colors.text.primary }]}
                />
                {search.length > 0 ? (
                  <TouchableOpacity
                    onPress={() => setSearch('')}
                    accessibilityLabel="Clear chat search"
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <X size={16} color={colors.text.muted} />
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* Pill Filter Chips (All / Unread / Role) */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chipsScroll}
              >
                {filterChips.map((chip) => {
                  const active = filter === chip.key;
                  return (
                    <TouchableOpacity
                      key={chip.key}
                      onPress={() => setFilter(chip.key)}
                      activeOpacity={0.8}
                      style={[
                        styles.filterChip,
                        {
                          borderRadius: radius.full,
                          backgroundColor: active
                            ? colors.semantic.primaryContainer
                            : colors.background.container,
                        },
                      ]}
                    >
                      <AppText
                        variant="label"
                        weight="semibold"
                        color={
                          active
                            ? colors.semantic.onPrimaryContainer
                            : colors.text.secondary
                        }
                      >
                        {chip.label}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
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
            const sentByMe = Boolean(lastMsg && lastMsg.sender === user.id);
            const previewText = lastMsg
              ? lastMsg.is_deleted
                ? 'This message was deleted'
                : lastMsg.content || `[${lastMsg.message_type}]`
              : 'Tap to start chatting';
            const timeLabel = formatInboxTimestamp(
              lastMsg?.created_at || item.updated_at
            );

            return (
              <TouchableOpacity
                activeOpacity={0.75}
                onPress={() => router.push(`/chat/${item.id}`)}
                style={[styles.chatRow, { backgroundColor: headerBg }]}
              >
                <Avatar
                  src={avatarSrc}
                  name={title}
                  size={54}
                  isOnline={isOnline}
                />

                <View style={styles.rowCenter}>
                  <View style={styles.rowTopLine}>
                    <View style={styles.nameCluster}>
                      <AppText
                        variant="bodyLarge"
                        weight="bold"
                        numberOfLines={1}
                        style={styles.peerName}
                      >
                        {title}
                      </AppText>
                      {peer?.user_type ? (
                        <View
                          style={[
                            styles.rolePill,
                            {
                              backgroundColor:
                                peer.user_type === 'farmer'
                                  ? colors.brand.soft
                                  : colors.status.infoMuted,
                              borderRadius: radius.sm,
                            },
                          ]}
                        >
                          <AppText
                            variant="label"
                            weight="semibold"
                            color={
                              peer.user_type === 'farmer'
                                ? colors.brand.text
                                : colors.status.infoText
                            }
                            style={styles.roleText}
                          >
                            {peer.user_type === 'farmer' ? 'Farmer' : 'Buyer'}
                          </AppText>
                        </View>
                      ) : null}
                    </View>

                    <AppText
                      variant="caption"
                      color={hasUnread ? colors.brand.primary : colors.text.muted}
                      weight={hasUnread ? 'bold' : 'normal'}
                      tabularNums
                    >
                      {timeLabel}
                    </AppText>
                  </View>

                  <View style={styles.rowBottomLine}>
                    <View style={styles.previewCluster}>
                      {sentByMe && lastMsg && !lastMsg.is_deleted ? (
                        lastMsg.is_read ? (
                          <CheckCheck
                            size={15}
                            color={colors.brand.sky}
                            strokeWidth={2.3}
                          />
                        ) : (
                          <Check
                            size={15}
                            color={colors.text.muted}
                            strokeWidth={2.2}
                          />
                        )
                      ) : null}
                      <AppText
                        variant="bodySmall"
                        color={hasUnread ? colors.text.primary : colors.text.secondary}
                        weight={hasUnread ? 'semibold' : 'normal'}
                        numberOfLines={1}
                        style={styles.flexOne}
                      >
                        {previewText}
                      </AppText>
                    </View>

                    {hasUnread ? (
                      <View
                        style={[
                          styles.unreadBadge,
                          { backgroundColor: colors.brand.primary },
                        ]}
                      >
                        <AppText
                          variant="label"
                          weight="bold"
                          color={colors.text.onPrimary}
                          style={styles.unreadCountText}
                          tabularNums
                        >
                          {item.unread_count > 99 ? '99+' : item.unread_count}
                        </AppText>
                      </View>
                    ) : null}
                  </View>
                </View>
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            isError ? (
              <ErrorState
                title="Unable to load chats"
                description="Please check your connection and try again."
                onRetry={() => refetch()}
                retrying={isRefetching}
              />
            ) : (
              <EmptyState
                icon={<MessagesSquare size={36} color={colors.brand.text} />}
                title={
                  search || filter !== 'all'
                    ? 'No matching chats'
                    : 'No conversations yet'
                }
                description={
                  search || filter !== 'all'
                    ? 'Try clearing your filter or search query.'
                    : 'Tap the new chat button at bottom-right to message a farmer or buyer directly.'
                }
                actionTitle={
                  search || filter !== 'all' ? 'Show All Chats' : 'Start New Chat'
                }
                onAction={() => {
                  if (search || filter !== 'all') {
                    setSearch('');
                    setFilter('all');
                  } else {
                    setNewChatVisible(true);
                  }
                }}
              />
            )
          }
        />
      )}

      {/* WhatsApp-Style Floating New Chat Button (Rounded Square) */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => setNewChatVisible(true)}
        accessibilityRole="button"
        accessibilityLabel="Start new chat"
        style={[
          styles.fab,
          shadows.floating,
          {
            backgroundColor: colors.brand.primary,
            borderRadius: radius.lg,
            bottom: Math.max(insets.bottom, 16) + 76,
          },
        ]}
      >
        <MessageSquarePlus size={24} color={colors.text.onPrimary} strokeWidth={2.2} />
      </TouchableOpacity>

      <BottomSheet
        visible={newChatVisible}
        onClose={() => {
          setNewChatVisible(false);
          setUserSearch('');
        }}
        title="New Chat"
        subtitle={
          user.user_type === 'farmer'
            ? 'Find a buyer or grower on Farmket'
            : 'Search verified farmers on Farmket'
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
                  ? 'No contacts found'
                  : 'Find people to chat with'
              }
              description={
                debouncedUserSearch.trim()
                  ? 'Try searching a different name or username.'
                  : 'Contacts from Farmket appear here as you type.'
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
                    size={44}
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
                    {startingUserId === candidate.id ? 'Opening...' : 'Message'}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 8,
  },
  brandHeaderTitle: {
    fontSize: 25,
    lineHeight: 30,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  listContent: {
    flexGrow: 1,
  },
  controlsBlock: {
    paddingHorizontal: 16,
    paddingBottom: 10,
    gap: 10,
  },
  searchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 44,
    paddingHorizontal: 16,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  chipsScroll: {
    gap: 8,
    paddingTop: 2,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    minHeight: 32,
    justifyContent: 'center',
  },
  chatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 11,
    gap: 13,
    minHeight: 76,
  },
  rowCenter: {
    flex: 1,
    gap: 4,
  },
  rowTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  nameCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  peerName: {
    flexShrink: 1,
  },
  rolePill: {
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  roleText: {
    fontSize: 10,
    letterSpacing: 0,
  },
  rowBottomLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewCluster: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  flexOne: {
    flex: 1,
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unreadCountText: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0,
  },
  fab: {
    position: 'absolute',
    right: 18,
    width: 56,
    height: 56,
    alignItems: 'center',
    justifyContent: 'center',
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
