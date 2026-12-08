import type { AppIconName } from '@/components/ui';
import type { Post } from '@/types';

export type FeedFilter = 'all' | 'prebooking' | 'harvest' | 'organic' | 'pinned';

export interface FeedFilterTab {
  key: FeedFilter;
  label: string;
  emptyLabel: string;
  icon: AppIconName;
}

export const FEED_FILTER_TABS: FeedFilterTab[] = [
  { key: 'all', label: 'All Stories', emptyLabel: 'all stories', icon: 'sparkles' },
  { key: 'prebooking', label: 'Pre-Bookings', emptyLabel: 'pre-bookings', icon: 'tag' },
  { key: 'harvest', label: 'Harvest Ready', emptyLabel: 'harvest updates', icon: 'leaf' },
  { key: 'organic', label: 'Organic', emptyLabel: 'organic stories', icon: 'leaf' },
  { key: 'pinned', label: 'Announcements', emptyLabel: 'announcements', icon: 'pin' },
];

export function extractNextFeedCursor(nextUrl?: string | null): string | undefined {
  if (!nextUrl) return undefined;
  try {
    const url = new URL(nextUrl, 'http://localhost');
    const cursor = url.searchParams.get('cursor');
    return cursor || undefined;
  } catch {
    return undefined;
  }
}

export function mergeFeedPosts(
  existing: Post[],
  incoming: Post[],
  isPaginating: boolean
): Post[] {
  if (!isPaginating) {
    return incoming;
  }
  const incomingById = new Map(incoming.map((post) => [post.id, post]));
  const updatedExisting = existing.map((post) => incomingById.get(post.id) ?? post);
  const existingIds = new Set(existing.map((post) => post.id));
  const unseenIncoming = incoming.filter((post) => !existingIds.has(post.id));
  return [...updatedExisting, ...unseenIncoming];
}

export function filterFeedPosts(posts: Post[], activeFilter: FeedFilter): Post[] {
  return posts.filter((post) => {
    if (activeFilter === 'pinned') return post.is_pinned;
    if (activeFilter === 'prebooking') return Boolean(post.product?.is_prebookable);
    if (activeFilter === 'harvest') {
      return (
        Boolean(post.product?.crop_stage) ||
        post.hashtags?.some((t) => t.toLowerCase().includes('harvest')) ||
        post.title?.toLowerCase().includes('harvest')
      );
    }
    if (activeFilter === 'organic') {
      return (
        Boolean(post.product?.is_organic) ||
        post.hashtags?.some((t) => t.toLowerCase().includes('organic')) ||
        post.description?.toLowerCase().includes('organic') ||
        post.title?.toLowerCase().includes('organic')
      );
    }
    return true;
  });
}
