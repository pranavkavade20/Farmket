import React, { useState, useEffect } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { useCreatePostMutation, useUpdatePostMutation } from '../api/socialApi';
import { productService } from '@/features/products/services/productService';
import { useAppSelector } from '@/app/hooks';
import type { Post, Product } from '@/types';
import {
  Button,
  Badge,
  Checkbox,
  Icon,
  IconButton,
  Input,
  Select,
  Textarea,
} from '@/components/ui';
import { MEDIA_BASE_URL } from '@/config/env';
import { cn } from '@/lib/utils/cn';
import { toast } from 'sonner';

interface PostComposerProps {
  onSuccess?: () => void;
  onClose?: () => void;
  existingPost?: Post; // For edit mode
}

const resolveMediaUrl = (url?: string) => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  return `${MEDIA_BASE_URL}${url}`;
};

export const PostComposer: React.FC<PostComposerProps> = ({
  onSuccess,
  onClose,
  existingPost,
}) => {
  const { user } = useAppSelector((state) => state.auth);
  const prefersReducedMotion = useReducedMotion();
  const [createPost, { isLoading: isCreating }] = useCreatePostMutation();
  const [updatePost, { isLoading: isUpdating }] = useUpdatePostMutation();
  const isLoading = isCreating || isUpdating;

  const [products, setProducts] = useState<Product[]>([]);

  // Pre-fill state if editing
  const [title, setTitle] = useState(existingPost?.title || '');
  const [description, setDescription] = useState(existingPost?.description || '');
  const [location, setLocation] = useState(existingPost?.location || '');
  const [productId, setProductId] = useState<number | string>(existingPost?.product?.id || '');
  const [isPinned, setIsPinned] = useState(existingPost?.is_pinned || false);
  const [hashtagInput, setHashtagInput] = useState('');
  const [hashtags, setHashtags] = useState<string[]>(existingPost?.hashtags || []);

  // New media files added by user
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<{ url: string; type: 'image' | 'video' }[]>([]);

  // Existing media tracking
  const [existingMedia, setExistingMedia] = useState<
    { id: number; file: string; type: string }[]
  >(existingPost?.media || []);
  const [mediaToDelete, setMediaToDelete] = useState<number[]>([]);

  // Fetch farmer products
  useEffect(() => {
    if (user?.id) {
      productService
        .getProducts({ farmer: user.id })
        .then((res) => setProducts(res.results || []))
        .catch((err) => console.error('Failed to load farmer products', err));
    }
  }, [user?.id]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        onClose();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      const filesArray = Array.from(e.target.files);
      setMediaFiles((prev) => [...prev, ...filesArray]);

      const newPreviews = filesArray.map((file) => ({
        url: URL.createObjectURL(file),
        type: (file.type.startsWith('video') ? 'video' : 'image') as 'image' | 'video',
      }));
      setPreviews((prev) => [...prev, ...newPreviews]);
    }
    e.target.value = '';
  };

  const removeNewFile = (index: number) => {
    if (previews[index]?.url) {
      URL.revokeObjectURL(previews[index].url);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!description.trim() && !title.trim() && mediaFiles.length === 0 && existingMedia.length === 0) {
      toast.error('Please enter a description or upload media before publishing.');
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

    // Append hashtags as JSON string to support full list updates and empty array clearing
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
        toast.success('Post updated successfully');
      } else {
        await createPost(formData).unwrap();
        toast.success('Harvest story published to community feed! 🎉');
      }
      onSuccess?.();
      onClose?.();
    } catch (err: unknown) {
      console.error('Failed to save post:', err);
      let errorMsg = 'Failed to publish post. Please check your network and try again.';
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
      ? `${user?.first_name || ''} ${user?.last_name || ''}`.trim()
      : 'Farmer';
  const farmerInitials = farmerName.charAt(0).toUpperCase();

  const selectedProduct = products.find((p) => String(p.id) === String(productId));

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={existingPost ? 'Edit Farm Update' : 'Publish Farm Story'}
      initial={prefersReducedMotion ? false : { opacity: 0, scale: 0.96, y: 12 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      exit={prefersReducedMotion ? undefined : { opacity: 0, scale: 0.96, y: 12 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.18, ease: 'easeOut' }}
      className="relative z-10 w-full max-w-2xl mx-auto bg-surface-container text-on-surface border border-outline-variant shadow-e3 rounded-t-[var(--radius-sheet)] min-[600px]:rounded-[var(--radius-dialog)] overflow-hidden max-h-[90dvh] flex flex-col"
    >
      {/* Mobile Bottom Sheet Drag Handle (<600px) */}
      <div
        aria-hidden="true"
        className="w-8 h-1 rounded-full bg-[color-mix(in_srgb,var(--color-on-surface-variant)_40%,transparent)] mx-auto mt-[var(--space-3)] shrink-0 min-[600px]:hidden"
      />

      {/* Header */}
      <div className="px-[var(--space-5)] min-[600px]:px-[var(--space-6)] pt-[var(--space-4)] pb-[var(--space-4)] border-b border-outline-variant flex justify-between items-center gap-[var(--space-3)] shrink-0">
        <div className="flex items-center gap-[var(--space-3)] min-w-0">
          <div
            className="h-10 w-10 rounded-[var(--radius-chip)] bg-primary-container text-on-primary-container flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <Icon name="auto_awesome" size="sm" />
          </div>
          <div className="min-w-0">
            <h2 className="[font:var(--type-title)] text-on-surface m-0 truncate">
              {existingPost ? 'Edit Farm Update' : 'Publish Farm Story'}
            </h2>
            <p className="[font:var(--type-caption)] text-on-surface-variant m-0 truncate">
              Share real-time crop milestones and harvest announcements
            </p>
          </div>
        </div>

        {onClose && (
          <IconButton
            icon="close"
            label="Close composer"
            onClick={onClose}
            className="-mr-2 shrink-0"
          />
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex flex-col flex-1 min-h-0 overflow-hidden"
      >
        <div className="p-[var(--space-5)] min-[600px]:p-[var(--space-6)] space-y-[var(--space-4)] overflow-y-auto custom-scrollbar flex-1 min-h-0">
        {/* Author Strip */}
        <div className="flex items-center gap-[var(--space-3)]">
          <div
            className="h-[var(--size-avatar)] w-[var(--size-avatar)] rounded-full bg-primary-container text-on-primary-container border border-outline-variant flex items-center justify-center [font:var(--type-label)] font-semibold shrink-0"
            aria-hidden="true"
          >
            {farmerInitials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-[var(--space-2)]">
              <span className="[font:var(--type-label)] text-on-surface">{farmerName}</span>
              <Badge
                variant="success"
                size="sm"
                icon={<Icon name="verified_user" className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                <span>Verified Producer</span>
              </Badge>
            </div>
            <p className="[font:var(--type-caption)] text-on-surface-variant m-0">
              Posting publicly to Farmket Community
            </p>
          </div>
        </div>

        {/* Title Input */}
        <Input
          label="Post Title"
          type="text"
          placeholder="Post Title (e.g. Fresh Organic Tomatoes Harvest This Week)"
          aria-label="Post Title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        {/* Description Textarea */}
        <Textarea
          label="Story & Harvest Details"
          placeholder="What are you harvesting or preparing on the farm today? Describe the yield, soil condition, or expected availability..."
          aria-label="Post Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={4}
        />

        {/* Hashtags Input & Chips */}
        <div className="space-y-[var(--space-2)]">
          <Input
            label="Hashtags"
            type="text"
            placeholder="Add hashtags (press Enter or comma, e.g. organic, wheat, farmfresh)"
            aria-label="Add hashtags"
            leftElement={<Icon name="sell" size="sm" />}
            value={hashtagInput}
            onChange={(e) => setHashtagInput(e.target.value)}
            onKeyDown={handleAddHashtag}
          />

          {hashtags.length > 0 && (
            <div className="flex flex-wrap gap-[var(--space-2)] pt-[var(--space-1)]">
              {hashtags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-[var(--space-1)] min-h-7 pl-[var(--space-3)] pr-[var(--space-2)] rounded-[var(--radius-chip)] bg-secondary-container text-on-secondary-container [font:var(--type-caption)] font-medium"
                >
                  <span>#{tag}</span>
                  <button
                    type="button"
                    onClick={() => removeHashtag(tag)}
                    className="inline-grid place-items-center h-5 w-5 rounded-full hover:text-error state focus-ring cursor-pointer"
                    aria-label={`Remove tag ${tag}`}
                  >
                    <Icon name="close" className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Media Preview Tray */}
        {(existingMedia.length > 0 || previews.length > 0) && (
          <div className="space-y-[var(--space-2)] pt-[var(--space-1)]">
            <span className="[font:var(--type-caption)] font-medium text-on-surface-variant uppercase tracking-wider">
              Attached Media ({existingMedia.length + previews.length})
            </span>

            <div className="flex gap-[var(--space-3)] overflow-x-auto pb-[var(--space-2)] custom-scrollbar">
              {/* Existing Media */}
              {existingMedia.map((media) => (
                <div
                  key={`existing-${media.id}`}
                  className="relative w-24 h-24 shrink-0 rounded-[var(--radius-media)] overflow-hidden group border border-outline-variant bg-surface"
                >
                  {media.type === 'video' ? (
                    <video src={resolveMediaUrl(media.file)} className="w-full h-full object-cover" />
                  ) : (
                    <img
                      src={resolveMediaUrl(media.file)}
                      alt="preview"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute top-1.5 right-1.5 z-10">
                    <button
                      type="button"
                      onClick={() => removeExistingFile(media.id)}
                      className="relative h-7 w-7 rounded-full bg-surface/90 text-on-surface hover:bg-error hover:text-on-error border border-outline-variant shadow-e1 grid place-items-center state focus-ring cursor-pointer"
                      title="Remove media"
                      aria-label="Remove attached media"
                    >
                      <Icon name="close" className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}

              {/* Newly Staged Previews */}
              {previews.map((preview, i) => (
                <div
                  key={`new-${i}`}
                  className="relative w-24 h-24 shrink-0 rounded-[var(--radius-media)] overflow-hidden group border border-outline-variant bg-surface"
                >
                  {preview.type === 'video' ? (
                    <video src={preview.url} className="w-full h-full object-cover" />
                  ) : (
                    <img
                      src={preview.url}
                      alt="preview"
                      className="w-full h-full object-cover"
                    />
                  )}
                  <div className="absolute top-1.5 right-1.5 z-10">
                    <button
                      type="button"
                      onClick={() => removeNewFile(i)}
                      className="relative h-7 w-7 rounded-full bg-surface/90 text-on-surface hover:bg-error hover:text-on-error border border-outline-variant shadow-e1 grid place-items-center state focus-ring cursor-pointer"
                      title="Remove media"
                      aria-label="Remove attached media"
                    >
                      <Icon name="close" className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Pin Produce & Location Settings Box */}
        <div className="bg-surface rounded-[var(--radius-panel)] p-[var(--space-4)] min-[600px]:p-[var(--space-5)] space-y-[var(--space-4)] border border-outline-variant">
          <div className="flex flex-wrap items-center justify-between gap-[var(--space-2)]">
            <span className="[font:var(--type-caption)] font-medium text-on-surface uppercase tracking-wider flex items-center gap-1.5">
              <Icon name="inventory_2" size="sm" className="text-primary" aria-hidden="true" />
              <span>Link Harvest Produce (Optional)</span>
            </span>
            {selectedProduct && (
              <Badge variant="brand" size="sm" autoIcon={false}>
                ₹{selectedProduct.price} / {selectedProduct.unit || 'kg'}
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-[var(--space-3)]">
            {/* Product Selector */}
            <Select
              label="Harvest Produce"
              aria-label="Link Harvest Produce"
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              options={[
                { label: 'Select produce from your farm...', value: '' },
                ...products.map((prod) => ({
                  label: `${prod.name} (₹${prod.price}/${prod.unit || 'kg'})`,
                  value: prod.id,
                })),
              ]}
            />

            {/* Farm Location */}
            <Input
              label="Farm Location"
              type="text"
              placeholder="Farm Location (e.g. Pune, MH)"
              aria-label="Farm Location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              leftElement={<Icon name="location_on" size="sm" />}
            />
          </div>

          {/* Pinned to Top Switch */}
          <Checkbox
            checked={isPinned}
            onChange={setIsPinned}
            label={
              <span className="inline-flex items-center gap-1.5">
                <Icon
                  name="push_pin"
                  filled={isPinned}
                  className={cn(
                    'w-3.5 h-3.5 shrink-0',
                    isPinned ? 'text-primary rotate-45' : 'text-on-surface-variant'
                  )}
                  aria-hidden="true"
                />
                <span>Pin this announcement to top of your profile</span>
              </span>
            }
          />
        </div>
        </div>

        {/* Footer Actions */}
        <div className="px-[var(--space-5)] min-[600px]:px-[var(--space-6)] py-[var(--space-4)] border-t border-outline-variant bg-surface-container flex flex-wrap items-center justify-between gap-[var(--space-3)] shrink-0">
          {/* Media Attach Triggers */}
          <div className="flex items-center gap-[var(--space-2)]">
            <label
              className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] border border-outline-variant bg-surface text-primary hover:border-outline [font:var(--type-label)] state focus-within:outline-[var(--focus-ring)] touch-target cursor-pointer"
              title="Add Photos"
            >
              <Icon name="image" size="sm" aria-hidden="true" />
              <span className="hidden min-[600px]:inline">Add Photo</span>
              <input
                type="file"
                multiple
                accept="image/*"
                aria-label="Upload photos"
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>

            <label
              className="relative inline-flex items-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-3)] rounded-[var(--radius-button)] border border-outline-variant bg-surface text-on-surface hover:border-outline [font:var(--type-label)] state focus-within:outline-[var(--focus-ring)] touch-target cursor-pointer"
              title="Add Video"
            >
              <Icon name="videocam" size="sm" className="text-primary" aria-hidden="true" />
              <span className="hidden min-[600px]:inline">Add Video</span>
              <input
                type="file"
                multiple
                accept="video/*"
                aria-label="Upload videos"
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>
          </div>

          {/* Submit Button */}
          <div className="flex items-center gap-[var(--space-2)] ml-auto">
            {onClose && (
              <Button type="button" variant="text" size="sm" onClick={onClose}>
                Cancel
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={isLoading || (!description.trim() && !title.trim())}
              isLoading={isLoading}
              leftIcon={!isLoading ? <Icon name="check" size="sm" /> : undefined}
            >
              {existingPost ? 'Save Changes' : 'Publish Story'}
            </Button>
          </div>
        </div>
      </form>
    </motion.div>
  );
};
