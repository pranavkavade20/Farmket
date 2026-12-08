import React, { useMemo, useState } from 'react';
import {
  FlatList,
  Image,
  RefreshControl,
  StyleSheet,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Edit3,
  Heart,
  MessageCircle,
  Newspaper,
  PlusCircle,
  Share2,
  Trash2,
} from 'lucide-react-native';
import { deletePost, fetchMyPosts, Post } from '../../api/social';
import { CommentsModal } from '../../components/social/CommentsModal';
import { PostComposerModal } from '../../components/social/PostComposerModal';
import {
  AppBadge,
  AppCard,
  AppHeader,
  AppText,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  HeaderIconButton,
  IconButton,
  LoadingState,
  SecondaryButton,
} from '../../components/ui';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { formatDate } from '../../utils/format';

export default function FarmerPostsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { colors, radius } = useTheme();
  const { user } = useAuth();

  const [composerOpen, setComposerOpen] = useState(false);
  const [editingPost, setEditingPost] = useState<Post | null>(null);
  const [commentsPostId, setCommentsPostId] = useState<number | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Post | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const isFarmer = user?.user_type === 'farmer';

  const {
    data: myPostsData,
    isLoading,
    isError,
    refetch,
    isRefetching,
  } = useQuery({
    queryKey: ['farmer-my-posts', user?.id],
    queryFn: () => fetchMyPosts(),
    enabled: Boolean(user && isFarmer),
  });

  const posts = useMemo(() => myPostsData?.results ?? [], [myPostsData]);

  const metrics = useMemo(() => {
    return posts.reduce(
      (acc, p) => ({
        likes: acc.likes + (p.likes_count || 0),
        comments: acc.comments + (p.comments_count || 0),
        shares: acc.shares + (p.shares_count || 0),
      }),
      { likes: 0, comments: 0, shares: 0 }
    );
  }, [posts]);

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deletePost(deleteTarget.id);
      setDeleteTarget(null);
      await queryClient.invalidateQueries({ queryKey: ['farmer-my-posts'] });
      await queryClient.invalidateQueries({ queryKey: ['social-feed'] });
    } catch {
      setActionError('Unable to delete post right now.');
    } finally {
      setDeleting(false);
    }
  };

  if (!user || !isFarmer) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
        <AppHeader title="My Posts" showBack />
        <EmptyState
          icon={<Newspaper size={36} color={colors.brand.text} />}
          title="Farmer Studio Only"
          description="Sign in as a Farmer to publish and manage field stories."
          actionTitle="Go Back"
          onAction={() => router.back()}
        />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.background.main }]}>
      <AppHeader
        title="My Farm Posts"
        subtitle={`${posts.length} published & draft stories`}
        showBack
        rightActions={
          <HeaderIconButton
            icon={<PlusCircle size={22} color={colors.text.primary} strokeWidth={2} />}
            accessibilityLabel="Create new post"
            onPress={() => {
              setEditingPost(null);
              setComposerOpen(true);
            }}
          />
        }
      />

      {isLoading && posts.length === 0 ? (
        <LoadingState message="Loading your farm posts..." />
      ) : (
        <FlatList<Post>
          data={posts}
          keyExtractor={(item) => String(item.id)}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 32 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={refetch}
              tintColor={colors.brand.primary}
            />
          }
          ListHeaderComponent={
            <View style={styles.headerBlock}>
              {actionError ? (
                <View
                  style={[
                    styles.errorBanner,
                    {
                      backgroundColor: colors.status.dangerMuted,
                      borderColor: colors.status.danger,
                      borderRadius: radius.md,
                    },
                  ]}
                >
                  <AppText variant="bodySmall" color={colors.status.dangerText}>
                    {actionError}
                  </AppText>
                </View>
              ) : null}

              <View style={styles.kpiRow}>
                <AppCard variant="elevated" padding="sm" style={styles.kpiTile}>
                  <AppText variant="h3" weight="bold" tabularNums>
                    {posts.length}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Posts
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiTile}>
                  <AppText variant="h3" weight="bold" color={colors.status.danger} tabularNums>
                    {metrics.likes}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Likes
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiTile}>
                  <AppText variant="h3" weight="bold" color={colors.brand.text} tabularNums>
                    {metrics.comments}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Comments
                  </AppText>
                </AppCard>
                <AppCard variant="elevated" padding="sm" style={styles.kpiTile}>
                  <AppText variant="h3" weight="bold" tabularNums>
                    {metrics.shares}
                  </AppText>
                  <AppText variant="caption" color={colors.text.muted}>
                    Shares
                  </AppText>
                </AppCard>
              </View>
            </View>
          }
          renderItem={({ item }) => {
            const media = item.media?.[0];
            return (
              <AppCard variant="elevated" padding="md" style={styles.postCard}>
                <View style={styles.postTop}>
                  <View style={styles.flexOne}>
                    {item.title ? (
                      <AppText variant="bodyLarge" weight="bold">
                        {item.title}
                      </AppText>
                    ) : null}
                    <AppText variant="caption" color={colors.text.muted}>
                      {formatDate(item.created_at)}
                      {item.visibility ? ` • ${item.visibility}` : ''}
                    </AppText>
                  </View>

                  <AppBadge
                    label={(item.status || 'active').toUpperCase()}
                    variant={item.status === 'draft' ? 'warning' : 'success'}
                    size="xs"
                  />
                </View>

                <AppText variant="bodySmall" color={colors.text.secondary} numberOfLines={3}>
                  {item.description}
                </AppText>

                {media?.file ? (
                  <Image
                    source={{ uri: media.thumbnail || media.file }}
                    style={[
                      styles.thumbImg,
                      { backgroundColor: colors.background.elevated, borderRadius: radius.md },
                    ]}
                    resizeMode="cover"
                  />
                ) : null}

                <View style={styles.statsLine}>
                  <View style={styles.statChip}>
                    <Heart size={14} color={colors.status.danger} />
                    <AppText variant="caption" tabularNums>
                      {item.likes_count || 0}
                    </AppText>
                  </View>
                  <View style={styles.statChip}>
                    <MessageCircle size={14} color={colors.brand.text} />
                    <AppText variant="caption" tabularNums>
                      {item.comments_count || 0}
                    </AppText>
                  </View>
                  <View style={styles.statChip}>
                    <Share2 size={14} color={colors.text.secondary} />
                    <AppText variant="caption" tabularNums>
                      {item.shares_count || 0}
                    </AppText>
                  </View>
                </View>

                <View
                  style={[
                    styles.actionsRow,
                    { borderTopColor: colors.border.subtle },
                  ]}
                >
                  <SecondaryButton
                    title="Comments"
                    size="sm"
                    onPress={() => setCommentsPostId(item.id)}
                    style={styles.flexOne}
                  />
                  <SecondaryButton
                    title="Edit"
                    size="sm"
                    leftIcon={<Edit3 size={14} color={colors.brand.text} />}
                    onPress={() => {
                      setEditingPost(item);
                      setComposerOpen(true);
                    }}
                    style={styles.flexOne}
                  />
                  <IconButton
                    icon={<Trash2 size={16} color={colors.status.danger} />}
                    variant="container"
                    size={38}
                    accessibilityLabel="Delete post"
                    onPress={() => setDeleteTarget(item)}
                  />
                </View>
              </AppCard>
            );
          }}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          ListEmptyComponent={
            isError ? (
              <ErrorState
                title="Could not load posts"
                description="Please try again."
                onRetry={() => refetch()}
                retrying={isRefetching}
              />
            ) : (
              <EmptyState
                icon={<Newspaper size={36} color={colors.brand.text} />}
                title="No farm posts yet"
                description="Share photos of your crops, organic practices, or harvest days to attract buyers."
                actionTitle="Create Post"
                onAction={() => {
                  setEditingPost(null);
                  setComposerOpen(true);
                }}
              />
            )
          }
        />
      )}

      <PostComposerModal
        visible={composerOpen}
        editingPost={editingPost}
        onClose={() => {
          setComposerOpen(false);
          setEditingPost(null);
        }}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ['farmer-my-posts'] });
          queryClient.invalidateQueries({ queryKey: ['social-feed'] });
        }}
      />

      {commentsPostId !== null ? (
        <CommentsModal
          visible={commentsPostId !== null}
          postId={commentsPostId}
          onClose={() => setCommentsPostId(null)}
        />
      ) : null}

      <ConfirmationDialog
        visible={Boolean(deleteTarget)}
        title="Delete farm post?"
        description="This story and all its likes and comments will be permanently removed."
        confirmLabel="Delete"
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
  },
  headerBlock: {
    gap: 12,
    marginBottom: 14,
  },
  errorBanner: {
    padding: 10,
    borderWidth: 1,
  },
  kpiRow: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiTile: {
    flex: 1,
    alignItems: 'center',
    gap: 2,
  },
  postCard: {
    gap: 10,
  },
  postTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  flexOne: {
    flex: 1,
  },
  thumbImg: {
    width: '100%',
    height: 170,
  },
  statsLine: {
    flexDirection: 'row',
    gap: 16,
  },
  statChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  actionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  separator: {
    height: 12,
  },
});
