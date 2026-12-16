import React from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  ArrowUpRight,
  BadgeCheck,
  Banknote,
  Ban,
  BarChart3,
  Bell,
  Bookmark,
  BookOpen,
  Building2,
  Calendar,
  CalendarCheck,
  Camera,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Circle,
  ClipboardList,
  Clock,
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  CornerDownRight,
  CreditCard,
  Download,
  Droplets,
  Eye,
  EyeOff,
  FileText,
  FingerprintPattern,
  Flame,
  Globe,
  Heart,
  HelpCircle,
  Home,
  Image,
  IndianRupee,
  Info,
  KeyRound,
  Layers,
  LayoutGrid,
  Leaf,
  List,
  ListFilter,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  MessageSquare,
  Mic,
  Minus,
  Moon,
  MoreVertical,
  Package,
  Paperclip,
  Pencil,
  Phone,
  Pin,
  Plus,
  PlusCircle,
  Printer,
  RefreshCw,
  Reply,
  Scale,
  Search,
  SearchCheck,
  Send,
  Shapes,
  Share2,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  SlidersHorizontal,
  Smartphone,
  Smile,
  Sparkles,
  Sprout,
  Star,
  Store,
  Sun,
  SunMoon,
  Tag,
  Thermometer,
  ThumbsUp,
  Trash2,
  TrendingDown,
  TrendingUp,
  Truck,
  UploadCloud,
  User,
  UserPlus,
  Users,
  Video,
  Volume2,
  VolumeX,
  WifiOff,
  Wind,
  X,
  XCircle,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { SpinnerIcon, VerifiedBadgeFilledIcon } from './CustomIcons';
import type {
  AppIconName,
  AppIconProps,
  AppIconSize,
  AppIconTone,
  CustomSvgProps,
} from './iconTypes';

type IconRenderer = LucideIcon | React.FC<CustomSvgProps>;

interface IconEntry {
  outline: IconRenderer;
  filled?: IconRenderer;
  /** True only for icons with a genuinely semantic filled state (heart, bookmark, star, thumbs-up) */
  solidFill?: boolean;
  /** Optical stroke override for dense or delicate silhouettes */
  opticalStroke?: number;
}

const ICON_REGISTRY: Record<AppIconName, IconEntry> = {
  // Navigation & Shell (lightweight Meta-inspired outline silhouettes)
  home: { outline: Home },
  store: { outline: Store },
  feed: { outline: FileText },
  dashboard: { outline: LayoutGrid },
  chat: { outline: MessageCircle },
  cart: { outline: ShoppingCart },
  bag: { outline: ShoppingBag },
  bell: { outline: Bell },
  user: { outline: User },
  users: { outline: Users },
  menu: { outline: Menu },

  // Actions & Controls
  search: { outline: Search },
  'search-filter': { outline: SearchCheck },
  sliders: { outline: SlidersHorizontal },
  filter: { outline: ListFilter },
  sort: { outline: ArrowUpDown },
  plus: { outline: Plus },
  'plus-circle': { outline: PlusCircle },
  minus: { outline: Minus },
  close: { outline: X },
  check: { outline: Check },
  'check-double': { outline: CheckCheck },
  edit: { outline: Pencil },
  trash: { outline: Trash2 },
  share: { outline: Share2 },
  send: { outline: Send },
  reply: { outline: Reply },
  refresh: { outline: RefreshCw },
  download: { outline: Download },
  'upload-cloud': { outline: UploadCloud },
  'more-vertical': { outline: MoreVertical },
  bookmark: { outline: Bookmark, solidFill: true },
  pin: { outline: Pin },
  printer: { outline: Printer },
  logout: { outline: LogOut },

  // Directional & Chevrons
  'arrow-left': { outline: ArrowLeft },
  'arrow-right': { outline: ArrowRight },
  'arrow-up-right': { outline: ArrowUpRight },
  'corner-down-right': { outline: CornerDownRight },
  'chevron-left': { outline: ChevronLeft },
  'chevron-right': { outline: ChevronRight },
  'chevron-down': { outline: ChevronDown },
  'chevron-up': { outline: ChevronUp },

  // Status & Feedback (clean outline silhouettes, never heavy solid blobs)
  info: { outline: Info },
  'check-circle': { outline: CheckCircle2 },
  warning: { outline: AlertTriangle },
  'alert-circle': { outline: AlertCircle },
  'x-circle': { outline: XCircle },
  help: { outline: HelpCircle },
  loader: { outline: SpinnerIcon, opticalStroke: 1.9 },
  ban: { outline: Ban },
  'wifi-off': { outline: WifiOff },
  circle: { outline: Circle },

  // Theme & Media
  sun: { outline: Sun },
  moon: { outline: Moon },
  'theme-system': { outline: SunMoon },
  cloud: { outline: Cloud },
  'cloud-sun': { outline: CloudSun },
  'cloud-rain': { outline: CloudRain },
  'cloud-lightning': { outline: CloudLightning },
  'cloud-fog': { outline: CloudFog },
  wind: { outline: Wind },
  droplets: { outline: Droplets },
  thermometer: { outline: Thermometer },
  eye: { outline: Eye },
  'eye-off': { outline: EyeOff },
  image: { outline: Image },
  video: { outline: Video },
  camera: { outline: Camera },
  mic: { outline: Mic },
  'volume-on': { outline: Volume2 },
  'volume-off': { outline: VolumeX },
  paperclip: { outline: Paperclip },
  smile: { outline: Smile },

  // Domain, Commerce & Security
  leaf: { outline: Leaf },
  sprout: { outline: Sprout },
  package: { outline: Package },
  truck: { outline: Truck },
  calendar: { outline: Calendar },
  'calendar-check': { outline: CalendarCheck },
  clock: { outline: Clock },
  'chart-bar': { outline: BarChart3, opticalStroke: 1.8 },
  'trending-up': { outline: TrendingUp },
  'trending-down': { outline: TrendingDown },
  heart: { outline: Heart, solidFill: true },
  'thumbs-up': { outline: ThumbsUp, solidFill: true },
  comment: { outline: MessageSquare },
  star: { outline: Star, solidFill: true },
  flame: { outline: Flame },
  sparkles: { outline: Sparkles },
  tag: { outline: Tag },
  'credit-card': { outline: CreditCard },
  wallet: { outline: Banknote },
  rupee: { outline: IndianRupee, opticalStroke: 1.75 },
  clipboard: { outline: ClipboardList },
  'file-text': { outline: FileText },
  'book-open': { outline: BookOpen },
  scale: { outline: Scale },
  layers: { outline: Layers },
  grid: { outline: LayoutGrid },
  list: { outline: List },
  categories: { outline: Shapes },
  'map-pin': { outline: MapPin },
  globe: { outline: Globe, opticalStroke: 1.75 },
  building: { outline: Building2 },
  smartphone: { outline: Smartphone },
  mail: { outline: Mail },
  phone: { outline: Phone },
  lock: { outline: Lock },
  key: { outline: KeyRound },
  fingerprint: { outline: FingerprintPattern, opticalStroke: 1.7 },
  verified: { outline: BadgeCheck, filled: VerifiedBadgeFilledIcon },
  'shield-check': { outline: ShieldCheck },
  'user-plus': { outline: UserPlus },
};

const SIZE_CLASSES: Record<AppIconSize, string> = {
  xs: 'w-[var(--size-icon-xs)] h-[var(--size-icon-xs)]',
  sm: 'w-[var(--size-icon-sm)] h-[var(--size-icon-sm)]',
  md: 'w-[var(--size-icon-md)] h-[var(--size-icon-md)]',
  nav: 'w-[var(--size-icon-nav)] h-[var(--size-icon-nav)]',
  lg: 'w-[var(--size-icon-lg)] h-[var(--size-icon-lg)]',
  feature: 'w-[var(--size-icon-feature)] h-[var(--size-icon-feature)]',
  xl: 'w-[var(--size-icon-xl)] h-[var(--size-icon-xl)]',
  '2xl': 'w-[var(--size-icon-2xl)] h-[var(--size-icon-2xl)]',
};

const SIZE_PIXELS: Record<AppIconSize, number> = {
  xs: 14,
  sm: 16,
  md: 18,
  nav: 20,
  lg: 22,
  feature: 24,
  xl: 28,
  '2xl': 32,
};

const TONE_CLASSES: Record<AppIconTone, string> = {
  inherit: '',
  muted: 'text-on-surface-variant',
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-error',
  info: 'text-info',
};

export const AppIcon: React.FC<AppIconProps> = ({
  name,
  size = 'md',
  strokeWidth,
  active = false,
  filled = false,
  tone = 'inherit',
  spin = false,
  label,
  className,
  style,
  ...props
}) => {
  const entry = ICON_REGISTRY[name];
  const useCustomFilled = filled && Boolean(entry.filled);
  const Component = useCustomFilled && entry.filled ? entry.filled : entry.outline;

  const isNumericSize = typeof size === 'number';
  const pixelSize = isNumericSize ? size : SIZE_PIXELS[size];
  const baseStroke =
    entry.opticalStroke ??
    (pixelSize <= 16 ? 1.75 : pixelSize <= 20 ? 1.8 : pixelSize <= 24 ? 1.9 : 1.7);

  const isOutlineActiveEmphasis =
    !useCustomFilled && !entry.solidFill && (active || filled);

  const resolvedStroke =
    strokeWidth ??
    (isOutlineActiveEmphasis ? Number(Math.min(2.05, baseStroke + 0.2).toFixed(2)) : baseStroke);

  const shouldSolidFill = filled && !useCustomFilled && Boolean(entry.solidFill);

  return (
    <Component
      size={pixelSize}
      strokeWidth={resolvedStroke}
      fill={shouldSolidFill ? 'currentColor' : 'none'}
      aria-hidden={label ? undefined : true}
      aria-label={label}
      role={label ? 'img' : undefined}
      style={isNumericSize ? { width: pixelSize, height: pixelSize, ...style } : style}
      className={cn(
        'shrink-0 select-none transition-icon',
        !isNumericSize && SIZE_CLASSES[size],
        TONE_CLASSES[tone],
        (spin || name === 'loader') && 'animate-spin motion-reduce:animate-none',
        className
      )}
      {...props}
    />
  );
};

AppIcon.displayName = 'AppIcon';
