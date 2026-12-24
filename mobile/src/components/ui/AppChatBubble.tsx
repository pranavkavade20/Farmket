import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, TouchableOpacity, View } from 'react-native';
import { Image } from 'expo-image';
import {
  Check,
  CheckCheck,
  ExternalLink,
  FileText,
  Film,
  ImageOff,
  MapPin,
  Volume2,
} from 'lucide-react-native';
import {
  formatAttachmentSize,
  formatChatMessagePreview,
  type ChatMessage,
} from '../../api/chat';
import { useTheme } from '../../context/ThemeContext';
import { getIntlLocale, useI18n } from '../../i18n/I18nContext';
import { AppText } from './AppText';

interface AppChatBubbleProps {
  message: ChatMessage;
  isMe: boolean;
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
  onLongPress?: (message: ChatMessage) => void;
  onOpenImage?: (message: ChatMessage, resolvedUrl: string) => void;
  onOpenAttachment?: (message: ChatMessage) => Promise<void> | void;
  onRefreshAttachmentUrl?: (message: ChatMessage) => Promise<string | null>;
  openingAttachmentId?: number | null;
}

export const AppChatBubble: React.FC<AppChatBubbleProps> = ({
  message,
  isMe,
  isFirstInGroup = true,
  isLastInGroup = true,
  onLongPress,
  onOpenImage,
  onOpenAttachment,
  onRefreshAttachmentUrl,
  openingAttachmentId,
}) => {
  const { t, locale } = useI18n();
  const { colors, isDark, radius, shadows } = useTheme();
  const sourceKey = `${message.id}:${message.file_url ?? ''}`;
  const [mediaState, setMediaState] = useState<{
    key: string;
    overrideUrl: string | null;
    refreshTried: boolean;
    imageFailed: boolean;
  }>({
    key: sourceKey,
    overrideUrl: null,
    refreshTried: false,
    imageFailed: false,
  });

  const activeMediaState =
    mediaState.key === sourceKey
      ? mediaState
      : {
          key: sourceKey,
          overrideUrl: null,
          refreshTried: false,
          imageFailed: false,
        };

  const alignSelf = isMe ? 'flex-end' : 'flex-start';

  // Outgoing uses Farmket Mint (#E6F9F0) in Light mode and Forest (#075E45) in Dark mode
  const backgroundColor = isMe
    ? isDark
      ? colors.brand.deep
      : colors.brand.soft
    : colors.background.surface;

  const textColor = colors.text.primary;
  const metaColor = isMe && isDark ? colors.text.secondary : colors.text.muted;

  const bubbleBorderColor = isMe
    ? isDark
      ? 'transparent'
      : colors.semantic.primaryContainer
    : colors.border.subtle;

  const timeString = new Date(message.created_at).toLocaleTimeString(getIntlLocale(locale), {
    numberingSystem: 'latn',
    hour: 'numeric',
    minute: '2-digit',
  });

  const isDeleted = Boolean(message.is_deleted || message.deleted_for_everyone);
  const hasReactions = Boolean(message.reactions && message.reactions.length > 0);
  const isMediaMessage =
    !isDeleted &&
    ['image', 'video', 'audio', 'document', 'location'].includes(message.message_type);
  const canInlineFooter =
    !isMediaMessage &&
    !message.reply_to_details &&
    !message.content.includes('\n') &&
    message.content.length <= 26;

  const activeMediaUrl = activeMediaState.overrideUrl || message.file_url || null;
  const imageFailed = activeMediaState.imageFailed;
  const isOpeningThis = openingAttachmentId === message.id;

  const radiusStyle = {
    borderTopLeftRadius: !isMe && isFirstInGroup ? 4 : radius.lg,
    borderTopRightRadius: isMe && isFirstInGroup ? 4 : radius.lg,
    borderBottomLeftRadius: radius.lg,
    borderBottomRightRadius: radius.lg,
  };

  const handleImageLoadError = async () => {
    if (!activeMediaState.refreshTried && onRefreshAttachmentUrl) {
      setMediaState({
        ...activeMediaState,
        key: sourceKey,
        refreshTried: true,
      });
      const fresh = await onRefreshAttachmentUrl(message);
      if (fresh) {
        setMediaState({
          key: sourceKey,
          overrideUrl: fresh,
          refreshTried: true,
          imageFailed: false,
        });
        return;
      }
    }
    setMediaState({
      ...activeMediaState,
      key: sourceKey,
      refreshTried: true,
      imageFailed: true,
    });
  };

  const attachmentCardBg = isMe
    ? isDark
      ? colors.background.elevated
      : colors.background.surface
    : colors.background.container;

  const attachmentCardBorder = isMe ? colors.semantic.primaryContainer : colors.border.subtle;

  const renderMediaBlock = () => {
    if (isDeleted) return null;

    if (message.message_type === 'image') {
      if (!activeMediaUrl || imageFailed) {
        return (
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => {
              if (onOpenAttachment) {
                void onOpenAttachment(message);
              }
            }}
            onLongPress={onLongPress ? () => onLongPress(message) : undefined}
            accessibilityRole="button"
            accessibilityLabel={t('messages.retryImageAria')}
            style={[
              styles.attachmentCard,
              {
                backgroundColor: attachmentCardBg,
                borderColor: attachmentCardBorder,
                borderRadius: radius.media,
              },
            ]}
          >
            <View
              style={[
                styles.attachmentIconBox,
                {
                  backgroundColor: colors.status.warningMuted,
                  borderRadius: radius.sm,
                },
              ]}
            >
              <ImageOff size={18} color={colors.status.warningText} />
            </View>
            <View style={styles.attachmentMeta}>
              <AppText variant="label" weight="semibold" numberOfLines={1}>
                {t('messages.imageUnavailableShort')}
              </AppText>
              <AppText variant="caption" color={colors.text.muted} numberOfLines={1}>
                {message.file_name || t('messages.tapOpenBrowser')}
              </AppText>
            </View>
            {isOpeningThis ? (
              <ActivityIndicator size="small" color={colors.brand.primary} />
            ) : (
              <ExternalLink size={16} color={colors.text.muted} />
            )}
          </TouchableOpacity>
        );
      }

      return (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => onOpenImage?.(message, activeMediaUrl)}
          onLongPress={onLongPress ? () => onLongPress(message) : undefined}
          accessibilityRole="button"
          accessibilityLabel={
            message.file_name
              ? t('messages.viewImageNamedAria', { name: message.file_name })
              : t('messages.viewSharedImageAria')
          }
          style={[
            styles.imageWrap,
            {
              borderRadius: radius.media,
              backgroundColor: colors.background.container,
              borderColor: attachmentCardBorder,
            },
          ]}
        >
          <Image
            source={{ uri: activeMediaUrl }}
            style={styles.mediaImage}
            contentFit="cover"
            transition={150}
            onError={() => void handleImageLoadError()}
          />
        </TouchableOpacity>
      );
    }

    if (
      message.message_type === 'video' ||
      message.message_type === 'audio' ||
      message.message_type === 'document'
    ) {
      if (!activeMediaUrl) {
        return (
          <View
            style={[
              styles.attachmentCard,
              {
                backgroundColor: attachmentCardBg,
                borderColor: attachmentCardBorder,
                borderRadius: radius.media,
              },
            ]}
          >
            <AppText variant="caption" color={colors.text.muted}>
              {t('messages.attachmentUnavailable')}
            </AppText>
          </View>
        );
      }

      const iconNode =
        message.message_type === 'video' ? (
          <Film size={19} color={colors.semantic.onPrimaryContainer} />
        ) : message.message_type === 'audio' ? (
          <Volume2 size={19} color={colors.semantic.onPrimaryContainer} />
        ) : (
          <FileText size={19} color={colors.semantic.onPrimaryContainer} />
        );

      const defaultTitle =
        message.message_type === 'video'
          ? t('messages.videoAttachment')
          : message.message_type === 'audio'
          ? t('messages.voiceNote')
          : t('messages.documentAttachment');
      const sizeStr = formatAttachmentSize(message.file_size);
      const actionHint =
        message.message_type === 'video'
          ? t('messages.tapPlay')
          : message.message_type === 'audio'
          ? t('messages.tapListen')
          : t('messages.tapOpen');

      return (
        <TouchableOpacity
          activeOpacity={0.8}
          onPress={() => {
            if (onOpenAttachment) {
              void onOpenAttachment(message);
            }
          }}
          onLongPress={onLongPress ? () => onLongPress(message) : undefined}
          accessibilityRole="button"
          accessibilityLabel={t('messages.openAttachmentAria', {
            name: message.file_name || defaultTitle,
          })}
          style={[
            styles.attachmentCard,
            {
              backgroundColor: attachmentCardBg,
              borderColor: attachmentCardBorder,
              borderRadius: radius.media,
            },
          ]}
        >
          <View
            style={[
              styles.attachmentIconBox,
              {
                backgroundColor: colors.semantic.primaryContainer,
                borderRadius: radius.sm,
              },
            ]}
          >
            {iconNode}
          </View>
          <View style={styles.attachmentMeta}>
            <AppText variant="label" weight="semibold" numberOfLines={1}>
              {message.file_name || defaultTitle}
            </AppText>
            <AppText variant="caption" color={metaColor} numberOfLines={1} tabularNums>
              {sizeStr ? `${sizeStr} · ${actionHint}` : actionHint}
            </AppText>
          </View>
          {isOpeningThis ? (
            <ActivityIndicator size="small" color={colors.brand.primary} />
          ) : (
            <ExternalLink size={16} color={metaColor} />
          )}
        </TouchableOpacity>
      );
    }

    if (message.message_type === 'location') {
      return (
        <View
          style={[
            styles.attachmentCard,
            {
              backgroundColor: attachmentCardBg,
              borderColor: attachmentCardBorder,
              borderRadius: radius.media,
            },
          ]}
        >
          <View
            style={[
              styles.attachmentIconBox,
              {
                backgroundColor: colors.status.dangerMuted,
                borderRadius: radius.sm,
              },
            ]}
          >
            <MapPin size={18} color={colors.status.dangerText} />
          </View>
          <View style={styles.attachmentMeta}>
            <AppText variant="label" weight="semibold" numberOfLines={1}>
              {message.location_name || t('messages.sharedLocation')}
            </AppText>
            {message.latitude != null && message.longitude != null ? (
              <AppText variant="caption" color={metaColor} tabularNums numberOfLines={1}>
                {Number(message.latitude).toFixed(4)}, {Number(message.longitude).toFixed(4)}
              </AppText>
            ) : null}
          </View>
        </View>
      );
    }

    return null;
  };

  const metaRow = (
    <View style={[styles.footer, canInlineFooter && styles.footerInline]}>
      {message.is_edited && !isDeleted ? (
        <AppText variant="label" color={metaColor} style={styles.editedText}>
          {t('messages.editedCap')}
        </AppText>
      ) : null}
      <AppText variant="label" color={metaColor} style={styles.time} tabularNums>
        {timeString}
      </AppText>
      {isMe && !isDeleted ? (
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
              {formatChatMessagePreview(message.reply_to_details, t)}
            </AppText>
          </View>
        ) : null}

        {renderMediaBlock()}

        {canInlineFooter ? (
          <View style={styles.inlineBodyRow}>
            <AppText
              color={textColor}
              style={[
                styles.messageText,
                isDeleted && styles.deletedText,
              ]}
            >
              {isDeleted ? t('messages.deletedTombstone') : message.content}
            </AppText>
            {metaRow}
          </View>
        ) : (
          <>
            {isDeleted || message.content.trim().length > 0 || !isMediaMessage ? (
              <AppText
                color={textColor}
                style={[
                  styles.messageText,
                  isMediaMessage && !isDeleted && styles.captionSpacing,
                  isDeleted && styles.deletedText,
                ]}
              >
                {isDeleted ? t('messages.deletedTombstone') : message.content}
              </AppText>
            ) : null}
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
  captionSpacing: {
    marginTop: 6,
  },
  imageWrap: {
    overflow: 'hidden',
    borderWidth: 1,
    width: 230,
    height: 190,
  },
  mediaImage: {
    width: '100%',
    height: '100%',
  },
  attachmentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    minHeight: 52,
    minWidth: 210,
    borderWidth: 1,
  },
  attachmentIconBox: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachmentMeta: {
    flex: 1,
    gap: 2,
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
