import type React from 'react';

/**
 * Semantic, library-agnostic icon identifiers for Farmket's unified icon system.
 */
export type AppIconName =
  // Navigation & Shell
  | 'home'
  | 'store'
  | 'feed'
  | 'dashboard'
  | 'chat'
  | 'cart'
  | 'bag'
  | 'bell'
  | 'user'
  | 'users'
  | 'menu'
  // Actions & Controls
  | 'search'
  | 'search-filter'
  | 'sliders'
  | 'filter'
  | 'sort'
  | 'plus'
  | 'plus-circle'
  | 'minus'
  | 'close'
  | 'check'
  | 'check-double'
  | 'edit'
  | 'trash'
  | 'share'
  | 'send'
  | 'reply'
  | 'refresh'
  | 'download'
  | 'upload-cloud'
  | 'more-vertical'
  | 'bookmark'
  | 'pin'
  | 'printer'
  | 'logout'
  // Directional & Chevrons
  | 'arrow-left'
  | 'arrow-right'
  | 'arrow-up-right'
  | 'corner-down-right'
  | 'chevron-left'
  | 'chevron-right'
  | 'chevron-down'
  | 'chevron-up'
  // Status & Feedback
  | 'info'
  | 'check-circle'
  | 'warning'
  | 'alert-circle'
  | 'x-circle'
  | 'help'
  | 'loader'
  | 'ban'
  | 'wifi-off'
  | 'circle'
  // Theme & Media
  | 'sun'
  | 'moon'
  | 'theme-system'
  | 'cloud'
  | 'cloud-sun'
  | 'cloud-rain'
  | 'cloud-lightning'
  | 'cloud-fog'
  | 'wind'
  | 'droplets'
  | 'thermometer'
  | 'eye'
  | 'eye-off'
  | 'image'
  | 'video'
  | 'camera'
  | 'mic'
  | 'volume-on'
  | 'volume-off'
  | 'paperclip'
  | 'smile'
  // Domain, Commerce & Security
  | 'leaf'
  | 'sprout'
  | 'package'
  | 'truck'
  | 'calendar'
  | 'calendar-check'
  | 'clock'
  | 'chart-bar'
  | 'trending-up'
  | 'trending-down'
  | 'heart'
  | 'thumbs-up'
  | 'comment'
  | 'star'
  | 'flame'
  | 'sparkles'
  | 'tag'
  | 'credit-card'
  | 'wallet'
  | 'rupee'
  | 'clipboard'
  | 'file-text'
  | 'book-open'
  | 'scale'
  | 'layers'
  | 'grid'
  | 'list'
  | 'categories'
  | 'map-pin'
  | 'globe'
  | 'building'
  | 'smartphone'
  | 'mail'
  | 'phone'
  | 'lock'
  | 'key'
  | 'fingerprint'
  | 'verified'
  | 'shield-check'
  | 'user-plus';

/**
 * Global icon scale tokens:
 * - xs: 14px (dense micro-chips & table sort carets)
 * - sm: 16px (compact inline icons, buttons, inputs, menu items)
 * - md: 18px (standard interface icons)
 * - nav: 20px (sidebar, rail, header & bottom navigation icons)
 * - lg: 22px (prominent action icons)
 * - feature: 24px (feature & quick-service card icons)
 * - xl: 28px (compact empty states)
 * - 2xl: 32px (large empty states & hero features)
 */
export type AppIconSize = 'xs' | 'sm' | 'md' | 'nav' | 'lg' | 'feature' | 'xl' | '2xl';

export type AppIconTone =
  | 'inherit'
  | 'muted'
  | 'primary'
  | 'success'
  | 'warning'
  | 'danger'
  | 'info';

export interface AppIconProps extends Omit<React.SVGAttributes<SVGSVGElement>, 'name'> {
  name: AppIconName;
  /** Tokenized size key or explicit pixel value. Defaults to 'md' (18px). */
  size?: AppIconSize | number;
  /** Stroke weight for outline icons. Normalized automatically per optical size band. */
  strokeWidth?: number;
  /** Marks active navigation or emphasized outline icons without forcing solid fills. */
  active?: boolean;
  /** Semantic filled state for toggle/rating/badge icons (heart, bookmark, star, verified). */
  filled?: boolean;
  /** Semantic color token; defaults to 'inherit' (currentColor). */
  tone?: AppIconTone;
  /** Applies smooth rotation animation (respects prefers-reduced-motion). */
  spin?: boolean;
  /** Accessible label for standalone semantic icons. Omit for decorative icons (sets aria-hidden="true"). */
  label?: string;
}

export interface CustomSvgProps extends React.SVGAttributes<SVGSVGElement> {
  size?: number | string;
  strokeWidth?: number;
  absoluteStrokeWidth?: boolean;
}
