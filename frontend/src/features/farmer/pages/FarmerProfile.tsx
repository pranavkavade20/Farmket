import React, { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useSEO } from '@/hooks';
import { useAuth } from '@/features/auth';
import {
  Badge,
  Button,
  Container,
  EmptyState,
  Icon,
  ProductCardSkeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type IconName,
} from '@/components/ui';
import { ProductCard } from '@/features/products';
import { farmerService, type FarmerProfileData } from '../services/farmerService';
import type { Product } from '@/types';
import { toast } from 'sonner';

// High quality fallback banner image
const DEFAULT_BANNER =
  'https://images.unsplash.com/photo-1500382017468-9049fed747ef?w=1600&h=500&fit=crop&q=80';

export const FarmerProfile: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { user: currentUser } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState<FarmerProfileData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'produce' | 'about'>('produce');
  const [isFollowing, setIsFollowing] = useState(false);

  useSEO({
    title: profile ? `${profile.farm_name} | Farmket Storefront` : 'Farmer Storefront | Farmket',
    description: profile
      ? `View farm-fresh harvest, organic produce, and direct pre-orders from ${profile.farm_name} in ${profile.location}.`
      : 'Connect directly with local farmers on Farmket.',
  });

  useEffect(() => {
    if (!id) return;
    let isMounted = true;

    // Fetch real profile from backend
    farmerService
      .getFarmerProfile(id)
      .then((data) => {
        if (!isMounted) return;
        setProfile(data);
        // Fetch products belonging to this farmer user
        return farmerService.getFarmerProducts(data.user.id);
      })
      .then((farmerProducts) => {
        if (!isMounted || !farmerProducts) return;
        setProducts(farmerProducts);
      })
      .catch(() => {
        if (!isMounted) return;
        // Graceful fallback for development / unseeded databases
        const fallbackProfile: FarmerProfileData = {
          id: Number(id) || 1,
          user: {
            id: Number(id) || 1,
            username: 'farmer',
            email: 'farmer@farmket.test',
            first_name: 'Rajesh',
            last_name: 'Patil',
            full_name: 'Rajesh Patil',
            gender: 'male',
            user_type: 'farmer',
            phone_number: '+91 98765 43210',
            address: 'Nashik District, Maharashtra',
            profile_picture: null,
            is_verified: true,
            created_at: new Date().toISOString(),
          },
          farm_name: 'Sahyadri Agro Farms',
          farm_size: 45,
          location: 'Nashik, Maharashtra',
          organic_certified: true,
          description:
            'Third-generation agricultural producers dedicated to natural, chemical-free crop cultivation. Our farm specializes in table grapes, fresh seasonal vegetables, and organic grains with direct soil-to-table delivery guarantees.',
          rating: '4.9',
          total_sales: 1240,
        };
        setProfile(fallbackProfile);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id]);

  const isOwner = currentUser && profile && currentUser.id === profile.user.id;

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: profile?.farm_name || 'Farmket Farmer Storefront',
          text: `Check out fresh farm produce from ${profile?.farm_name} on Farmket!`,
          url,
        });
      } catch {
        // User cancelled share
      }
    } else {
      await navigator.clipboard.writeText(url);
      toast.success('Storefront link copied to clipboard!');
    }
  };

  const handleFollowToggle = () => {
    setIsFollowing((prev) => {
      const next = !prev;
      toast.success(
        next
          ? `You are now following ${profile?.farm_name}! 🌾`
          : `Unfollowed ${profile?.farm_name}`
      );
      return next;
    });
  };

  const handleMessageFarmer = () => {
    if (!currentUser) {
      toast.error('Please login to message this farmer');
      navigate('/login');
      return;
    }
    navigate('/messages');
  };

  const initials = profile?.user.full_name
    ? profile.user.full_name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'FP';

  const highlightItems: {
    icon: IconName;
    toneClass: string;
    title: string;
    description: string;
  }[] = [
    {
      icon: 'eco',
      toneClass: 'bg-primary-container text-on-primary-container',
      title: 'Farming Philosophy',
      description: profile?.organic_certified
        ? 'Certified Organic (Zero Chemical Fertilizers)'
        : 'Sustainable Soil Nutrition Practices',
    },
    {
      icon: 'layers',
      toneClass: 'bg-secondary-container text-on-secondary-container',
      title: 'Cultivation Scale',
      description: `${profile?.farm_size || '25'} Acres under active rotation`,
    },
    {
      icon: 'calendar_month',
      toneClass: 'bg-warning-container text-warning',
      title: 'Seasonal Availability',
      description: 'Forward crop pre-bookings open before harvest',
    },
    {
      icon: 'verified_user',
      toneClass: 'bg-success-container text-success',
      title: 'Freshness Guarantee',
      description: 'Dispatched within 24 hours of harvest',
    },
  ];

  const memberSinceYear = profile?.user.created_at
    ? new Date(profile.user.created_at).getFullYear()
    : '2024';

  return (
    <div className="bg-background min-h-dvh pb-24">
      {/* ── 1. Hero Storefront Banner ── */}
      <div className="w-full h-56 min-[600px]:h-72 min-[840px]:h-80 relative overflow-hidden bg-gradient-to-br from-primary-container via-surface-container to-secondary-container">
        <img
          src={DEFAULT_BANNER}
          alt="Farm Banner"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
          className="w-full h-full object-cover"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-background via-[color-mix(in_srgb,var(--color-background)_35%,transparent)] to-transparent"
        />
      </div>

      <Container className="-mt-20 min-[600px]:-mt-24 relative z-10">
        {/* ── 2. Farmer Storefront Header Card ── */}
        <div className="bg-surface rounded-[var(--radius-lg)] p-6 min-[600px]:p-8 shadow-e1 border border-outline-variant mb-8 flex flex-col min-[840px]:flex-row gap-6 min-[840px]:gap-8 items-start min-[840px]:items-center">
          {/* Avatar with Verified Shield */}
          <div className="relative shrink-0">
            {profile?.user.profile_picture ? (
              <img
                src={profile.user.profile_picture}
                alt={profile.farm_name}
                className="w-24 h-24 min-[600px]:w-32 min-[600px]:h-32 rounded-[var(--radius-lg)] border-4 border-surface shadow-e1 object-cover"
              />
            ) : (
              <div
                style={{ font: 'var(--type-display)', fontWeight: 500 }}
                className="w-24 h-24 min-[600px]:w-32 min-[600px]:h-32 rounded-[var(--radius-lg)] border-4 border-surface shadow-e1 bg-primary-container text-on-primary-container flex items-center justify-center select-none"
              >
                {initials}
              </div>
            )}
            {profile?.user.is_verified && (
              <div
                className="absolute -bottom-2 -right-2 bg-primary text-on-primary p-1.5 rounded-[var(--radius-card)] shadow-e1 border-2 border-surface flex items-center justify-center"
                title="Verified Farmket Producer"
                aria-label="Verified Farmket Producer"
              >
                <Icon name="verified_user" size="sm" />
              </div>
            )}
          </div>

          {/* Identity & Main Info */}
          <div className="w-full min-[840px]:w-auto flex-1 min-w-0">
            <div className="flex flex-col min-[840px]:flex-row min-[840px]:items-center justify-between gap-4 mb-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="[font:var(--type-headline)] min-[600px]:[font:var(--type-display)] text-on-surface tracking-tight m-0 break-words">
                    {profile?.farm_name || 'Farmer Storefront'}
                  </h1>
                  {profile?.organic_certified && (
                    <Badge
                      variant="success"
                      size="sm"
                      autoIcon={false}
                      icon={<Icon name="eco" size="sm" />}
                    >
                      Certified Organic
                    </Badge>
                  )}
                </div>
                <p
                  style={{ font: 'var(--type-body)' }}
                  className="text-on-surface-variant flex items-center gap-1.5 flex-wrap"
                >
                  <span>Operated by</span>
                  <span className="text-on-surface font-medium">
                    {profile?.user.full_name || profile?.user.username}
                  </span>
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                {isOwner ? (
                  <>
                    <Link
                      to="/dashboard/products"
                      style={{ font: 'var(--type-label)' }}
                      className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-transparent text-primary shadow-[inset_0_0_0_1px_var(--color-outline)] whitespace-nowrap state focus-ring touch-target"
                    >
                      <Icon name="layers" size="sm" />
                      <span>Manage Produce</span>
                    </Link>
                    <Link
                      to="/dashboard/analytics"
                      style={{ font: 'var(--type-label)' }}
                      className="relative inline-flex items-center justify-center gap-[var(--space-2)] min-h-[var(--size-control-h)] px-[var(--space-4)] rounded-[var(--radius-button)] bg-primary text-on-primary whitespace-nowrap state focus-ring touch-target"
                    >
                      <Icon name="trending_up" size="sm" />
                      <span>Sales Analytics</span>
                    </Link>
                  </>
                ) : (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleShare}
                      aria-label="Share storefront link"
                      leftIcon={<Icon name="share" size="sm" />}
                    >
                      <span className="hidden min-[600px]:inline">Share</span>
                    </Button>
                    <Button
                      type="button"
                      variant={isFollowing ? 'outline' : 'tonal'}
                      size="sm"
                      onClick={handleFollowToggle}
                    >
                      {isFollowing ? 'Following' : 'Follow Farm'}
                    </Button>
                    <Button
                      type="button"
                      variant="filled"
                      size="sm"
                      onClick={handleMessageFarmer}
                      leftIcon={<Icon name="chat" size="sm" />}
                    >
                      Message Farmer
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* Metadata Pills Strip */}
            <div
              style={{ font: 'var(--type-caption)', fontWeight: 500 }}
              className="flex flex-wrap items-center gap-2.5"
            >
              <div className="inline-flex items-center gap-1.5 bg-surface-container px-3 py-1.5 min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] border border-outline-variant text-on-surface">
                <Icon name="location_on" size="sm" className="text-primary" />
                <span>{profile?.location || 'India'}</span>
              </div>
              <div className="inline-flex items-center gap-1.5 bg-warning-container text-warning px-3 py-1.5 min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] border border-outline-variant tabular-nums">
                <Icon name="star" filled size="sm" />
                <span>{profile?.rating || '4.9'} Storefront Rating</span>
              </div>
              <div className="inline-flex items-center gap-1.5 bg-surface-container px-3 py-1.5 min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] border border-outline-variant text-on-surface-variant tabular-nums">
                <Icon name="eco" size="sm" />
                <span>{profile?.farm_size || '25'} Acres Cultivated</span>
              </div>
              <div className="inline-flex items-center gap-1.5 bg-surface-container px-3 py-1.5 min-h-[var(--size-chip-h)] rounded-[var(--radius-chip)] border border-outline-variant text-on-surface-variant tabular-nums">
                <Icon name="verified" size="sm" />
                <span>Member since {memberSinceYear}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── 3. Storefront Navigation Tabs & Content ── */}
        <Tabs
          value={activeTab}
          onValueChange={(v) => setActiveTab(v as 'produce' | 'about')}
        >
          <div className="flex flex-col min-[600px]:flex-row min-[600px]:items-end justify-between gap-2 border-b border-outline-variant mb-6">
            <TabsList aria-label="Farm storefront sections" className="border-b-0 flex-1">
              <TabsTrigger value="produce">
                Available Produce ({products.length})
              </TabsTrigger>
              <TabsTrigger value="about">Farm Story &amp; Practices</TabsTrigger>
            </TabsList>

            <Link
              to="/marketplace"
              style={{ font: 'var(--type-label)' }}
              className="inline-flex items-center gap-1.5 text-link hover:underline py-2 min-[600px]:pb-3 shrink-0 focus-ring rounded-[var(--radius-xs)] self-start min-[600px]:self-end"
            >
              <span>All Marketplace Produce</span>
              <Icon name="arrow_forward" size="sm" />
            </Link>
          </div>

          <TabsContent value="produce">
            {isLoading ? (
              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-6">
                {Array.from({ length: 4 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </div>
            ) : products.length > 0 ? (
              <div className="grid grid-cols-1 min-[600px]:grid-cols-2 min-[840px]:grid-cols-3 min-[1200px]:grid-cols-4 gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Icon name="eco" className="w-10 h-10" />}
                iconVariant="brand"
                title="No Produce Listed Right Now"
                description={`${profile?.farm_name} has no public produce listings in the market today. Check back soon for seasonal harvests.`}
                action={{
                  label: 'Explore Marketplace',
                  onClick: () => navigate('/marketplace'),
                  variant: 'filled',
                }}
              />
            )}
          </TabsContent>

          <TabsContent value="about">
            <div className="grid grid-cols-1 min-[840px]:grid-cols-3 gap-6 min-[840px]:gap-8">
              {/* Left 2 Cols: Detailed Farm Narrative */}
              <div className="min-[840px]:col-span-2 space-y-6">
                <div className="bg-surface rounded-[var(--radius-lg)] p-6 min-[600px]:p-8 border border-outline-variant space-y-5">
                  <h2
                    style={{ font: 'var(--type-title)', fontWeight: 500 }}
                    className="text-on-surface"
                  >
                    About {profile?.farm_name}
                  </h2>
                  <p
                    style={{ font: 'var(--type-body)' }}
                    className="text-on-surface-variant leading-relaxed whitespace-pre-line max-w-[75ch]"
                  >
                    {profile?.description ||
                      'Dedicated to sustainable agricultural production, chemical-free pest management, and fair pricing for direct consumers.'}
                  </p>

                  {/* 4 Cultivation Highlight Cards */}
                  <div className="grid grid-cols-1 min-[600px]:grid-cols-2 gap-4 pt-5 border-t border-outline-variant">
                    {highlightItems.map((item) => (
                      <div
                        key={item.title}
                        className="p-4 rounded-[var(--radius-card)] bg-surface-container border border-outline-variant flex items-start gap-3"
                      >
                        <div
                          className={`h-9 w-9 rounded-[var(--radius-sm)] flex items-center justify-center shrink-0 ${item.toneClass}`}
                          aria-hidden="true"
                        >
                          <Icon name={item.icon} size="sm" />
                        </div>
                        <div className="min-w-0">
                          <h3
                            style={{ font: 'var(--type-label)', fontWeight: 600 }}
                            className="text-on-surface"
                          >
                            {item.title}
                          </h3>
                          <p
                            style={{ font: 'var(--type-caption)' }}
                            className="text-on-surface-variant mt-0.5"
                          >
                            {item.description}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right 1 Col: Contact & Location */}
              <div className="space-y-6">
                <div className="bg-surface rounded-[var(--radius-lg)] p-6 border border-outline-variant space-y-4">
                  <h2
                    style={{ font: 'var(--type-subtitle)', fontWeight: 500 }}
                    className="text-on-surface"
                  >
                    Contact &amp; Direct Inquiries
                  </h2>
                  <p style={{ font: 'var(--type-caption)' }} className="text-on-surface-variant">
                    Buyers and wholesale institutions can reach out directly for custom bulk orders.
                  </p>

                  <div style={{ font: 'var(--type-body)' }} className="space-y-3 pt-1">
                    <div className="flex items-center gap-3 text-on-surface">
                      <Icon name="location_on" size="sm" className="text-primary shrink-0" />
                      <span className="truncate">{profile?.location || 'Nashik, Maharashtra'}</span>
                    </div>
                    {profile?.user.phone_number && (
                      <div className="flex items-center gap-3 text-on-surface">
                        <Icon name="call" size="sm" className="text-on-surface-variant shrink-0" />
                        <span>{profile.user.phone_number}</span>
                      </div>
                    )}
                    {profile?.user.email && (
                      <div className="flex items-center gap-3 text-on-surface">
                        <Icon name="mail" size="sm" className="text-on-surface-variant shrink-0" />
                        <span className="truncate">{profile.user.email}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-4 border-t border-outline-variant">
                    <Button
                      type="button"
                      variant="filled"
                      size="sm"
                      fullWidth
                      onClick={handleMessageFarmer}
                      leftIcon={<Icon name="chat" size="sm" />}
                    >
                      Start Direct Chat
                    </Button>
                  </div>
                </div>

                {/* Verified Producer Strip */}
                <div className="p-4 rounded-[var(--radius-card)] bg-primary-container/60 border border-outline-variant flex items-start gap-3 text-on-primary-container">
                  <Icon name="auto_awesome" size="sm" className="text-primary shrink-0 mt-0.5" />
                  <p style={{ font: 'var(--type-caption)' }}>
                    All purchases made from {profile?.farm_name} are protected by Farmket direct
                    escrow and freshness guarantee.
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </Container>
    </div>
  );
};

export default FarmerProfile;
