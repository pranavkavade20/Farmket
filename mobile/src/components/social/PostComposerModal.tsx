import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
  Switch,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { useQuery } from '@tanstack/react-query';
import { AppText, AppButton, BottomSheet } from '../ui';
import { useTheme } from '../../context/ThemeContext';
import { useAuth } from '../../context/AuthContext';
import { useI18n } from '../../i18n/I18nContext';
import { createPost, updatePost, type Post } from '../../api/social';
import { fetchProducts } from '../../api/products';
import { normalizeApiError } from '../../api/client';
import { Image as ImageIcon, Sparkles, MapPin, Hash, X, Pin } from 'lucide-react-native';

interface PostComposerModalProps {
  visible: boolean;
  onClose: () => void;
  onSuccess: () => void;
  editingPost?: Post | null;
}

export const PostComposerModal: React.FC<PostComposerModalProps> = (props) => {
  const key = `${props.editingPost?.id ?? 'new'}-${props.visible ? 'open' : 'closed'}`;
  return <PostComposerModalInner key={key} {...props} />;
};

const PostComposerModalInner: React.FC<PostComposerModalProps> = ({
  visible,
  onClose,
  onSuccess,
  editingPost = null,
}) => {
  const { colors, radius } = useTheme();
  const { user } = useAuth();
  const { t } = useI18n();
  const isEditing = Boolean(editingPost);

  const [title, setTitle] = useState(editingPost?.title || '');
  const [description, setDescription] = useState(editingPost?.description || '');
  const [location, setLocation] = useState(editingPost?.location || '');
  const [hashtagsText, setHashtagsText] = useState(
    (editingPost?.hashtags || []).join(', ')
  );
  const [selectedProductId, setSelectedProductId] = useState<number | null>(
    editingPost?.product?.id ?? null
  );
  const [isPinned, setIsPinned] = useState(Boolean(editingPost?.is_pinned));
  const [pickedImage, setPickedImage] = useState<{
    uri: string;
    name?: string;
    type?: string;
  } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const { data: myProductsData } = useQuery({
    queryKey: ['farmer-products-select', user?.id],
    queryFn: () => fetchProducts({ farmer: user!.id }),
    enabled: visible && Boolean(user && user.user_type === 'farmer'),
  });

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      Alert.alert(
        t('posts.photoPermTitle'),
        t('posts.photoPermDesc')
      );
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.85,
    });

    if (!res.canceled && res.assets?.[0]) {
      const asset = res.assets[0];
      setPickedImage({
        uri: asset.uri,
        name: asset.fileName || 'farm-update.jpg',
        type: asset.mimeType || 'image/jpeg',
      });
    }
  };

  const parseHashtags = (): string[] =>
    hashtagsText
      .split(/[\s,]+/)
      .map((tag) => tag.replace(/^#/, '').trim())
      .filter(Boolean);

  const handlePost = async () => {
    if (!description.trim()) {
      Alert.alert(t('common.required'), t('posts.mobileContentRequired'));
      return;
    }

    setSubmitting(true);
    try {
      const hashtags = parseHashtags();
      if (isEditing && editingPost) {
        await updatePost(editingPost.id, {
          title: title.trim() || undefined,
          description: description.trim(),
          location: location.trim() || undefined,
          hashtags,
          product_id: selectedProductId,
          is_pinned: isPinned,
        });
        Alert.alert(t('posts.updatedMobileTitle'), t('posts.updatedMobileDesc'));
      } else {
        await createPost({
          title: title.trim() || undefined,
          description: description.trim(),
          location: location.trim() || undefined,
          hashtags,
          product_id: selectedProductId,
          is_pinned: isPinned,
          image: pickedImage,
        });
        Alert.alert(t('posts.publishedMobileTitle'), t('posts.publishedMobileDesc'));
      }
      onSuccess();
      onClose();
    } catch (err: unknown) {
      Alert.alert(
        t('auth.errorTitle'),
        normalizeApiError(err, t('posts.mobilePublishError'))
      );
    } finally {
      setSubmitting(false);
    }
  };

  const products = myProductsData?.results || [];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={
        isEditing
          ? t('posts.composerEditTitle')
          : t('posts.composerMobileCreateTitle')
      }
      subtitle={t('posts.composerMobileDesc')}
      headerLeft={<Sparkles size={19} color={colors.brand.primary} />}
      footer={
        <AppButton
          title={
            submitting
              ? t('posts.savingBtn')
              : isEditing
              ? t('common.saveChanges')
              : t('posts.publishUpdateBtn')
          }
          onPress={handlePost}
          loading={submitting}
          fullWidth
          size="lg"
        />
      }
    >
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 18 }}
      >
        <TextInput
          placeholder={t('posts.headlineOptionalPlaceholder')}
          placeholderTextColor={colors.text.muted}
          value={title}
          onChangeText={setTitle}
          style={[
            styles.inputField,
            {
              backgroundColor: colors.background.main,
              borderColor: colors.border.subtle,
              borderRadius: radius.input,
              color: colors.text.primary,
            },
          ]}
        />

        <TextInput
          placeholder={t('posts.storyMobilePlaceholder')}
          placeholderTextColor={colors.text.muted}
          value={description}
          onChangeText={setDescription}
          style={[
            styles.textArea,
            {
              backgroundColor: colors.background.main,
              borderColor: colors.border.subtle,
              borderRadius: radius.input,
              color: colors.text.primary,
            },
          ]}
          multiline
        />

        {!isEditing && (
          <View style={styles.mediaSection}>
            {pickedImage ? (
              <View style={styles.previewWrap}>
                <Image
                  source={{ uri: pickedImage.uri }}
                  style={[styles.previewImage, { borderRadius: radius.md }]}
                  contentFit="cover"
                />
                <TouchableOpacity
                  style={[
                    styles.removePhotoBtn,
                    { backgroundColor: colors.background.surface },
                  ]}
                  onPress={() => setPickedImage(null)}
                  accessibilityLabel={t('posts.removeMediaTitle')}
                >
                  <X size={16} color={colors.text.primary} />
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[
                  styles.addPhotoBtn,
                  {
                    borderColor: colors.border.subtle,
                    backgroundColor: colors.background.container,
                    borderRadius: radius.md,
                  },
                ]}
                onPress={handlePickImage}
                activeOpacity={0.75}
              >
                <ImageIcon size={18} color={colors.brand.text} />
                <AppText
                  variant="bodySmall"
                  weight="semibold"
                  color={colors.brand.text}
                  style={{ marginLeft: 8 }}
                >
                  {t('posts.attachFieldPhoto')}
                </AppText>
              </TouchableOpacity>
            )}
          </View>
        )}

        <View style={styles.rowInputs}>
          <View
            style={[
              styles.iconInput,
              {
                backgroundColor: colors.background.main,
                borderColor: colors.border.subtle,
                borderRadius: radius.input,
              },
            ]}
          >
            <MapPin size={16} color={colors.text.muted} />
            <TextInput
              placeholder={t('posts.locationPlaceholder')}
              placeholderTextColor={colors.text.muted}
              value={location}
              onChangeText={setLocation}
              style={[styles.innerInput, { color: colors.text.primary }]}
            />
          </View>

          <View
            style={[
              styles.iconInput,
              {
                backgroundColor: colors.background.main,
                borderColor: colors.border.subtle,
                borderRadius: radius.input,
              },
            ]}
          >
            <Hash size={16} color={colors.text.muted} />
            <TextInput
              placeholder={t('posts.hashtagsMobilePlaceholder')}
              placeholderTextColor={colors.text.muted}
              value={hashtagsText}
              onChangeText={setHashtagsText}
              style={[styles.innerInput, { color: colors.text.primary }]}
            />
          </View>
        </View>

        {products.length > 0 && (
          <View style={styles.sectionBlock}>
            <AppText
              variant="label"
              weight="bold"
              color={colors.text.secondary}
              style={{ marginBottom: 8 }}
            >
              {t('posts.tagProduceCaps')}
            </AppText>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={styles.productChips}>
                <TouchableOpacity
                  style={[
                    styles.prodChip,
                    {
                      borderRadius: radius.pill,
                      backgroundColor:
                        selectedProductId === null
                          ? colors.semantic.primaryContainer
                          : colors.background.container,
                      borderColor:
                        selectedProductId === null
                          ? colors.brand.primary
                          : colors.border.subtle,
                    },
                  ]}
                  onPress={() => setSelectedProductId(null)}
                >
                  <AppText variant="caption" weight="semibold">
                    {t('posts.noneOption')}
                  </AppText>
                </TouchableOpacity>

                {products.map((p) => {
                  const selected = selectedProductId === p.id;
                  return (
                    <TouchableOpacity
                      key={p.id}
                      style={[
                        styles.prodChip,
                        {
                          borderRadius: radius.pill,
                          backgroundColor: selected
                            ? colors.semantic.primaryContainer
                            : colors.background.container,
                          borderColor: selected
                            ? colors.brand.primary
                            : colors.border.subtle,
                        },
                      ]}
                      onPress={() => setSelectedProductId(p.id)}
                    >
                      <AppText
                        variant="caption"
                        weight="semibold"
                        color={
                          selected
                            ? colors.semantic.onPrimaryContainer
                            : colors.text.primary
                        }
                      >
                        {p.name}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        )}

        <View
          style={[
            styles.pinRow,
            { borderTopColor: colors.border.subtle },
          ]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
            <Pin size={16} color={colors.text.secondary} />
            <AppText variant="bodySmall" weight="semibold" style={{ marginLeft: 8 }}>
              {t('posts.pinMobileLabel')}
            </AppText>
          </View>
          <Switch
            value={isPinned}
            onValueChange={setIsPinned}
            trackColor={{
              false: colors.border.strong,
              true: colors.brand.primary,
            }}
            thumbColor="#FFFFFF"
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    maxHeight: 480,
  },
  inputField: {
    borderWidth: 1,
    paddingHorizontal: 14,
    height: 46,
    fontSize: 14,
    marginBottom: 10,
  },
  textArea: {
    borderWidth: 1,
    padding: 14,
    fontSize: 15,
    minHeight: 112,
    textAlignVertical: 'top',
    marginBottom: 12,
  },
  mediaSection: {
    marginBottom: 12,
  },
  addPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  previewWrap: {
    position: 'relative',
  },
  previewImage: {
    width: '100%',
    height: 150,
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  iconInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 44,
  },
  innerInput: {
    flex: 1,
    marginLeft: 6,
    fontSize: 13,
  },
  sectionBlock: {
    marginBottom: 14,
  },
  productChips: {
    flexDirection: 'row',
    gap: 8,
  },
  prodChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
  },
  pinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
  },
});
