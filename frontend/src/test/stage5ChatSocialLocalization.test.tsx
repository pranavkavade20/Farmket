import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import hi from '@/i18n/locales/hi.json';
import mr from '@/i18n/locales/mr.json';
import {
  I18nProvider,
  ensureLocaleLoaded,
  setActiveLocale,
  translateKey,
  useI18n,
} from '@/i18n/I18nContext';
import {
  formatConversationTimestamp,
  getConversationLastMessagePreview,
  groupMessagesByDate,
} from '@/features/chat/utils/chatHelpers';
import type { ChatMessage, Conversation } from '@/features/chat/services/chatService';
import type { Post, Product } from '@/types';

const mockGetConversations = vi.fn();
const mockGetMessages = vi.fn();
const mockMarkAsRead = vi.fn();
const mockSendPayload = vi.fn(() => true);
const mockWsConnectCount = vi.fn();

interface TestUser {
  id: number;
  user_type: 'farmer' | 'buyer' | 'admin';
  username: string;
  first_name: string;
  last_name: string;
  full_name: string;
  email: string;
  preferred_language: 'en' | 'hi' | 'mr';
}

let mockUser: TestUser = {
  id: 10,
  user_type: 'farmer',
  username: 'farmer_ramesh',
  first_name: 'Ramesh',
  last_name: 'Patil',
  full_name: 'Ramesh Patil',
  email: 'ramesh@example.com',
  preferred_language: 'en',
};

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn(), warning: vi.fn() },
}));

vi.mock('@/hooks', () => ({
  useSEO: vi.fn(),
}));

vi.mock('@/features/auth', () => ({
  useAuth: () => ({ user: mockUser, updateUser: vi.fn(), logout: vi.fn() }),
  authService: {
    updateProfile: vi.fn(async () => mockUser),
  },
}));

vi.mock('@/features/chat/services/chatService', () => ({
  chatService: {
    getConversations: (...args: unknown[]) => mockGetConversations(...args),
    getMessages: (...args: unknown[]) => mockGetMessages(...args),
    markAsRead: (...args: unknown[]) => mockMarkAsRead(...args),
    sendMessage: vi.fn(),
    uploadMedia: vi.fn(),
    searchUsers: vi.fn(async () => []),
    getOrCreateConversation: vi.fn(),
    reactToMessage: vi.fn(),
    unreactToMessage: vi.fn(),
    editMessage: vi.fn(),
    deleteMessage: vi.fn(),
  },
}));

vi.mock('@/features/chat/hooks/useChatWebSocket', () => ({
  useChatWebSocket: ({ enabled }: { enabled: boolean }) => {
    React.useEffect(() => {
      if (enabled) mockWsConnectCount();
    }, [enabled]);
    return { isConnected: true, sendPayload: mockSendPayload };
  },
}));

let mockComments: Array<{
  id: number;
  post: number;
  user: { id: number; username: string; first_name: string; last_name: string };
  content: string;
  created_at: string;
}> = [];
let mockMyPosts: Post[] = [];

vi.mock('@/features/social/api/socialApi', () => ({
  useGetCommentsQuery: () => ({
    data: mockComments,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useAddCommentMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useLikePostMutation: () => [vi.fn(() => ({ unwrap: async () => ({ is_liked: true }) }))],
  useUnlikePostMutation: () => [vi.fn(() => ({ unwrap: async () => ({ is_liked: false }) }))],
  useSavePostMutation: () => [vi.fn(() => ({ unwrap: async () => ({ is_saved: true }) }))],
  useUnsavePostMutation: () => [vi.fn(() => ({ unwrap: async () => ({ is_saved: false }) }))],
  useGetMyPostsQuery: () => ({
    data: { count: mockMyPosts.length, next: null, previous: null, results: mockMyPosts },
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useDeletePostMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useCreatePostMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
  useUpdatePostMutation: () => [vi.fn(() => ({ unwrap: async () => ({}) })), { isLoading: false }],
}));

vi.mock('@/features/products/api/productsApi', () => ({
  useGetProductsQuery: () => ({ data: { results: [] }, isLoading: false }),
}));

import { Chat } from '@/features/chat/pages/Chat';
import { FeedCard } from '@/features/social/components/FeedCard';
import { FeedPinnedProductCard } from '@/features/social/components/FeedPinnedProductCard';
import { CommentPanel } from '@/features/social/components/CommentPanel';
import MyPosts from '@/features/social/pages/MyPosts';

const LocaleSwitchBtn: React.FC<{ target: 'en' | 'hi' | 'mr' }> = ({ target }) => {
  const { setLocale } = useI18n();
  return (
    <button type="button" onClick={() => void setLocale(target, { syncServer: false })}>
      Switch-{target}
    </button>
  );
};

function createTestStore(user: TestUser | null = mockUser) {
  return configureStore({
    reducer: {
      auth: () => ({ user, isAuthenticated: Boolean(user), token: user ? 'tok' : null }),
    },
  });
}

const sampleConversation: Conversation = {
  id: 42,
  is_group: false,
  group_name: '',
  group_icon: null,
  group_icon_url: null,
  participants: [10, 22],
  participants_details: [
    {
      id: 10,
      username: 'farmer_ramesh',
      full_name: 'Ramesh Patil',
      profile_picture: null,
      user_type: 'farmer',
    },
    {
      id: 22,
      username: 'buyer_anita',
      full_name: 'Anita Desai',
      profile_picture: null,
      user_type: 'buyer',
    },
  ],
  unread_count: 2,
  last_message: {
    id: 101,
    conversation: 42,
    sender: 22,
    sender_details: {
      id: 22,
      username: 'buyer_anita',
      full_name: 'Anita Desai',
      profile_picture: null,
      user_type: 'buyer',
    },
    message_type: 'image',
    content: '',
    is_read: false,
    is_edited: false,
    is_deleted: false,
    deleted_for_everyone: false,
    reply_to: null,
    reply_to_details: null,
    reactions: [],
    file_url: null,
    file_name: null,
    created_at: '2026-12-20T10:00:00Z',
    updated_at: '2026-12-20T10:00:00Z',
  },
  created_at: '2026-12-20T09:00:00Z',
  updated_at: '2026-12-20T10:00:00Z',
};

const sampleMessages: ChatMessage[] = [
  {
    id: 101,
    conversation: 42,
    sender: 22,
    sender_details: {
      id: 22,
      username: 'buyer_anita',
      full_name: 'Anita Desai',
      profile_picture: null,
      user_type: 'buyer',
    },
    message_type: 'text',
    content: 'Namaste Ramesh ji, are 50 boxes available?',
    is_read: true,
    is_edited: false,
    is_deleted: false,
    deleted_for_everyone: false,
    reply_to: null,
    reply_to_details: null,
    reactions: [],
    file_url: null,
    file_name: null,
    created_at: '2026-12-20T10:00:00Z',
    updated_at: '2026-12-20T10:00:00Z',
  },
];

const sampleProduct = {
  id: 77,
  name: 'Devgad Alphonso Mangoes',
  slug: 'devgad-alphonso-mangoes',
  price: '125000',
  unit: 'quintal',
  available_quantity: 12,
  stock_quantity: 12,
  is_prebookable: false,
  market_state: 'AVAILABLE',
} as unknown as Product;

const samplePost = {
  id: 501,
  title: 'Early Morning Ratnagiri Harvest',
  description: 'Handpicked fresh Alphonso lot packed directly at the orchard.',
  location: 'Ratnagiri, MH',
  hashtags: ['organic', 'alphonso'],
  is_pinned: true,
  is_liked: false,
  is_saved: false,
  likes_count: 14,
  comments_count: 3,
  shares_count: 2,
  status: 'active',
  created_at: '2026-12-20T07:00:00Z',
  media: [],
  farmer: {
    id: 10,
    username: 'farmer_ramesh',
    first_name: 'Ramesh',
    last_name: 'Patil',
    farm_name: 'Konkan Orchard',
    user_type: 'farmer',
  },
  product: sampleProduct,
} as unknown as Post;

describe('Stage 5 Web Chat & Social Feed Localization (P7-LOC-01 / FR-039)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    setActiveLocale('en');
    Element.prototype.scrollTo = vi.fn();
    mockUser = {
      id: 10,
      user_type: 'farmer',
      username: 'farmer_ramesh',
      first_name: 'Ramesh',
      last_name: 'Patil',
      full_name: 'Ramesh Patil',
      email: 'ramesh@example.com',
      preferred_language: 'en',
    };
    mockGetConversations.mockResolvedValue([sampleConversation]);
    mockGetMessages.mockResolvedValue(sampleMessages);
    mockMarkAsRead.mockResolvedValue(undefined);
    mockComments = [];
    mockMyPosts = [samplePost];
  });

  it('localizes pure chatHelpers previews and date groups with Latin digits', async () => {
    await Promise.all([ensureLocaleLoaded('hi'), ensureLocaleLoaded('mr')]);
    const hiT = (key: string, varsOrFallback?: Record<string, string | number> | string, fb?: string) =>
      translateKey('hi', key, varsOrFallback, fb);
    const mrT = (key: string, varsOrFallback?: Record<string, string | number> | string, fb?: string) =>
      translateKey('mr', key, varsOrFallback, fb);

    expect(getConversationLastMessagePreview(sampleConversation.last_message, hiT)).toContain(
      hi.messages.photoAttachment
    );
    expect(getConversationLastMessagePreview(sampleConversation.last_message, mrT)).toContain(
      mr.messages.photoAttachment
    );

    const formatted = formatConversationTimestamp('2026-12-10T10:00:00Z', hiT, 'hi');
    expect(formatted).toMatch(/[0-9]/);
    expect(formatted).not.toMatch(/[०-९]/);

    const groups = groupMessagesByDate(sampleMessages, new Date('2026-12-21T10:00:00Z'), mrT, 'mr');
    expect(groups.length).toBe(1);
    expect(groups[0].displayDate).toBe(mr.chat.yesterday);
  });

  it('preserves chat draft, avoids extra API calls, and avoids WS reconnect on live language switch', async () => {
    const user = userEvent.setup();
    render(
      <Provider store={createTestStore()}>
        <MemoryRouter initialEntries={['/chat?conversation=42']}>
          <I18nProvider>
            <LocaleSwitchBtn target="hi" />
            <LocaleSwitchBtn target="mr" />
            <Chat />
          </I18nProvider>
        </MemoryRouter>
      </Provider>
    );

    // Wait for conversation & message load and UGC text preserved
    expect(
      await screen.findByText(
        'Namaste Ramesh ji, are 50 boxes available?',
        {},
        { timeout: 3000 }
      )
    ).toBeInTheDocument();

    const composer = screen.getByRole('textbox', { name: 'Type your message' });
    await user.type(composer, 'Kal subah dispatch hoga');

    const convCallsBefore = mockGetConversations.mock.calls.length;
    const msgCallsBefore = mockGetMessages.mock.calls.length;
    const wsCallsBefore = mockWsConnectCount.mock.calls.length;

    await user.click(screen.getByRole('button', { name: 'Switch-hi' }));

    await waitFor(() => {
      expect(screen.getByText(hi.chat.title)).toBeInTheDocument();
    });

    // Draft survives live language switch and UGC stays verbatim
    const composerHi = screen.getByRole('textbox', { name: hi.messages.typeAria });
    expect(composerHi).toHaveValue('Kal subah dispatch hoga');
    expect(
      screen.getByText('Namaste Ramesh ji, are 50 boxes available?')
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Switch-mr' }));
    await waitFor(() => {
      expect(screen.getByText(mr.chat.title)).toBeInTheDocument();
    });
    expect(screen.getByRole('textbox', { name: mr.messages.typeAria })).toHaveValue(
      'Kal subah dispatch hoga'
    );

    // Zero extra API fetches or WebSocket reconnects triggered by language switch
    expect(mockGetConversations.mock.calls.length).toBe(convCallsBefore);
    expect(mockGetMessages.mock.calls.length).toBe(msgCallsBefore);
    expect(mockWsConnectCount.mock.calls.length).toBe(wsCallsBefore);
  });

  it('localizes FeedCard and FeedPinnedProductCard in Hindi while preserving UGC and INR Latin digits', async () => {
    window.localStorage.setItem('farmket.locale', 'hi');
    setActiveLocale('hi');
    const buyerUser: TestUser = { ...mockUser, user_type: 'buyer', preferred_language: 'hi' };
    mockUser = buyerUser;

    render(
      <Provider store={createTestStore(buyerUser)}>
        <MemoryRouter>
          <I18nProvider>
            <FeedCard
              post={samplePost}
              onCommentClick={vi.fn()}
              onBuyNowClick={vi.fn()}
            />
            <FeedPinnedProductCard
              product={sampleProduct}
              user={buyerUser as never}
              onActionClick={vi.fn()}
            />
          </I18nProvider>
        </MemoryRouter>
      </Provider>
    );

    // Localized chrome in Hindi
    expect(screen.getByLabelText(hi.socialFeed.pinnedAnnouncement)).toBeInTheDocument();
    expect(screen.getAllByText(hi.socialFeed.buyFreshCta).length).toBeGreaterThan(0);

    // User-generated content stays verbatim
    expect(screen.getByText('Early Morning Ratnagiri Harvest')).toBeInTheDocument();
    expect(
      screen.getByText('Handpicked fresh Alphonso lot packed directly at the orchard.')
    ).toBeInTheDocument();
    expect(screen.getAllByText('Devgad Alphonso Mangoes').length).toBeGreaterThan(0);

    // INR lakh/crore grouping with Western digits
    expect(screen.getAllByText(/₹\s*1,25,000/).length).toBeGreaterThan(0);
  });

  it('resolves CommentPanel pluralization and preserves UGC comments across locales', () => {
    window.localStorage.setItem('farmket.locale', 'mr');
    setActiveLocale('mr');
    mockUser = { ...mockUser, preferred_language: 'mr' };
    mockComments = [
      {
        id: 1,
        post: 501,
        user: { id: 22, username: 'buyer_anita', first_name: 'Anita', last_name: 'Desai' },
        content: 'Are these naturally ripened?',
        created_at: '2026-12-20T08:00:00Z',
      },
    ];

    render(
      <Provider store={createTestStore()}>
        <MemoryRouter>
          <I18nProvider>
            <CommentPanel postId={501} isOpen isInline onClose={vi.fn()} />
          </I18nProvider>
        </MemoryRouter>
      </Provider>
    );

    expect(
      screen.getByText(mr.comments.count_one.replace('{count}', '1'))
    ).toBeInTheDocument();
    expect(screen.getByText('Are these naturally ripened?')).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText(mr.comments.writePlaceholder)
    ).toBeInTheDocument();
  });

  it('localizes Farmer MyPosts studio chrome in Marathi without translating post UGC', () => {
    window.localStorage.setItem('farmket.locale', 'mr');
    setActiveLocale('mr');
    mockUser = { ...mockUser, preferred_language: 'mr' };

    render(
      <Provider store={createTestStore()}>
        <MemoryRouter>
          <I18nProvider>
            <MyPosts />
          </I18nProvider>
        </MemoryRouter>
      </Provider>
    );

    expect(screen.getByText(mr.posts.studioTitle)).toBeInTheDocument();
    expect(screen.getByText(mr.posts.kpiTotalStories)).toBeInTheDocument();
    expect(screen.getByText(mr.posts.newStoryBtn)).toBeInTheDocument();
    expect(screen.getByText('Early Morning Ratnagiri Harvest')).toBeInTheDocument();
  });
});
