import React from 'react';
import { render, waitFor } from '@testing-library/react-native';
import hi from '../i18n/locales/hi.json';
import mr from '../i18n/locales/mr.json';
import { I18nProvider, translateKey } from '../i18n/I18nContext';
import { formatChatMessagePreview, type ChatMessage, type Conversation } from '../api/chat';
import { AppChatBubble } from '../components/ui/AppChatBubble';
import ChatInboxScreen from '../app/(tabs)/chat';
import ChatRoomScreen from '../app/chat/[id]';
import { FarmFeedView } from '../components/social/FarmFeedView';
import { CommentsModal } from '../components/social/CommentsModal';
import { PostComposerModal } from '../components/social/PostComposerModal';
import FarmerPostsScreen from '../app/farmer/posts';

const mockPush = jest.fn();
const mockBack = jest.fn();

let mockLocale: 'en' | 'hi' | 'mr' = 'hi';
let mockUser = {
  id: 10,
  username: 'farmer_ramesh',
  first_name: 'Ramesh',
  last_name: 'Patil',
  full_name: 'Ramesh Patil',
  farm_name: 'Konkan Orchard',
  user_type: 'farmer' as 'farmer' | 'buyer',
  preferred_language: 'hi' as 'en' | 'hi' | 'mr',
};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack, replace: jest.fn() }),
  useLocalSearchParams: () => ({ id: '42' }),
  useFocusEffect: (cb: () => void) => {
    void cb;
  },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('expo-image', () => ({
  Image: () => null,
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  requestCameraPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: true })),
  launchCameraAsync: jest.fn(async () => ({ canceled: true })),
}));

jest.mock('expo-document-picker', () => ({
  getDocumentAsync: jest.fn(async () => ({ canceled: true })),
}));

jest.mock('../context/ThemeContext', () => {
  const { lightPalette } = jest.requireActual('../theme/colors');
  const { radius } = jest.requireActual('../theme/radius');
  const { typography } = jest.requireActual('../theme/typography');
  const { spacing } = jest.requireActual('../theme/spacing');
  const { shadows } = jest.requireActual('../theme/shadows');
  return {
    useTheme: () => ({
      colors: lightPalette,
      radius,
      typography,
      spacing,
      shadows,
      mode: 'light',
      setMode: jest.fn(),
      isDark: false,
      isReduceMotionEnabled: true,
    }),
  };
});

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: mockUser, refreshProfile: jest.fn(async () => undefined) }),
}));

jest.mock('../context/CartContext', () => ({
  useCart: () => ({ itemCount: 0, refreshCart: jest.fn(async () => undefined) }),
}));

jest.mock('../utils/storage', () => ({
  storage: {
    getLocale: jest.fn(async () => mockLocale),
    setLocale: jest.fn(async () => undefined),
    getToken: jest.fn(async () => null),
  },
}));

jest.mock('../api/auth', () => ({
  updateProfileApi: jest.fn(async () => undefined),
}));

jest.mock('../components/ui/NotificationsModal', () => ({
  NotificationsModal: () => null,
}));

jest.mock('../hooks/useChatWebSocket', () => ({
  useChatWebSocket: () => ({ isConnected: true, sendTyping: jest.fn(), sendRead: jest.fn() }),
}));

const sampleConv: Conversation = {
  id: 42,
  is_group: false,
  group_name: '',
  group_icon: null,
  group_icon_url: null,
  participants: [10, 22],
  participants_details: [
    { id: 10, username: 'farmer_ramesh', full_name: 'Ramesh Patil', profile_picture: null, user_type: 'farmer' },
    { id: 22, username: 'buyer_anita', full_name: 'Anita Desai', profile_picture: null, user_type: 'buyer' },
  ],
  unread_count: 1,
  last_message: {
    id: 101,
    conversation: 42,
    sender: 22,
    sender_details: { id: 22, username: 'buyer_anita', full_name: 'Anita Desai', profile_picture: null },
    message_type: 'document',
    content: '',
    file_name: 'mandi_receipt.pdf',
    is_read: false,
    is_edited: false,
    is_deleted: false,
    deleted_for_everyone: false,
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
    sender_details: { id: 22, username: 'buyer_anita', full_name: 'Anita Desai', profile_picture: null },
    message_type: 'text',
    content: 'Please confirm morning harvest pickup.',
    is_read: true,
    is_edited: false,
    is_deleted: false,
    deleted_for_everyone: false,
    created_at: '2026-12-20T10:00:00Z',
    updated_at: '2026-12-20T10:00:00Z',
  },
];

const samplePost = {
  id: 501,
  title: 'Early Morning Ratnagiri Harvest',
  description: 'Fresh organic Alphonso mangoes picked today.',
  location: 'Ratnagiri, MH',
  hashtags: ['organic'],
  is_pinned: false,
  is_liked: false,
  is_saved: false,
  likes_count: 8,
  comments_count: 1,
  shares_count: 2,
  status: 'draft',
  visibility: 'public',
  created_at: '2026-12-20T07:00:00Z',
  media: [],
  farmer: {
    id: 10,
    username: 'farmer_ramesh',
    first_name: 'Ramesh',
    last_name: 'Patil',
    farm_name: 'Konkan Orchard',
  },
  product: {
    id: 77,
    name: 'Devgad Alphonso',
    slug: 'devgad-alphonso',
    price: 125000,
    unit: 'quintal',
  },
};

const sampleComment = {
  id: 1,
  content: 'Looking super fresh!',
  created_at: '2026-12-20T08:00:00Z',
  user: { id: 22, username: 'buyer_anita', first_name: 'Anita', last_name: 'Desai', profile_picture: null },
};

jest.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: jest.fn(async () => undefined) }),
  useQuery: ({ queryKey }: { queryKey: unknown[] }) => {
    const key = Array.isArray(queryKey) ? queryKey[0] : '';
    if (key === 'chat-conversations' || key === 'conversations') {
      return { data: [sampleConv], isLoading: false, isError: false, refetch: jest.fn(), isRefetching: false };
    }
    if (key === 'chat-conversation-detail' || key === 'conversation') {
      return { data: sampleConv, isLoading: false, isError: false, refetch: jest.fn(), isRefetching: false };
    }
    if (key === 'chat-messages' || key === 'messages') {
      return { data: sampleMessages, isLoading: false, isError: false, refetch: jest.fn(), isRefetching: false };
    }
    if (key === 'social-feed' || key === 'farmer-my-posts') {
      return { data: { results: [samplePost] }, isLoading: false, isError: false, refetch: jest.fn(), isRefetching: false };
    }
    if (key === 'comments') {
      return { data: [sampleComment], isLoading: false, isError: false, refetch: jest.fn() };
    }
    if (key === 'farmer-products-select') {
      return { data: { results: [] }, isLoading: false };
    }
    return { data: [], isLoading: false, isError: false, refetch: jest.fn(), isRefetching: false };
  },
}));

describe('Stage 5 Mobile Chat & Social Feed Localization (P7-LOC-01 / FR-039)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLocale = 'hi';
    mockUser = { ...mockUser, user_type: 'farmer', preferred_language: 'hi' };
  });

  it('localizes formatChatMessagePreview and AppChatBubble tombstone while keeping file_name verbatim', async () => {
    const hiT = (key: string, varsOrFallback?: Record<string, string | number> | string, fb?: string) =>
      translateKey('hi', key, varsOrFallback, fb);
    expect(formatChatMessagePreview(sampleConv.last_message, hiT)).toContain('mandi_receipt.pdf');
    expect(formatChatMessagePreview(sampleConv.last_message, hiT)).toContain(
      hi.messages.documentPreview.split(':')[0]
    );

    const deletedMsg: ChatMessage = {
      ...sampleMessages[0],
      is_deleted: true,
      deleted_for_everyone: true,
      content: 'secret',
    };

    const { getByText } = await render(
      <I18nProvider>
        <AppChatBubble message={deletedMsg} isMe={false} />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(getByText(hi.messages.deletedTombstone)).toBeTruthy();
    });
  });

  it('localizes Mobile ChatInboxScreen and ChatRoomScreen in Marathi while preserving UGC', async () => {
    mockLocale = 'mr';
    mockUser = { ...mockUser, preferred_language: 'mr' };

    const inbox = await render(
      <I18nProvider>
        <ChatInboxScreen />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(inbox.getByText(mr.chat.mobileTitle)).toBeTruthy();
      expect(inbox.getByPlaceholderText(mr.chat.mobileSearchPlaceholder)).toBeTruthy();
    });

    const room = await render(
      <I18nProvider>
        <ChatRoomScreen />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(room.getByText('Please confirm morning harvest pickup.')).toBeTruthy();
    });
  });

  it('localizes FarmFeedView, CommentsModal, PostComposerModal, and FarmerPostsScreen in Hindi', async () => {
    mockLocale = 'hi';
    mockUser = { ...mockUser, preferred_language: 'hi' };

    const feed = await render(
      <I18nProvider>
        <FarmFeedView />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(feed.getByText(hi.socialFeed.mobileTitle)).toBeTruthy();
      expect(feed.getByText('Early Morning Ratnagiri Harvest')).toBeTruthy();
      expect(feed.getByText('Fresh organic Alphonso mangoes picked today.')).toBeTruthy();
      expect(feed.getByText(/₹\s*1,25,000/)).toBeTruthy();
    });

    const comments = await render(
      <I18nProvider>
        <CommentsModal visible postId={501} onClose={jest.fn()} />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(comments.getByText(hi.comments.titleCount.replace('{count}', '1'))).toBeTruthy();
      expect(comments.getByText('Looking super fresh!')).toBeTruthy();
    });

    const composer = await render(
      <I18nProvider>
        <PostComposerModal visible onClose={jest.fn()} onSuccess={jest.fn()} />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(composer.getByText(hi.posts.composerMobileCreateTitle)).toBeTruthy();
      expect(composer.getByText(hi.posts.publishUpdateBtn)).toBeTruthy();
    });

    const myPosts = await render(
      <I18nProvider>
        <FarmerPostsScreen />
      </I18nProvider>
    );
    await waitFor(() => {
      expect(myPosts.getByText(hi.posts.mobileTitle)).toBeTruthy();
      expect(myPosts.getByText(hi.posts.statusDraft)).toBeTruthy();
      expect(myPosts.getByText('Early Morning Ratnagiri Harvest')).toBeTruthy();
    });
  });
});
