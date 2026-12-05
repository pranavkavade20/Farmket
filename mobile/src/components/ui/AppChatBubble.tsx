import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { AppText } from './AppText';
import { useTheme } from '../../context/ThemeContext';
import type { ChatMessage } from '../../api/chat';
import { Check, CheckCheck } from 'lucide-react-native';

interface AppChatBubbleProps {
  message: ChatMessage;
  isMe: boolean;
  onLongPress?: (message: ChatMessage) => void;
}

export const AppChatBubble: React.FC<AppChatBubbleProps> = ({
  message,
  isMe,
  onLongPress,
}) => {
  const { colors, radius } = useTheme();
  const alignSelf = isMe ? 'flex-end' : 'flex-start';
  const backgroundColor = isMe ? colors.brand.deep : colors.background.surface;
  const textColor = isMe ? '#FFFFFF' : colors.text.primary;
  const metaColor = isMe ? 'rgba(255,255,255,0.75)' : colors.text.muted;

  const timeString = new Date(message.created_at).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const bubbleContent = (
    <View
      style={[
        styles.bubble,
        {
          backgroundColor,
          borderColor: isMe ? 'transparent' : colors.border.subtle,
          borderTopLeftRadius: isMe ? radius.xl : radius.xs,
          borderTopRightRadius: isMe ? radius.xs : radius.xl,
          borderBottomLeftRadius: radius.xl,
          borderBottomRightRadius: radius.xl,
        },
      ]}
    >
      {message.reply_to_details && (
        <View
          style={[
            styles.replyBox,
            {
              backgroundColor: isMe
                ? 'rgba(255,255,255,0.14)'
                : colors.background.container,
              borderLeftColor: colors.brand.primary,
            },
          ]}
        >
          <AppText
            variant="label"
            weight="bold"
            color={isMe ? '#E6F9F0' : colors.brand.text}
            numberOfLines={1}
          >
            {message.reply_to_details.sender_name}
          </AppText>
          <AppText
            variant="caption"
            color={isMe ? 'rgba(255,255,255,0.85)' : colors.text.secondary}
            numberOfLines={1}
          >
            {message.reply_to_details.content}
          </AppText>
        </View>
      )}

      <AppText
        color={textColor}
        style={[
          styles.messageText,
          message.is_deleted && { fontStyle: 'italic', opacity: 0.75 },
        ]}
      >
        {message.is_deleted ? 'Message deleted' : message.content}
      </AppText>

      {message.reactions && message.reactions.length > 0 && (
        <View style={styles.reactionsRow}>
          {message.reactions.slice(0, 5).map((r) => (
            <View
              key={r.id}
              style={[
                styles.reactionPill,
                { backgroundColor: colors.background.surface },
              ]}
            >
              <AppText variant="label" style={{ fontSize: 11 }}>
                {r.reaction}
              </AppText>
            </View>
          ))}
        </View>
      )}

      <View style={styles.footer}>
        {message.is_edited && !message.is_deleted && (
          <AppText
            variant="label"
            color={metaColor}
            style={[styles.time, { marginRight: 5 }]}
          >
            edited
          </AppText>
        )}
        <AppText variant="label" color={metaColor} style={styles.time}>
          {timeString}
        </AppText>
        {isMe && (
          <View style={{ marginLeft: 4 }}>
            {message.is_read ? (
              <CheckCheck size={14} color={colors.brand.lime} />
            ) : (
              <Check size={14} color={metaColor} />
            )}
          </View>
        )}
      </View>
    </View>
  );

  return (
    <View style={[styles.container, { alignSelf }]}>
      {onLongPress ? (
        <TouchableOpacity
          activeOpacity={0.85}
          onLongPress={() => onLongPress(message)}
        >
          {bubbleContent}
        </TouchableOpacity>
      ) : (
        bubbleContent
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    maxWidth: '84%',
    marginBottom: 10,
  },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  replyBox: {
    borderLeftWidth: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 6,
  },
  messageText: {
    lineHeight: 20,
    fontSize: 14,
  },
  reactionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 6,
  },
  reactionPill: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 10,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginTop: 4,
  },
  time: {
    fontSize: 10,
  },
});
