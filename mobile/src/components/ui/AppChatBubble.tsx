import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { Check, CheckCheck } from 'lucide-react-native';
import type { ChatMessage } from '../../api/chat';
import { useTheme } from '../../context/ThemeContext';
import { AppText } from './AppText';

interface AppChatBubbleProps {
  message: ChatMessage;
  isMe: boolean;
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
  onLongPress?: (message: ChatMessage) => void;
}

export const AppChatBubble: React.FC<AppChatBubbleProps> = ({
  message,
  isMe,
  isFirstInGroup = true,
  isLastInGroup = true,
  onLongPress,
}) => {
  const { colors, isDark, radius, shadows } = useTheme();
  const alignSelf = isMe ? 'flex-end' : 'flex-start';

  // Outgoing uses Farmket Mint (#E6F9F0) in Light mode and Forest (#075E45) in Dark mode
  const backgroundColor = isMe
    ? isDark
      ? colors.brand.deep
      : colors.brand.soft
    : colors.background.surface;

  const textColor = isMe
    ? isDark
      ? colors.text.primary
      : colors.text.primary
    : colors.text.primary;

  const metaColor = isMe && isDark ? colors.text.secondary : colors.text.muted;

  const bubbleBorderColor = isMe
    ? isDark
      ? 'transparent'
      : colors.semantic.primaryContainer
    : colors.border.subtle;

  const timeString = new Date(message.created_at).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  const hasReactions = Boolean(message.reactions && message.reactions.length > 0);
  const canInlineFooter =
    !message.reply_to_details && !message.content.includes('\n') && message.content.length <= 26;

  const radiusStyle = {
    borderTopLeftRadius: !isMe && isFirstInGroup ? 4 : radius.lg,
    borderTopRightRadius: isMe && isFirstInGroup ? 4 : radius.lg,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  };

  const metaRow = (
    <View style={[styles.footer, canInlineFooter && styles.footerInline]}>
      {message.is_edited && !message.is_deleted ? (
        <AppText variant="label" color={metaColor} style={styles.editedText}>
          Edited
        </AppText>
      ) : null}
      <AppText variant="label" color={metaColor} style={styles.time} tabularNums>
        {timeString}
      </AppText>
      {isMe && !message.is_deleted ? (
        <View style={styles.tickWrap}>
          {message.is_read ? (
            <CheckCheck size={14} color={colors.brand.sky} strokeWidth={2.4} />
          ) : (
            <Check size={14} color={metaColor} strokeWidth={2.2} />
          )}
        </View>
      ) : null}
    </View>
  );

  const bubbleContent = (
    <View style={styles.bubbleOuter}>
      <View
        style={[
          styles.bubble,
          shadows.xs,
          {
            backgroundColor,
            borderColor: bubbleBorderColor,
            ...radiusStyle,
          },
        ]}
      >
        {message.reply_to_details ? (
          <View
            style={[
              styles.replyBox,
              {
                backgroundColor: isMe
                  ? isDark
                    ? colors.background.elevated
                    : colors.background.surface
                  : colors.background.container,
                borderLeftColor: colors.brand.primary,
              },
            ]}
          >
            <AppText
              variant="label"
              weight="bold"
              color={colors.brand.text}
              numberOfLines={1}
            >
              {message.reply_to_details.sender_name}
            </AppText>
            <AppText
              variant="caption"
              color={colors.text.secondary}
              numberOfLines={2}
            >
              {message.reply_to_details.content}
            </AppText>
          </View>
        ) : null}

        {canInlineFooter ? (
          <View style={styles.inlineBodyRow}>
            <AppText
              color={textColor}
              style={[
                styles.messageText,
                message.is_deleted && styles.deletedText,
              ]}
            >
              {message.is_deleted ? 'This message was deleted' : message.content}
            </AppText>
            {metaRow}
          </View>
        ) : (
          <>
            <AppText
              color={textColor}
              style={[
                styles.messageText,
                message.is_deleted && styles.deletedText,
              ]}
            >
              {message.is_deleted ? 'This message was deleted' : message.content}
            </AppText>
            {metaRow}
          </>
        )}
      </View>

      {hasReactions ? (
        <View
          style={[
            styles.reactionsPillBar,
            shadows.xs,
            {
              alignSelf: isMe ? 'flex-end' : 'flex-start',
              backgroundColor: colors.background.surface,
              borderColor: colors.border.subtle,
              borderRadius: radius.full,
            },
          ]}
        >
          {message.reactions!.slice(0, 5).map((r) => (
            <AppText key={r.id} variant="label" style={styles.reactionEmoji}>
              {r.reaction}
            </AppText>
          ))}
          {message.reactions!.length > 1 ? (
            <AppText
              variant="label"
              color={colors.text.secondary}
              style={styles.reactionCount}
              tabularNums
            >
              {message.reactions!.length}
            </AppText>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <View
      style={[
        styles.container,
        {
          alignSelf,
          marginBottom: hasReactions ? 14 : isLastInGroup ? 8 : 3,
        },
      ]}
    >
      {onLongPress ? (
        <TouchableOpacity
          activeOpacity={0.86}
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
    maxWidth: '82%',
  },
  bubbleOuter: {
    position: 'relative',
  },
  bubble: {
    paddingHorizontal: 11,
    paddingTop: 7,
    paddingBottom: 6,
    borderWidth: 1,
    minWidth: 78,
  },
  replyBox: {
    borderLeftWidth: 3.5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 8,
    marginBottom: 5,
  },
  inlineBodyRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 8,
  },
  messageText: {
    lineHeight: 20,
    fontSize: 15,
  },
  deletedText: {
    fontStyle: 'italic',
    opacity: 0.72,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    marginTop: 2,
  },
  footerInline: {
    marginTop: 0,
    marginLeft: 'auto',
  },
  editedText: {
    fontSize: 10,
    letterSpacing: 0,
    marginRight: 4,
    fontStyle: 'italic',
  },
  time: {
    fontSize: 10.5,
    lineHeight: 13,
    letterSpacing: 0,
  },
  tickWrap: {
    marginLeft: 3,
  },
  reactionsPillBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1,
    marginTop: -8,
    marginHorizontal: 8,
  },
  reactionEmoji: {
    fontSize: 12,
    lineHeight: 15,
    letterSpacing: 0,
  },
  reactionCount: {
    fontSize: 10.5,
    lineHeight: 14,
    marginLeft: 2,
    letterSpacing: 0,
  },
});
