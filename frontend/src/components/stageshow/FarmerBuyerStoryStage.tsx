import { useSyncExternalStore, type CSSProperties } from 'react';
import { useTheme } from '@/context';
import { useI18n } from '@/i18n/I18nContext';
import farmerImg from '@/assets/images/hero/indian_farmer.png';
import buyerImg from '@/assets/images/hero/young_buyer.png';
import farmBackgroundImg from '@/assets/images/hero/farm-background.png';
import {
  Check,
  Stage,
  States,
  Text,
  type Act,
} from './kit';
import './farmket-look.css';
import './farmer-buyer-story-stage.css';

interface StoryState {
  step: 0 | 1 | 2 | 3 | 4 | 5;
}

const INITIAL_STATE: StoryState = { step: 0 };
const POSTER_STATE: StoryState = { step: 4 };

const WIDE_MQ = '(min-width: 840px)';
const subscribeWide = (cb: () => void) => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return () => {};
  }
  const mq = window.matchMedia(WIDE_MQ);
  mq.addEventListener?.('change', cb);
  return () => mq.removeEventListener?.('change', cb);
};
const getWideSnapshot = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(WIDE_MQ).matches
    : true;

const script = async (a: Act<StoryState>) => {
  await a.wait(800);

  a.mark('ordered');
  await a.set({ step: 1 });
  await a.wait(1350);

  a.mark('hub');
  await a.set({ step: 2 });
  await a.wait(1200);

  a.mark('transit');
  await a.set({ step: 3 });
  await a.wait(1350);

  a.mark('fulfilled');
  await a.set({ step: 4 });
  await a.wait(3100);

  // Orderly fade-out before invisible snap reset so loop seam never snaps
  a.mark('unwind');
  await a.set({ step: 5 });
  await a.wait(650);

  await a.snap(INITIAL_STATE);
  await a.wait(650);
};

export const FarmerBuyerStoryStage = () => {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const isWideViewport = useSyncExternalStore(subscribeWide, getWideSnapshot, () => true);

  return (
    <div
      role="region"
      aria-label={t('stageshow.storyRegionAria')}
      className="fk-story-stage farmket-look w-full max-w-[460px] min-[840px]:max-w-none mx-auto"
    >
      <Stage<StoryState>
        unframed
        fill={isWideViewport}
        width={1216}
        height={344}
        compact={{ below: 820, width: 358, height: 436 }}
        theme={isDark ? 'dark' : 'light'}
        initial={INITIAL_STATE}
        poster={POSTER_STATE}
        script={script}
      >
        {(s, rect, layout) => {
          const compact = layout === 'compact';
          const isFarmerActive = s.step >= 1 && s.step <= 4;
          const isHubActive = s.step >= 2 && s.step <= 4;
          const isTransitBuyer = s.step === 3;
          const isFulfilled = s.step === 4;

          const lotBox = rect('farmer-lot');
          const hubBox = rect('hub-node');
          const orderBox = rect('buyer-order');

          const pStart = compact
            ? {
                x: lotBox.width > 0 ? Math.round(lotBox.x + lotBox.width * 0.34) : 196,
                y: lotBox.height > 0 ? Math.round(lotBox.y + lotBox.height) : 76,
              }
            : {
                x: lotBox.width > 0 ? Math.round(lotBox.x + lotBox.width) : 440,
                y: lotBox.height > 0 ? Math.round(lotBox.y + lotBox.height / 2) : 219,
              };

          const pHub = compact
            ? {
                x: hubBox.width > 0 ? Math.round(hubBox.x + hubBox.width / 2) : 179,
                y: hubBox.height > 0 ? Math.round(hubBox.y + hubBox.height / 2) : 214,
              }
            : { x: 608, y: 132 };

          const pEnd = compact
            ? {
                x: orderBox.width > 0 ? Math.round(orderBox.x + orderBox.width * 0.45) : 114,
                y: orderBox.height > 0 ? Math.round(orderBox.y) : 364,
              }
            : {
                x: orderBox.width > 0 ? Math.round(orderBox.x) : 738,
                y: orderBox.height > 0 ? Math.round(orderBox.y + orderBox.height / 2) : 216,
              };

          const path1 = compact
            ? `M ${pStart.x} ${pStart.y} C ${pStart.x} ${Math.round(pStart.y + (pHub.y - pStart.y) * 0.55)}, ${pHub.x} ${Math.round(pHub.y - (pHub.y - pStart.y) * 0.45)}, ${pHub.x} ${pHub.y}`
            : `M ${pStart.x} ${pStart.y} C ${Math.round(pStart.x + 58)} ${pStart.y}, ${Math.round(pHub.x - 64)} ${pHub.y}, ${pHub.x} ${pHub.y}`;

          const path2 = compact
            ? `M ${pHub.x} ${pHub.y} C ${pHub.x} ${Math.round(pHub.y + (pEnd.y - pHub.y) * 0.45)}, ${pEnd.x} ${Math.round(pEnd.y - (pEnd.y - pHub.y) * 0.55)}, ${pEnd.x} ${pEnd.y}`
            : `M ${pHub.x} ${pHub.y} C ${Math.round(pHub.x + 64)} ${pHub.y}, ${Math.round(pEnd.x - 54)} ${pEnd.y}, ${pEnd.x} ${pEnd.y}`;

          const fullOffsetPath = compact
            ? `${path1} C ${pHub.x} ${Math.round(pHub.y + (pEnd.y - pHub.y) * 0.45)}, ${pEnd.x} ${Math.round(pEnd.y - (pEnd.y - pHub.y) * 0.55)}, ${pEnd.x} ${pEnd.y}`
            : `${path1} C ${Math.round(pHub.x + 64)} ${pHub.y}, ${Math.round(pEnd.x - 54)} ${pEnd.y}, ${pEnd.x} ${pEnd.y}`;

          const pathStyle = { offsetPath: `path('${fullOffsetPath}')` } as CSSProperties;
          const viewBox = compact ? '0 0 358 436' : '0 0 1216 344';

          return (
            <div
              className={`fk-story${compact ? ' fk-story--compact' : ''}`}
              data-step={s.step}
            >
              {/* Atmospheric Sunlit Farm Backdrop & Contour Horizons */}
              <div className="fk-story-bg" aria-hidden="true">
                <img
                  src={farmBackgroundImg}
                  alt=""
                  width={600}
                  height={450}
                  decoding="async"
                  className="fk-story-bg-img"
                />
                <svg
                  viewBox="0 0 1200 344"
                  preserveAspectRatio="xMidYMid slice"
                  className="fk-story-contours"
                >
                  <path
                    d="M -40 296 Q 320 244 620 284 T 1240 250"
                    fill="none"
                    stroke="var(--ss-accent-text)"
                    strokeWidth="1"
                    strokeOpacity="0.16"
                  />
                  <path
                    d="M -40 326 Q 340 276 660 312 T 1240 284"
                    fill="none"
                    stroke="var(--ss-accent)"
                    strokeWidth="1"
                    strokeOpacity="0.14"
                  />
                </svg>
                <div className="fk-story-glow" />
              </div>

              {/* Curved SVG Trajectory Layer */}
              <svg
                viewBox={viewBox}
                preserveAspectRatio="xMidYMid meet"
                className="fk-story-svg"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id="fk-arc-grad-1" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="var(--color-brand-deep)" />
                    <stop offset="55%" stopColor="var(--ss-accent)" />
                    <stop offset="100%" stopColor="var(--color-brand-secondary)" />
                  </linearGradient>
                  <linearGradient id="fk-arc-grad-2" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="var(--color-brand-secondary)" />
                    <stop offset="50%" stopColor="var(--ss-accent)" />
                    <stop offset="100%" stopColor="var(--color-brand-deep)" />
                  </linearGradient>
                </defs>

                {/* Base Dotted Botanical Guide Tracks */}
                <path d={path1} className="fk-curve-guide" />
                <path d={path2} className="fk-curve-guide" />

                {/* Active Segment 1 (Farmer Lot -> Farmket Hub) */}
                <path
                  d={path1}
                  pathLength={1}
                  stroke="url(#fk-arc-grad-1)"
                  className="fk-curve-active fk-curve-active--1"
                  data-drawn={isFarmerActive || undefined}
                />

                {/* Active Segment 2 (Farmket Hub -> Buyer Order) */}
                <path
                  d={path2}
                  pathLength={1}
                  stroke="url(#fk-arc-grad-2)"
                  className="fk-curve-active fk-curve-active--2"
                  data-drawn={(isTransitBuyer || isFulfilled) || undefined}
                />

                {/* Subtle Anchor Endpoints */}
                <circle
                  cx={pStart.x}
                  cy={pStart.y}
                  r={compact ? 3.5 : 4.5}
                  className="fk-curve-node"
                />
                <circle
                  cx={pEnd.x}
                  cy={pEnd.y}
                  r={compact ? 3.5 : 4.5}
                  className="fk-curve-node"
                  data-active={isFulfilled || undefined}
                />
              </svg>

              {/* Glowing Trailing Particles Along the Organic Path */}
              <span
                aria-hidden="true"
                className="fk-particle fk-particle--1"
                data-step={s.step}
                style={pathStyle}
              />
              <span
                aria-hidden="true"
                className="fk-particle fk-particle--2"
                data-step={s.step}
                style={pathStyle}
              />

              {/* Moving Fresh Produce Parcel Traveling Along the Curve */}
              <div
                aria-hidden="true"
                className="fk-parcel"
                data-step={s.step}
                style={pathStyle}
              >
                <img
                  src="/images/farmket/hero/produce-basket.webp"
                  alt=""
                  width={440}
                  height={440}
                  decoding="async"
                />
              </div>

              {/* Scene 1: Authentic Indian Farmer Anchored Flush to Bottom Floor */}
              <div className="fk-farmer-figure" data-crop data-active={isFarmerActive || undefined}>
                <img
                  src={farmerImg}
                  alt={t('stageshow.farmerImgAlt')}
                  width={1024}
                  height={1024}
                  decoding="async"
                  className="fk-farmer-img"
                />
              </div>

              <div
                className="fk-lot-card"
                data-target="farmer-lot"
                data-active={isFarmerActive || undefined}
              >
                <div className="fk-lot-head">
                  <Check on={isFarmerActive} size={compact ? 14 : 15} />
                  <Text className="fk-lot-title">{t('stageshow.lotTitle')}</Text>
                </div>
                <States
                  value={isFarmerActive ? 'packed' : 'rate'}
                  align="start"
                  className="fk-lot-sub"
                  states={{
                    rate: t('stageshow.lotRate'),
                    packed: t('stageshow.lotPacked'),
                  }}
                />
              </div>

              {/* Scene 3: Central Farmket Hub */}
              {!compact && (
                <Text className="fk-hub-eyebrow fk-hub-eyebrow--top">{t('stageshow.hubEyebrow')}</Text>
              )}
              <div
                className="fk-hub-wrap"
                data-target="hub-node"
                data-active={isHubActive || undefined}
              >
                {compact ? (
                  <div className="fk-hub-pill-compact">
                    <div className="fk-hub-mark">
                      <img
                        src="/web-farmket.png"
                        alt="Farmket"
                        width={32}
                        height={32}
                        decoding="async"
                      />
                    </div>
                    <div className="fk-hub-compact-meta">
                      <Text className="fk-hub-title">Farmket</Text>
                      <States
                        value={isHubActive ? 'connected' : 'network'}
                        align="start"
                        className="fk-hub-sub"
                        states={{
                          network: t('stageshow.hubNetwork'),
                          connected: t('stageshow.hubConnected'),
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="fk-hub-rings" aria-hidden="true">
                      <span className="fk-hub-ring fk-hub-ring--outer" />
                      <span className="fk-hub-ring fk-hub-ring--inner" />
                      <span className="fk-hub-wave" data-pulse={s.step === 2 || undefined} />
                    </div>
                    <div className="fk-hub-medallion">
                      <img
                        src="/web-farmket.png"
                        alt={t('stageshow.hubAlt')}
                        width={44}
                        height={44}
                        decoding="async"
                      />
                    </div>
                    <div className="fk-hub-caption">
                      <div className="fk-hub-badge" data-active={isHubActive || undefined}>
                        <States
                          value={isHubActive ? 'connected' : 'network'}
                          align="center"
                          className="fk-hub-badge-text"
                          states={{
                            network: t('stageshow.hubNetwork'),
                            connected: t('stageshow.hubConnected'),
                          }}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              {/* Scene 4: Authentic Buyer Ordering via Smartphone Anchored Flush to Bottom Floor */}
              <div className="fk-buyer-portal" data-crop data-active={isFulfilled || undefined}>
                <img
                  src={buyerImg}
                  alt={t('stageshow.buyerImgAlt')}
                  width={1024}
                  height={1024}
                  decoding="async"
                  className="fk-buyer-img"
                />
              </div>

              {/* Buyer Order Satellite Straddling Portal Edge */}
              <div
                className="fk-order-card"
                data-target="buyer-order"
                data-active={isFulfilled || undefined}
              >
                <div className="fk-order-slot" aria-hidden="true">
                  <img
                    src="/images/farmket/hero/produce-basket.webp"
                    alt=""
                    width={440}
                    height={440}
                    decoding="async"
                    className="fk-order-thumb"
                    data-landed={isFulfilled || undefined}
                  />
                  <span className="fk-order-check">
                    <Check
                      on={isFulfilled}
                      pending={isTransitBuyer}
                      size={compact ? 14 : 15}
                    />
                  </span>
                </div>

                <div className="fk-order-meta">
                  <States
                    value={isFulfilled ? 'confirmed' : 'available'}
                    align="start"
                    className="fk-order-title"
                    states={{
                      available: t('stageshow.orderAvailable'),
                      confirmed: t('stageshow.orderConfirmed'),
                    }}
                  />
                  <States
                    value={isFulfilled ? 'direct' : 'ready'}
                    align="start"
                    className="fk-order-sub"
                    states={{
                      ready: t('stageshow.orderReady'),
                      direct: t('stageshow.orderDirect'),
                    }}
                  />
                </div>
              </div>
            </div>
          );
        }}
      </Stage>
    </div>
  );
};
