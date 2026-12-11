import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { AppChatBubble } from '../components/ui/AppChatBubble';
import { resolveNotificationRoute } from '../services/pushNotifications';
import type { ChatMessage } from '../api/chat';

jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      brand: { primary: '#16C85A', deep: '#075E45', soft: '#E6F9F0', text: '#075E45' },
      background: { surface: '#FFFFFF', container: '#F1F5F3', elevated: '#F0FDF4' },
      border: { subtle: '#E2E8F0' },
      text: { primary: '#0F172A', secondary: '#475569', muted: '#64748B', onPrimary: '#FFFFFF' },
      status: { warningMuted: '#FEF3C7', warningText: '#B45309' },
      semantic: { primaryContainer: '#E6F9F0', onPrimaryContainer: '#075E45' },
    },
    radius: { sm: 8, md: 12, lg: 16, media: 12 },
    shadows: { card: {} },
    isDark: false,
  }),
}));

jest.mock('expo-image', () => ({
  Image: () => null,
}));

const baseMsg: ChatMessage = {
  id: 1,
  conversation: 10,
  sender: 2,
  sender_details: {
    id: 2,
    username: 'rpatil',
    full_name: 'Rahul Patil',
    profile_picture: null,
  },
  message_type: 'document',
  content: '',
  file_url: 'http://localhost:8000/api/chat/messages/1/attachment/?token=signed',
  file_name: 'harvest_invoice.pdf',
  file_size: 2048,
  is_read: true,
  is_edited: false,
  is_deleted: false,
  deleted_for_everyone: false,
  created_at: '2026-12-10T10:00:00Z',
  updated_at: '2026-12-10T10:00:00Z',
};

describe('Mobile Notification Navigation & Chat Media UI States', () => {
  it('resolves role-scoped structured notification destinations safely', () => {
    expect(
      resolveNotificationRoute(
        'payment_update',
        { kind: 'cod_collected', order_id: 42 },
        'COD Collected',
        'buyer'
      )
    ).toBe('/order/42');

    expect(
      resolveNotificationRoute(
        'buyer_alert',
        { kind: 'waitlist', product_slug: 'alphonso-mango' },
        'Waitlist Alert',
        'buyer'
      )
    ).toBe('/product/alphonso-mango');

    expect(
      resolveNotificationRoute(
        'system',
        { kind: 'farmer_profile', farmer_profile_id: 9 },
        'Verified',
        'farmer'
      )
    ).toBe('/edit-profile?tab=workspace');

    expect(
      resolveNotificationRoute(
        'chat_message',
        { kind: 'chat_message', conversation_id: 18 },
        'New Message',
        'buyer'
      )
    ).toBe('/chat/18');

    expect(
      resolveNotificationRoute('unknown_type', { kind: 'malicious' }, 'Alert', 'buyer')
    ).toBeNull();
  });

  it('renders document, audio, and deleted tombstone chat media states cleanly', async () => {
    const onOpenAttachment = jest.fn();
    const { getByText, rerender, queryByText } = await render(
      <AppChatBubble
        message={baseMsg}
        isMe={false}
        onOpenAttachment={onOpenAttachment}
      />
    );

    expect(getByText('harvest_invoice.pdf')).toBeTruthy();
    await fireEvent.press(getByText('harvest_invoice.pdf'));
    expect(onOpenAttachment).toHaveBeenCalledTimes(1);

    await rerender(
      <AppChatBubble
        message={{
          ...baseMsg,
          id: 2,
          message_type: 'audio',
          file_name: 'voice_note.m4a',
        }}
        isMe={true}
        onOpenAttachment={onOpenAttachment}
      />
    );
    expect(getByText('voice_note.m4a')).toBeTruthy();

    await rerender(
      <AppChatBubble
        message={{
          ...baseMsg,
          id: 3,
          deleted_for_everyone: true,
        }}
        isMe={false}
      />
    );
    expect(getByText('This message was deleted')).toBeTruthy();
    expect(queryByText('harvest_invoice.pdf')).toBeNull();
  });
});
