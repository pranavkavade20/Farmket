import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  Share,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  Heart,
  MapPin,
  MessageCircle,
  Newspaper,
  Pin,
  Plus,
  Share2,
  ShoppingBag,
} from 'lucide-react-native';
import {
  fetchFeed,
  fetchSavedPosts,
  likePost,
  Post,
  savePost,
  sharePost,
  unlikePost,
  unsavePost,
} from '../../api/social';
import { AuthGateModal } from '../auth/AuthGateModal';
import { TopBarActions } from '../navigation/TopBarActions';
import { CommentsModal } from './CommentsModal';
import { PostComposerModal } from './PostComposerModal';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppText,
  Avatar,
  EmptyState,
  ErrorState,
  FeedPostSkeleton,
  IconButton,
  SearchBar,
  SegmentedControl,
} from '../ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { useDebounce } from '../../hooks/useDebounce';
import { formatCurrency, formatDate } from '../../utils/format';

export interface FarmFeedViewProps {
  showBack?: boolean;
}

export function FarmFeedView({ showBack = false }: FarmFeedViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const [tab, setTab] = useState<'all' | 'saved'>('all');
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 350);

  const [commentsPostId, setCommentsPostId] = useState<number | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authMsg, setAuthMsg] = useState<string | undefined>(undefined);

  const isFarmer = user?.user_type === 'farmer';

  const {
    data: feedData,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['social-feed', tab, debouncedSearch, user?.id],
    queryFn: () =>
      tab === 'saved'
        ? fetchSavedPosts()
        : fetchFeed('posts/feed/', debouncedSearch.trim() || undefined),
    enabled: tab === 'all' || Boolean(user),
  });

  const posts = useMemo(() => {
    const raw = feedData?.results ?? [];
    if (tab === 'saved' && debouncedSearch.trim()) {
      const q = debouncedSearch.trim().toLowerCase();
      return raw.filter(
        (p) =>
          p.description.toLowerCase().includes(q) ||
          (p.title || '').toLowerCase().includes(q) ||
          (p.farmer?.farm_name || p.farmer?.first_name || '').toLowerCase().includes(q)
      );
    }
    return raw;
  }, [feedData, tab, debouncedSearch]);

  const requireAuth = (msg: string, action: () => void) => {
    if (!user) {
      setAuthMsg(msg);
      setAuthModalOpen(true);
      return;
    }
    action();
  };

  const handleToggleLike = (post: Post) => {
    requireAuth('Sign in to appreciate harvest stories from farmers.', async () => {
      try {
        if (post.is_liked) {
          await unlikePost(post.id);
        } else {
          await likePost(post.id);
        }
        await queryClient.invalidateQueries({ queryKey: ['social-feed'] });
      } catch {
        // Ignore transient network errors
      }
    });
  };

  const handleToggleSave = (post: Post) => {
    requireAuth('Sign in to bookmark farm updates for later.', async () => {
      try {
        if (post.is_saved) {
          await unsavePost(post.id);
        } else {
          await savePost(post.id);
        }
        await queryClient.invalidateQueries({ queryKey: ['social-feed'] });
      } catch {
        // Ignore transient network errors
      }
    });
  };

  const handleShare = async (post: Post) => {
    try {
      const author = post.farmer?.farm_name || post.farmer?.first_name || 'Farmket Grower';
      await Share.share({
        message: `${post.title ? `${post.title} — ` : ''}${post.description} (via ${author} on Farmket)`,
      });
      await sharePost(post.id, 'mobile').catch(() => {});
      await queryClient.invalidateQueries({ queryKey: ['social-feed'] });
    } catch {
      // User cancelled share
    }
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title="Farm Community"
        subtitle="Field stories & harvest drops"
        showBack={showBack}
        includeSafeTop
        rightActions={
          <View style={styles.headerRight}>
            {isFarmer ? (
              <IconButton
                icon={<Plus size={20} color={colors.text.onPrimary} />}
                variant="primary"
                accessibilityLabel="Create new farm post"
                onPress={() => setComposerOpen(true)}
              />
            ) : null}
            <TopBarActions showCart={!isFarmer} showNotifications />
          </View>
        }
      />

      <FlatList<Post>
        data={isLoading ? [] : posts}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 92 },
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
              placeholder="Search farm stories, #organic, locations..."
            />

            <View style={styles.tabRow}>
              <SegmentedControl
                tabs={[
                  { key: 'all', label: 'All Updates' },
                  { key: 'saved', label: 'Saved' },
                ]}
                activeTab={tab}
                onTabChange={(k) => {
                  if (k === 'saved' && !user) {
                    requireAuth('Sign in to access saved farm posts.', () => {});
                    return;
                  }
                  setTab(k as 'all' | 'saved');
                }}
                style={styles.flexOne}
              />

              {isFarmer ? (
                <TouchableOpacity
                  onPress={() => router.push('/farmer/posts')}
                  style={[
                    styles.myPostsBtn,
                    {
                      backgroundColor: colors.brand.soft,
                      borderColor: colors.brand.primary,
                      borderRadius: radius.lg,
                    },
                  ]}
                >
                  <AppText variant="label" weight="bold" color={colors.brand.text}>
                    My Posts
                  </AppText>
                </TouchableOpacity>
              ) : null}
            </View>

            {isLoading ? (
              <View style={styles.skeletonStack}>
                <FeedPostSkeleton />
                <FeedPostSkeleton />
              </View>
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const authorName =
            item.farmer?.farm_name ||
            `${item.farmer?.first_name || ''} ${item.farmer?.last_name || ''}`.trim() ||
            item.farmer?.username ||
            'Verified Farmer';
          const mainMedia = item.media?.find((m) => m.type === 'image') || item.media?.[0];

          return (
            <AppCard variant="elevated" padding="md" style={styles.postCard}>
              {/* Author Header */}
              <View style={styles.postHeader}>
                <TouchableOpacity
                  onPress={() =>
                    item.farmer?.id
                      ? router.push(`/farmer/${item.farmer.id}`)
                      : undefined
                  }
                  style={styles.authorLeft}
                >
                  <Avatar
                    src={item.farmer?.profile_picture}
                    name={authorName}
                    size={42}
                  />
                  <View style={styles.flexOne}>
                    <View style={styles.nameRow}>
                      <AppText variant="body" weight="bold" numberOfLines={1}>
                        {authorName}
                      </AppText>
                      {item.is_pinned ? (
                        <Pin size={13} color={colors.brand.text} />
                      ) : null}
                    </View>
                    <View style={styles.metaRow}>
                      <AppText variant="caption" color={colors.text.muted}>
                        {formatDate(item.created_at)}
                      </AppText>
                      {item.location ? (
                        <View style={styles.locChip}>
                          <MapPin size={11} color={colors.text.muted} />
                          <AppText variant="caption" color={colors.text.secondary} numberOfLines={1}>
                            {item.location}
                          </AppText>
                        </View>
                      ) : null}
                    </View>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleToggleSave(item)}
                  accessibilityRole="button"
                  accessibilityLabel={item.is_saved ? 'Remove bookmark' : 'Save post'}
                  style={styles.iconHit}
                >
                  <Bookmark
                    size={20}
                    color={item.is_saved ? colors.brand.primary : colors.text.muted}
                    fill={item.is_saved ? colors.brand.primary : 'transparent'}
                  />
                </TouchableOpacity>
              </View>

              {/* Title + Copy */}
              {item.title ? (
                <AppText variant="h3" weight="bold">
                  {item.title}
                </AppText>
              ) : null}
              <AppText variant="body" color={colors.text.primary}>
                {item.description}
              </AppText>

              {/* Hashtags */}
              {item.hashtags && item.hashtags.length > 0 ? (
                <View style={styles.hashtagsRow}>
                  {item.hashtags.slice(0, 6).map((tag) => {
                    const cleanTag = tag.startsWith('#') ? tag : `#${tag}`;
                    return (
                      <TouchableOpacity
                        key={cleanTag}
                        onPress={() => setSearch(cleanTag.replace('#', ''))}
                      >
                        <AppBadge label={cleanTag} variant="brand" size="xs" />
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : null}

              {/* Media */}
              {mainMedia?.file ? (
                <Image
                  source={{ uri: mainMedia.thumbnail || mainMedia.file }}
                  style={[
                    styles.mediaImg,
                    {
                      backgroundColor: colors.background.elevated,
                      borderRadius: radius.lg,
                    },
                  ]}
                  resizeMode="cover"
                />
              ) : null}

              {/* Tagged Product Pill */}
              {item.product ? (
                <TouchableOpacity
                  onPress={() =>
                    router.push(`/product/${item.product?.slug || item.product?.id}`)
                  }
                  style={[
                    styles.taggedProduct,
                    {
                      backgroundColor: colors.brand.soft,
                      borderColor: colors.border.subtle,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <ShoppingBag size={16} color={colors.brand.text} />
                  <AppText
                    variant="bodySmall"
                    weight="bold"
                    color={colors.brand.text}
                    style={styles.flexOne}
                    numberOfLines={1}
                  >
                    {item.product.name}
                  </AppText>
                  <AppText variant="bodySmall" weight="bold" color={colors.brand.text} tabularNums>
                    {formatCurrency(item.product.price)} / {item.product.unit}
                  </AppText>
                </TouchableOpacity>
              ) : null}

              {/* Engagement Row */}
              <View
                style={[
                  styles.engagementRow,
                  { borderTopColor: colors.border.subtle },
                ]}
              >
                <TouchableOpacity
                  onPress={() => handleToggleLike(item)}
                  style={styles.engageBtn}
                >
                  <Heart
                    size={18}
                    color={item.is_liked ? colors.status.danger : colors.text.secondary}
                    fill={item.is_liked ? colors.status.danger : 'transparent'}
                  />
                  <AppText
                    variant="label"
                    weight="semibold"
                    color={item.is_liked ? colors.status.danger : colors.text.secondary}
                    tabularNums
                  >
                    {item.likes_count || 0}
                  </AppText>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setCommentsPostId(item.id)}
                  style={styles.engageBtn}
                >
                  <MessageCircle size={18} color={colors.text.secondary} />
                  <AppText variant="label" weight="semibold" color={colors.text.secondary} tabularNums>
                    {item.comments_count || 0}
                  </AppText>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => handleShare(item)}
                  style={styles.engageBtn}
                >
                  <Share2 size={18} color={colors.text.secondary} />
                  <AppText variant="label" weight="semibold" color={colors.text.secondary} tabularNums>
                    {item.shares_count || 0}
                  </AppText>
                </TouchableOpacity>
              </View>
            </AppCard>
          );
        }}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          isLoading ? null : isError ? (
            <ErrorState
              title="Feed unavailable"
              description="Could not load community stories right now."
              onRetry={() => refetch()}
              retrying={isRefetching}
            />
          ) : (
            <EmptyState
              icon={<Newspaper size={36} color={colors.brand.text} />}
              title={
                tab === 'saved'
                  ? 'No saved farm posts'
                  : search
                  ? 'No matching stories'
                  : 'No community updates yet'
              }
              description={
                tab === 'saved'
                  ? 'Tap the bookmark icon on any farmer post to save it here.'
                  : 'Farmers share sowing milestones, organic practices, and harvest alerts right here.'
              }
              actionTitle={isFarmer ? 'Create First Post' : 'Explore Marketplace'}
              onAction={() => {
                if (isFarmer) setComposerOpen(true);
                else router.push('/(tabs)/search');
              }}
            />
          )
        }
      />

      {commentsPostId !== null ? (
        <CommentsModal
          visible={commentsPostId !== null}
          postId={commentsPostId}
          onClose={() => setCommentsPostId(null)}
        />
      ) : null}

      <PostComposerModal
        visible={composerOpen}
        onClose={() => setComposerOpen(false)}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['social-feed'] });
          queryClient.invalidateQueries({ queryKey: ['farmer-my-posts'] });
        }}
      />

      <AuthGateModal
        visible={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        description={authMsg}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  headerRight: {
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
  tabRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  flexOne: {
    flex: 1,
  },
  myPostsBtn: {
    paddingHorizontal: 14,
    height: 40,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skeletonStack: {
    gap: 12,
  },
  postCard: {
    gap: 10,
  },
  postHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  authorLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 2,
  },
  locChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexShrink: 1,
  },
  iconHit: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hashtagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  mediaImg: {
    width: '100%',
    height: 220,
  },
  taggedProduct: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderWidth: 1,
  },
  engagementRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  engageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 38,
    paddingHorizontal: 12,
  },
  separator: {
    height: 12,
  },
});
