import React, { useState, useEffect, useRef } from 'react';
import { useCreatePostMutation, useUpdatePostMutation } from '../api/socialApi';
import { productService } from '@/features/products/services/productService';
import { useAppSelector } from '@/app/hooks';
import type { Post, Product } from '@/types';
import {
  AppIcon,
  Avatar,
  Badge,
  Button,
  Checkbox,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { cn } from '@/lib/utils/cn';
import { formatCurrencyINR, parseNumericValue } from '@/lib/utils/format';
import { resolveMediaUrl } from '@/lib/utils/media';
import { toast } from 'sonner';
import {
  PostComposerMediaSection,
  type ExistingMediaItem,
  type StagedMediaPreview,
} from './PostComposerMediaSection';

interface PostComposerProps {
  isOpen?: boolean;
  onSuccess?: () => void;
  onClose?: () => void;
  existingPost?: Post;
}

interface PostComposerFormProps {
  onSuccess?: () => void;
  onClose?: () => void;
  existingPost?: Post;
}

export const PostComposer: React.FC<PostComposerProps> = ({
  isOpen = true,
  onSuccess,
  onClose,
  existingPost,
}) => {
  const { t } = useI18n();
  const handleClose = () => {
    onClose?.();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      size="lg"
      ariaLabel={existingPost ? t('posts.composerEditTitle') : t('posts.composerCreateTitle')}
      className="bg-surface-container text-on-surface"
      headerClassName="bg-surface-container"
      bodyClassName="p-0 flex flex-col min-h-0 overflow-hidden"
      header={
        <div className="flex items-center gap-[var(--space-3)] min-w-0">
          <div
            className="h-10 w-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <AppIcon name="leaf" size="nav" />
          </div>
          <div className="min-w-0">
            <h2 className="type-title text-on-surface m-0 truncate">
              {existingPost ? t('posts.composerEditTitle') : t('posts.composerCreateTitle')}
            </h2>
            <p className="type-caption text-on-surface-variant m-0 truncate">
              {t('posts.composerDesc')}
            </p>
          </div>
        </div>
      }
    >
      {isOpen && (
        <PostComposerForm
          key={existingPost?.id ?? 'new'}
          existingPost={existingPost}
          onClose={handleClose}
          onSuccess={onSuccess}
        />
      )}
    </Modal>
  );
};

const PostComposerForm: React.FC<PostComposerFormProps> = ({
  onSuccess,
  onClose,
  existingPost,
}) => {
  const { t, locale } = useI18n();
  const { user } = useAppSelector((state) => state.auth);
  const [createPost, { isLoading: isCreating }] = useCreatePostMutation();
  const [updatePost, { isLoading: isUpdating }] = useUpdatePostMutation();
  const isLoading = isCreating || isUpdating;

  const [products, setProducts] = useState<Product[]>([]);

  const [title, setTitle] = useState(existingPost?.title || '');
  const [description, setDescription] = useState(existingPost?.description || '');
  const [location, setLocation] = useState(existingPost?.location || '');
  const [productId, setProductId] = useState<number | string>(
    existingPost?.product?.id || ''
  );
  const [isPinned, setIsPinned] = useState(existingPost?.is_pinned || false);
  const [hashtagInput, setHashtagInput] = useState('');
  const [hashtags, setHashtags] = useState<string[]>(existingPost?.hashtags || []);

  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<StagedMediaPreview[]>([]);
  const previewUrlsRef = useRef<string[]>([]);

  const [existingMedia, setExistingMedia] = useState<ExistingMediaItem[]>(
    existingPost?.media || []
  );
  const [mediaToDelete, setMediaToDelete] = useState<number[]>([]);

  useEffect(() => {
    if (!user?.id) return;
    let active = true;
    productService
      .getProducts({ farmer: user.id })
      .then((res) => {
        if (active) setProducts(res.results || []);
      })
      .catch(() => {
        /* non-blocking: farmer can still publish story without linked product */
      });
    return () => {
      active = false;
    };
  }, [user?.id]);

  // Revoke any remaining staged object URLs on unmount to avoid memory leaks
  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      previewUrlsRef.current = [];
    };
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setMediaFiles((prev) => [...prev, ...filesArray]);

      const newPreviews: StagedMediaPreview[] = filesArray.map((file) => {
        const url = URL.createObjectURL(file);
        previewUrlsRef.current.push(url);
        return {
          url,
          type: file.type.startsWith('video') ? 'video' : 'image',
        };
      });
      setPreviews((prev) => [...prev, ...newPreviews]);
    }
    e.target.value = '';
  };

  const removeNewFile = (index: number) => {
    const targetUrl = previews[index]?.url;
    if (targetUrl) {
      URL.revokeObjectURL(targetUrl);
      previewUrlsRef.current = previewUrlsRef.current.filter((u) => u !== targetUrl);
    }
    setMediaFiles((prev) => prev.filter((_, i) => i !== index));
    setPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const removeExistingFile = (mediaId: number) => {
    setExistingMedia((prev) => prev.filter((m) => m.id !== mediaId));
    setMediaToDelete((prev) => [...prev, mediaId]);
  };

  const handleAddHashtag = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      const cleaned = hashtagInput.trim().replace(/^#/, '').toLowerCase();
      if (cleaned && !hashtags.includes(cleaned)) {
        setHashtags((prev) => [...prev, cleaned]);
      }
      setHashtagInput('');
    }
  };

  const removeHashtag = (tagToRemove: string) => {
    setHashtags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const hasContent =
    Boolean(description.trim()) ||
    Boolean(title.trim()) ||
    mediaFiles.length > 0 ||
    existingMedia.length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hasContent) {
      toast.error(t('posts.contentRequiredToast'));
      return;
    }

    const formData = new FormData();
    formData.append('title', title.trim());
    formData.append('description', description.trim());
    formData.append('location', location.trim());
    formData.append('is_pinned', String(isPinned));

    if (productId) {
      formData.append('product_id', String(productId));
    } else if (existingPost && !productId) {
      formData.append('product_id', '');
    }

    formData.append('hashtags', JSON.stringify(hashtags));
    if (hashtags.length > 0) {
      hashtags.forEach((tag, idx) => {
        formData.append(`hashtags[${idx}]`, tag);
      });
    }

    mediaFiles.forEach((file, index) => {
      formData.append(`media_${index}`, file);
    });

    if (existingPost && mediaToDelete.length > 0) {
      formData.append('media_to_delete', mediaToDelete.join(','));
    }

    try {
      if (existingPost) {
        await updatePost({ id: existingPost.id, data: formData }).unwrap();
        toast.success(t('posts.updatedToast'));
      } else {
        await createPost(formData).unwrap();
        toast.success(t('posts.publishedToast'));
      }
      onSuccess?.();
      onClose?.();
    } catch (err: unknown) {
      let errorMsg = t('posts.publishError');
      if (err && typeof err === 'object') {
        const errorObj = err as {
          data?: Record<string, unknown>;
          message?: unknown;
        };
        const data = errorObj.data;
        if (data && typeof data === 'object') {
          if (typeof data.error === 'string') {
            errorMsg = data.error;
          } else if (typeof data.detail === 'string') {
            errorMsg = data.detail;
          } else if (typeof data.error === 'object' && data.error !== null) {
            errorMsg = Object.entries(data.error as Record<string, unknown>)
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
              .join(' | ');
          } else {
            errorMsg = Object.entries(data)
              .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
              .join(' | ');
          }
        } else if (errorObj.message) {
          errorMsg = String(errorObj.message);
        }
      }
      toast.error(errorMsg);
    }
  };

  const farmerName =
    user?.first_name || user?.username
      ? `${user?.first_name || ''} ${user?.last_name || ''}`.trim() ||
        user?.username ||
        t('roles.farmer')
      : t('roles.farmer');
  const farmerInitials = farmerName.charAt(0).toUpperCase();
  const farmerAvatarUrl = resolveMediaUrl(user?.profile_picture);
  const selectedProduct = products.find((p) => String(p.id) === String(productId));

  return (
    <form
      onSubmit={handleSubmit}
      className="flex flex-col flex-1 min-h-0 overflow-hidden"
    >
      <div className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)] space-y-[var(--space-4)] overflow-y-auto custom-scrollbar flex-1 min-h-0">
        {/* Author Strip */}
        <div className="flex items-center gap-[var(--space-3)]">
          <Avatar
            src={farmerAvatarUrl ?? undefined}
            alt={farmerName}
            fallback={farmerInitials}
            size="md"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              <span className="type-label text-on-surface">{farmerName}</span>
              {user?.is_farmer_verified && (
                <Badge
                  variant="success"
                  size="sm"
                  icon={<AppIcon name="shield-check" size="xs" />}
                >
                  <span>{t('socialFeed.verifiedProducer')}</span>
                </Badge>
              )}
            </div>
            <p className="type-caption text-on-surface-variant m-0">
              {t('posts.postingPublicly')}
            </p>
          </div>
        </div>

        {/* Title Input */}
        <Input
          label={t('posts.postTitleLabel')}
          type="text"
          placeholder={t('posts.postTitlePlaceholder')}
          aria-label={t('posts.postTitleLabel')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        {/* Description Textarea */}
        <Textarea
          label={t('posts.storyDetailsLabel')}
          placeholder={t('posts.storyDetailsPlaceholder')}
          aria-label={t('posts.storyDetailsLabel')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
        />

        {/* Hashtags Input & Chips */}
        <div className="space-y-[var(--space-2)]">
          <Input
            label={t('posts.hashtagsLabel')}
            type="text"
            placeholder={t('posts.hashtagsPlaceholder')}
            aria-label={t('posts.hashtagsLabel')}
            leftElement={<AppIcon name="tag" size="sm" />}
            value={hashtagInput}
            onChange={(e) => setHashtagInput(e.target.value)}
            onKeyDown={handleAddHashtag}
          />

          {hashtags.length > 0 && (
            <div className="flex flex-wrap gap-[var(--space-2)] pt-[var(--space-1)]">
              {hashtags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-[var(--space-1)] min-h-7 pl-[var(--space-3)] pr-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container type-caption font-medium"
                >
                  <span>#{tag}</span>
                  <button
                    type="button"
                    onClick={() => removeHashtag(tag)}
                    className="inline-grid place-items-center h-5 w-5 rounded-full hover:text-error state focus-ring cursor-pointer"
                    aria-label={t('posts.removeTagAria', { tag })}
                  >
                    <AppIcon name="close" size="xs" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Media Preview Tray */}
        <PostComposerMediaSection
          existingMedia={existingMedia}
          previews={previews}
          onRemoveExisting={removeExistingFile}
          onRemoveNew={removeNewFile}
        />

        {/* Pin Produce & Location Settings Box */}
        <div className="bg-surface rounded-[var(--radius-panel)] p-[var(--space-4)] min-[600px]:p-[var(--space-5)] space-y-[var(--space-4)] border border-outline-variant">
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
            <span className="type-caption font-medium text-on-surface uppercase tracking-wider flex items-center gap-1.5">
              <AppIcon name="package" size="sm" className="text-primary" />
              <span>{t('posts.linkProduceHeading')}</span>
            </span>
            {selectedProduct && (
              <Badge variant="brand" size="sm" autoIcon={false} className="tabular-nums">
                {formatCurrencyINR(parseNumericValue(selectedProduct.price), { locale })} /{' '}
                {getUnitLabel(t, selectedProduct.unit || 'kg')}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-3)]">
            <Select
              label={t('posts.harvestProduceLabel')}
              aria-label={t('posts.linkProduceAria')}
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              options={[
                { label: t('posts.selectProduceOption'), value: '' },
                ...products.map((prod) => ({
                  label: `${prod.name} (${formatCurrencyINR(parseNumericValue(prod.price), { locale })}/${getUnitLabel(t, prod.unit || 'kg')})`,
                  value: prod.id,
                })),
              ]}
            />

            <Input
              label={t('posts.farmLocationLabel')}
              type="text"
              placeholder={t('posts.farmLocationPlaceholder')}
              aria-label={t('posts.farmLocationLabel')}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              leftElement={<AppIcon name="map-pin" size="sm" />}
            />
          </div>

          <Checkbox
            checked={isPinned}
            onChange={setIsPinned}
            label={
              <span className="inline-flex items-center gap-1.5">
                <AppIcon
                  name="pin"
                  active={isPinned}
                  size="xs"
                  className={cn(
                    'shrink-0',
                    isPinned ? 'text-primary rotate-45' : 'text-on-surface-variant'
                  )}
                />
                <span>{t('posts.pinCheckbox')}</span>
              </span>
            }
          />
        </div>
      </div>

      {/* Footer Actions */}
      <div className="px-[var(--space-5)] min-[600px]:px-[var(--space-6)] py-[var(--space-4)] border-t border-outline-variant bg-surface-container flex flex-wrap items-center justify-between gap-[var(--space-3)] shrink-0">
        <div className="flex items-center gap-[var(--space-2)]">
          <label
            className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] border border-outline-variant bg-surface text-primary hover:border-outline type-label state focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-1 touch-target cursor-pointer"
            title={t('posts.addPhotosTitle')}
          >
            <AppIcon name="image" size="sm" />
            <span className="hidden min-[600px]:inline">{t('posts.addPhoto')}</span>
            <input
              type="file"
              multiple
              accept="image/*"
              aria-label={t('posts.uploadPhotosAria')}
              className="sr-only"
              onChange={handleFileChange}
            />
          </label>

          <label
            className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] border border-outline-variant bg-surface text-on-surface hover:border-outline type-label state focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-1 touch-target cursor-pointer"
            title={t('posts.addVideo')}
          >
            <AppIcon name="video" size="sm" className="text-primary" />
            <span className="hidden min-[600px]:inline">{t('posts.addVideo')}</span>
            <input
              type="file"
              multiple
              accept="video/*"
              aria-label={t('posts.uploadVideosAria')}
              className="sr-only"
              onChange={handleFileChange}
            />
          </label>
        </div>

        <div className="flex items-center gap-[var(--space-2)] ml-auto">
          {onClose && (
            <Button type="button" variant="ghost" size="sm" onClick={onClose}>
              {t('common.cancel')}
            </Button>
          )}
          <Button
            type="submit"
            variant="primary"
            size="sm"
            disabled={isLoading || !hasContent}
            isLoading={isLoading}
            leftIcon={!isLoading ? <AppIcon name="check" size="sm" /> : undefined}
          >
            {existingPost ? t('common.saveChanges') : t('posts.publishStoryBtn')}
          </Button>
        </div>
      </div>
    </form>
  );
};
