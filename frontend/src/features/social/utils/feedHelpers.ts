import type { AppIconName } from '@/components/ui';
import type { TranslateFn } from '@/i18n/I18nContext';
import type { Post } from '@/types';

export type FeedFilter = 'all' | 'prebooking' | 'harvest' | 'organic' | 'pinned';

export interface FeedFilterTab {
  key: FeedFilter;
  label: string;
  labelKey: string;
  emptyLabel: string;
  emptyLabelKey: string;
  icon: AppIconName;
}

export const FEED_FILTER_TABS: FeedFilterTab[] = [
  {
    key: 'all',
    label: 'All Stories',
    labelKey: 'socialFeed.tabAllStories',
    emptyLabel: 'all stories',
    emptyLabelKey: 'socialFeed.emptyLabelAll',
    icon: 'sparkles',
  },
  {
    key: 'prebooking',
    label: 'Pre-Bookings',
    labelKey: 'socialFeed.tabPrebookings',
    emptyLabel: 'pre-bookings',
    emptyLabelKey: 'socialFeed.emptyLabelPrebooking',
    icon: 'tag',
  },
  {
    key: 'harvest',
    label: 'Harvest Ready',
    labelKey: 'socialFeed.tabHarvestReady',
    emptyLabel: 'harvest updates',
    emptyLabelKey: 'socialFeed.emptyLabelHarvest',
    icon: 'leaf',
  },
  {
    key: 'organic',
    label: 'Organic',
    labelKey: 'socialFeed.tabOrganic',
    emptyLabel: 'organic stories',
    emptyLabelKey: 'socialFeed.emptyLabelOrganic',
    icon: 'leaf',
  },
  {
    key: 'pinned',
    label: 'Announcements',
    labelKey: 'socialFeed.tabPinned',
    emptyLabel: 'announcements',
    emptyLabelKey: 'socialFeed.emptyLabelPinned',
    icon: 'pin',
  },
];

export function getFeedFilterTabs(t: TranslateFn): FeedFilterTab[] {
  return FEED_FILTER_TABS.map((tab) => ({
    ...tab,
    label: t(tab.labelKey, tab.label),
    emptyLabel: t(tab.emptyLabelKey, tab.emptyLabel),
  }));
}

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
