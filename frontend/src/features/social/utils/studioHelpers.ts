import type { TranslateFn } from '../../../i18n/I18nContext.tsx';
import type { Post } from '../../../types/index.ts';

export type StudioFilterType = 'ALL' | 'PHOTO' | 'VIDEO' | 'COMMERCE';

export interface StudioStats {
  totalPosts: number;
  totalLikes: number;
  totalComments: number;
  linkedProducts: number;
}

export const STUDIO_FILTER_TABS: ReadonlyArray<{
  key: StudioFilterType;
  label: string;
  labelKey: string;
}> = [
  { key: 'ALL', label: 'All Stories', labelKey: 'posts.filterAll' },
  { key: 'PHOTO', label: 'Photos', labelKey: 'posts.filterPhotos' },
  { key: 'VIDEO', label: 'Videos', labelKey: 'posts.filterVideos' },
  { key: 'COMMERCE', label: 'Tagged Produce', labelKey: 'posts.filterCommerce' },
];

export function getStudioFilterTabs(
  t: TranslateFn
): ReadonlyArray<{ key: StudioFilterType; label: string }> {
  return STUDIO_FILTER_TABS.map((tab) => ({
    key: tab.key,
    label: t(tab.labelKey, tab.label),
  }));
}

export function computeStudioStats(posts: Post[] = []): StudioStats {
  let totalLikes = 0;
  let totalComments = 0;
  let linkedProducts = 0;

  for (const post of posts) {
    totalLikes += post.likes_count || 0;
    totalComments += post.comments_count || 0;
    if (post.product) linkedProducts += 1;
  }

  return {
    totalPosts: posts.length,
    totalLikes,
    totalComments,
    linkedProducts,
  };
}

export function filterStudioPosts(
  posts: Post[] = [],
  searchQuery: string,
  activeFilter: StudioFilterType
): Post[] {
  const q = searchQuery.toLowerCase().trim();

  return posts.filter((post) => {
    const matchesSearch =
      !q ||
      post.title?.toLowerCase().includes(q) ||
      post.description?.toLowerCase().includes(q) ||
      post.hashtags?.some((tag) => tag.toLowerCase().includes(q));

    if (!matchesSearch) return false;

    switch (activeFilter) {
      case 'PHOTO':
        return Boolean(post.media?.some((m) => m.type === 'image'));
      case 'VIDEO':
        return Boolean(post.media?.some((m) => m.type === 'video'));
      case 'COMMERCE':
        return Boolean(post.product);
      default:
        return true;
    }
  });
}
