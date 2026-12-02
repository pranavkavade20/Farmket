import React, { useMemo, useState } from 'react';
import { Badge, Icon } from '@/components/ui';
import type { Product } from '@/types';
import { ProductStatusBadge } from '@/features/products/components/ProductStatusBadge';
import { cn } from '@/lib/utils/cn';
import { resolveMediaUrl } from '@/lib/utils/media';

export interface ProductGalleryProps {
  product: Product;
}

export const ProductGallery: React.FC<ProductGalleryProps> = ({ product }) => {
  const [activeImage, setActiveImage] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Record<string, boolean>>({});

  const images = useMemo(
    () =>
      (product.images || [])
        .map((img) => resolveMediaUrl(img.image))
        .filter((url): url is string => Boolean(url)),
    [product.images]
  );

  const safeIndex = Math.min(activeImage, Math.max(0, images.length - 1));
  const currentUrl = images[safeIndex] || null;
  const hasCurrentImage = Boolean(currentUrl && !failedUrls[currentUrl]);

  return (
    <div className="space-y-[var(--space-4)] min-w-0">
      <div className="aspect-[4/3] min-[600px]:aspect-square rounded-[var(--radius-card)] overflow-hidden bg-surface-container border border-outline-variant relative flex items-center justify-center">
        {hasCurrentImage && currentUrl ? (
          <img
            src={currentUrl}
            alt={product.name}
            onError={() =>
              setFailedUrls((prev) => ({ ...prev, [currentUrl]: true }))
            }
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-on-surface-variant p-[var(--space-8)]">
            <Icon name="eco" className="w-16 h-16" />
            <span className="type-caption mt-[var(--space-2)]">Farm Harvest</span>
          </div>
        )}

        {/* Overlay Badges */}
        <div className="absolute top-[var(--space-4)] left-[var(--space-4)] flex flex-col items-start gap-[var(--space-2)] z-10">
          <ProductStatusBadge product={product} />
          {product.is_organic && (
            <Badge variant="brand" size="sm" icon={<Icon name="eco" size="sm" />}>
              Organic Produce
            </Badge>
          )}
        </div>
      </div>

      {/* Thumbnails Row */}
      {images.length > 1 && (
        <div className="flex gap-[var(--space-3)] overflow-x-auto pb-[var(--space-2)] custom-scrollbar">
          {images.map((img, idx) => {
            const isSelected = safeIndex === idx;
            return (
              <button
                key={`${img}-${idx}`}
                type="button"
                onClick={() => setActiveImage(idx)}
                aria-pressed={isSelected}
                aria-label={`View image ${idx + 1} of ${images.length}`}
                className={cn(
                  'relative h-[var(--size-list-row-tall)] w-[var(--size-list-row-tall)] shrink-0 rounded-[var(--radius-media)] overflow-hidden border-2 transition-colors p-[var(--space-1)] bg-surface focus-ring cursor-pointer',
                  isSelected
                    ? 'border-primary ring-2 ring-primary/20'
                    : 'border-outline-variant opacity-75 hover:opacity-100 hover:border-outline'
                )}
              >
                <img
                  src={img}
                  alt={`${product.name} thumbnail ${idx + 1}`}
                  onError={() =>
                    setFailedUrls((prev) => ({ ...prev, [img]: true }))
                  }
                  className="w-full h-full object-cover rounded-[var(--radius-sm)]"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProductGallery;
