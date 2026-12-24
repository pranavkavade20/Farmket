import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { AppText, Avatar, BottomSheet } from '../ui';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { fetchComments, addComment } from '../../api/social';
import { normalizeApiError } from '../../api/client';
import { formatDate } from '../../utils/format';
import { Send, MessageSquare } from 'lucide-react-native';

interface CommentsModalProps {
  visible: boolean;
  onClose: () => void;
  postId: number;
}

export const CommentsModal: React.FC<CommentsModalProps> = ({
  visible,
  onClose,
  postId,
}) => {
  const { colors, radius } = useTheme();
  const { user } = useAuth();
  const { t, locale } = useI18n();
  const queryClient = useQueryClient();
  const [content, setContent] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { data: comments = [], isLoading, refetch } = useQuery({
    queryKey: ['comments', postId],
    queryFn: () => fetchComments(postId),
    enabled: visible && Boolean(postId),
  });

  const handleSend = async () => {
    if (!user) {
      Alert.alert(t('common.signInRequired'), t('comments.signInToCommentMobile'));
      return;
    }
    if (!content.trim()) return;
    setSubmitting(true);
    try {
      await addComment(postId, content.trim());
      setContent('');
      refetch();
      queryClient.invalidateQueries({ queryKey: ['feed'] });
      queryClient.invalidateQueries({ queryKey: ['my-posts'] });
    } catch (err: unknown) {
      Alert.alert(
        t('comments.failedTitle'),
        normalizeApiError(err, t('comments.mobileAddError'))
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('comments.titleCount', { count: comments.length })}
      headerLeft={<MessageSquare size={18} color={colors.brand.primary} />}
      footer={
        <View style={styles.inputBar}>
          <TextInput
            placeholder={
              user
                ? t('comments.addPlaceholder')
                : t('comments.signInPlaceholder')
            }
            placeholderTextColor={colors.text.muted}
            value={content}
            onChangeText={setContent}
            editable={Boolean(user)}
            style={[
              styles.textInput,
              {
                backgroundColor: colors.background.main,
                borderColor: colors.border.subtle,
                borderRadius: radius.pill,
                color: colors.text.primary,
              },
            ]}
            multiline
          />
          <TouchableOpacity
            onPress={handleSend}
            disabled={!content.trim() || submitting || !user}
            style={[
              styles.sendBtn,
              {
                backgroundColor:
                  !content.trim() || submitting || !user
                    ? colors.border.subtle
                    : colors.brand.primary,
              },
            ]}
            accessibilityLabel={t('comments.sendAria')}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.text.onPrimary} />
            ) : (
              <Send
                size={18}
                color={
                  !content.trim() || !user
                    ? colors.text.muted
                    : colors.text.onPrimary
                }
              />
            )}
          </TouchableOpacity>
        </View>
      }
    >
      <View style={styles.listWrap}>
        {isLoading ? (
          <View style={styles.centerContent}>
            <ActivityIndicator size="large" color={colors.brand.primary} />
          </View>
        ) : comments.length === 0 ? (
          <View style={styles.centerContent}>
            <AppText color={colors.text.muted}>
              {t('comments.mobileEmpty')}
            </AppText>
          </View>
        ) : (
          <FlatList
            data={comments}
            keyExtractor={(item) => item.id.toString()}
            contentContainerStyle={styles.listContent}
            renderItem={({ item }) => {
              const authorName = item.user.first_name
                ? `${item.user.first_name} ${item.user.last_name || ''}`.trim()
                : item.user.username;
              return (
                <View style={styles.commentItem}>
                  <Avatar
                    src={item.user.profile_picture}
                    name={authorName}
                    size={36}
                    style={{ marginRight: 10 }}
                  />
                  <View
                    style={[
                      styles.commentBody,
                      {
                        backgroundColor: colors.background.container,
                        borderRadius: radius.lg,
                      },
                    ]}
                  >
                    <View style={styles.commentHeader}>
                      <AppText variant="caption" weight="bold">
                        {authorName}
                      </AppText>
                      <AppText variant="label" color={colors.text.muted}>
                        {formatDate(item.created_at, locale)}
                      </AppText>
                    </View>
                    <AppText
                      variant="bodySmall"
                      color={colors.text.primary}
                      style={{ marginTop: 3, lineHeight: 18 }}
                    >
                      {item.content}
                    </AppText>
                  </View>
                </View>
              );
            }}
          />
        )}
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  listWrap: {
    height: 360,
  },
  centerContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  listContent: {
    padding: 20,
    gap: 12,
  },
  commentItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  commentBody: {
    flex: 1,
    padding: 12,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    maxHeight: 84,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
});
