import React, { useState } from 'react';
import type { ProductImage } from '@/types';
import { AppIcon, Badge, Card, IconButton } from '@/components/ui';
import { useI18n } from '@/i18n/I18nContext';
import { getUnitLabel } from '@/i18n/labels';
import { cn, formatCurrencyINR, formatDate, resolveMediaUrl } from '@/lib/utils';
import type { ProductUnitValue } from '../schemas/productSchemas';

export interface AddProductSummaryCardProps {
  isEditMode: boolean;
  name: string;
  categoryName: string;
  price: string;
  unit: ProductUnitValue;
  stockQuantity: string;
  minimumOrder: string;
  harvestDate: string;
  isOrganic: boolean;
  isAvailable: boolean;
  previewImageUrl: string | null;
  existingImages: ProductImage[];
  deletingImageId: number | null;
  onRequestDeleteImage: (image: ProductImage) => void;
}

const GalleryThumbnail: React.FC<{
  image: ProductImage;
  deleting: boolean;
  onRequestDelete: (image: ProductImage) => void;
}> = ({ image, deleting, onRequestDelete }) => {
  const { t } = useI18n();
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedSrc = resolveMediaUrl(image.image);
  const showImage = Boolean(resolvedSrc && failedSrc !== resolvedSrc);

  return (
    <div className="group relative aspect-square overflow-hidden rounded-[var(--radius-md)] border border-outline-variant bg-surface-container">
      {showImage && resolvedSrc ? (
        <img
          src={resolvedSrc}
          alt={
            image.is_primary
              ? t('productForm.primaryBadge', 'Primary')
              : t('productForm.removeGalleryAria', 'Gallery photo')
          }
          className="h-full w-full object-cover"
          onError={() => setFailedSrc(resolvedSrc)}
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center text-on-surface-variant">
          <AppIcon name="image" size="md" />
        </div>
      )}

      {image.is_primary ? (
        <span className="absolute left-1.5 top-1.5 rounded-[var(--radius-pill)] bg-primary px-2 py-0.5 type-label-small text-on-primary shadow-[var(--shadow-sm)]">
          {t('productForm.primaryBadge', 'Primary')}
        </span>
      ) : (
        <div className="absolute right-1.5 top-1.5">
          <IconButton
            icon="trash"
            label={t('productForm.removeGalleryAria', 'Remove gallery photo')}
            variant="filled"
            className="bg-error text-on-error enabled:hover:bg-error-hover enabled:active:bg-error before:hidden"
            disabled={deleting}
            onClick={() => onRequestDelete(image)}
          />
        </div>
      )}
    </div>
  );
};

export const AddProductSummaryCard: React.FC<AddProductSummaryCardProps> = ({
  isEditMode,
  name,
  categoryName,
  price,
  unit,
  stockQuantity,
  minimumOrder,
  harvestDate,
  isOrganic,
  isAvailable,
  previewImageUrl,
  existingImages,
  deletingImageId,
  onRequestDeleteImage,
}) => {
  const { t, locale } = useI18n();
  const [failedPreviewSrc, setFailedPreviewSrc] = useState<string | null>(null);
  const showPreview = Boolean(previewImageUrl && failedPreviewSrc !== previewImageUrl);

  const unitLabel = getUnitLabel(t, unit);
  const numericPrice = Number(price);
  const hasValidPrice = price.trim() !== '' && Number.isFinite(numericPrice) && numericPrice > 0;
  const numericStock = Number(stockQuantity);
  const hasValidStock = stockQuantity.trim() !== '' && Number.isInteger(numericStock) && numericStock >= 0;

  const checklist = [
    {
      key: 'title',
      label: t('productForm.checkTitleCat', 'Produce title & category set'),
      done: name.trim().length >= 3 && Boolean(categoryName),
    },
    {
      key: 'price',
      label: t('productForm.checkPriceStock', 'Price and stock quantity defined'),
      done: hasValidPrice && hasValidStock,
    },
    {
      key: 'photo',
      label: isEditMode
        ? t('productForm.checkPhotoEdit', 'Listing photo attached')
        : t('productForm.checkPhotoNew', 'Primary cover photo selected'),
      done: Boolean(previewImageUrl || existingImages.length > 0),
    },
  ];

  return (
    <div className="space-y-[var(--space-5)] min-[840px]:sticky min-[840px]:top-[var(--space-2)]">
      {/* Live Marketplace Card Preview */}
      <Card variant="outline" className="overflow-hidden bg-surface-container-lowest">
        <div className="border-b border-outline-variant bg-surface-container-low px-[var(--space-4)] py-[var(--space-3)] flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 type-label text-on-surface">
            <AppIcon name="eye" size="sm" className="text-primary" />
            <span>{t('productForm.livePreview', 'Live Listing Preview')}</span>
          </span>
          <Badge variant={isAvailable ? 'success' : 'neutral'} size="sm" dot>
            {isAvailable
              ? t('productForm.willPublishLive', 'Will Publish Live')
              : t('productForm.savedHidden', 'Saved Hidden')}
          </Badge>
        </div>

        <div className="aspect-[16/10] w-full overflow-hidden bg-surface-container relative">
          {showPreview && previewImageUrl ? (
            <img
              src={previewImageUrl}
              alt={name.trim() || t('productForm.titleFallback', 'Produce preview')}
              className="h-full w-full object-cover"
              onError={() => setFailedPreviewSrc(previewImageUrl)}
            />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-on-surface-variant p-4 text-center">
              <AppIcon name="camera" size="xl" />
              <p className="type-caption">
                {t('productForm.uploadPreviewHint', 'Upload a crisp photo to preview your card')}
              </p>
            </div>
          )}

          {isOrganic && (
            <div className="absolute left-3 top-3">
              <Badge variant="brand" size="sm" dot>
                {t('productForm.organicCertified', 'Organic Certified')}
              </Badge>
            </div>
          )}
        </div>

        <div className="p-[var(--space-4)] space-y-3">
          <div>
            <p className="type-overline text-on-surface-variant">
              {categoryName || t('productForm.categoryFallback', 'Produce Category')}
            </p>
            <h3 className="mt-0.5 type-title text-on-surface truncate">
              {name.trim() || t('productForm.titleFallback', 'Fresh Farm Produce Title')}
            </h3>
          </div>

          <div className="flex items-baseline justify-between gap-2 border-t border-outline-variant pt-3">
            <p className="type-headline text-primary tabular-nums">
              {hasValidPrice
                ? formatCurrencyINR(numericPrice, { maximumFractionDigits: 2, locale })
                : '₹—'}
              <span className="ml-1 type-body-small font-normal text-on-surface-variant">
                / {unitLabel}
              </span>
            </p>
            <span className="type-caption text-on-surface-variant tabular-nums">
              {hasValidStock
                ? t('productForm.availableShort', { qty: numericStock, unit: unitLabel })
                : t('productForm.stockPending', 'Stock pending')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 type-caption text-on-surface-variant">
            <span className="tabular-nums">
              {t('productForm.minOrderLine', { qty: minimumOrder || '1', unit: unitLabel })}
            </span>
            {harvestDate && (
              <span>
                {t('productForm.harvestLine', {
                  date: formatDate(harvestDate, undefined, locale),
                })}
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* Listing Readiness Checklist */}
      <Card variant="outline" className="p-[var(--space-4)] bg-surface-container-lowest">
        <h3 className="type-subtitle text-on-surface">
          {t('productForm.publishReadiness', 'Publish Readiness')}
        </h3>
        <ul className="mt-[var(--space-3)] space-y-2.5">
          {checklist.map((item) => (
            <li key={item.key} className="flex items-center gap-2.5 type-body-small">
              <AppIcon
                name={item.done ? 'check-circle' : 'circle'}
                size="sm"
                className={cn(item.done ? 'text-primary' : 'text-on-surface-variant')}
              />
              <span className={item.done ? 'text-on-surface font-medium' : 'text-on-surface-variant'}>
                {item.label}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      {/* Existing Saved Gallery (Edit Mode) */}
      {isEditMode && existingImages.length > 0 && (
        <Card variant="outline" className="p-[var(--space-4)] bg-surface-container-lowest">
          <div className="flex items-center justify-between gap-2">
            <h3 className="type-subtitle text-on-surface">
              {t('productForm.savedGallery', { count: existingImages.length })}
            </h3>
            <span className="type-caption text-on-surface-variant">
              {t('productForm.primaryKeptActive', 'Primary kept active')}
            </span>
          </div>
          <p className="mt-1 type-caption text-on-surface-variant">
            {t(
              'productForm.galleryHint',
              'Upload a new primary image on the left to replace the cover photo, or remove extra shots below.'
            )}
          </p>

          <div className="mt-[var(--space-3)] grid grid-cols-3 gap-2.5">
            {existingImages.map((image) => (
              <GalleryThumbnail
                key={image.id}
                image={image}
                deleting={deletingImageId === image.id}
                onRequestDelete={onRequestDeleteImage}
              />
            ))}
          </div>
        </Card>
      )}
    </div>
  );
};
