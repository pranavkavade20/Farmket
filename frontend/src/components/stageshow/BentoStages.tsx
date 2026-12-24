import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTheme } from '@/context';
import { useI18n } from '@/i18n/I18nContext';
import {
  Avatar,
  Badge,
  Bar,
  Bubble,
  Chart,
  Check,
  Connector,
  Count,
  Icon,
  Meter,
  Roll,
  Stage,
  Text,
  Thread,
  Window,
  type Act,
} from './kit';
import './farmket-look.css';
import './bento-stages.css';

const STEP = 120;
const LEAD = 700;

type Beat = { on: boolean };
const BEFORE: Beat = { on: false };
const AFTER: Beat = { on: true };

const beat = (i: number) => async (a: Act<Beat>) => {
  await a.wait(LEAD + i * STEP);
  await a.set({ on: true });
};

function usePictureWidth() {
  const ref = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);

  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const measure = () => setWidth(Math.max(1, node.getBoundingClientRect().width));
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return [ref, width] as const;
}

interface TileProps {
  area: 'hero' | 'stat' | 'chat' | 'fulfill' | 'chart';
  title: ReactNode;
  children?: ReactNode;
  picture?: ReactNode;
}

function Tile({ area, title, children, picture }: TileProps) {
  return (
    <article className={`fk-tile fk-tile--${area}`} data-crop>
      {title ? (
        <p className="fk-tile-copy">
          {title} {children}
        </p>
      ) : (
        children
      )}
      {picture}
    </article>
  );
}

/* ── Tile 1 (2×1 Hero UI): Crop Lifecycle & Pre-Booking ── */

const CROP_FILLER = [
  { name: 92, sub: 64, qty: 46 },
  { name: 78, sub: 56, qty: 40 },
  { name: 104, sub: 72, qty: 44 },
];

export function CropLifecycleTile() {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [picture, width] = usePictureWidth();
  const compact = width < 560;

  return (
    <Tile
      area="hero"
      title={<b>{t('stageshow.cropTileTitle')}</b>}
      picture={
        <div ref={picture} className="fk-picture" style={{ height: compact ? 278 : 276 }}>
          <Stage<Beat>
            width={width}
            height={compact ? 278 : 276}
            theme={isDark ? 'dark' : 'light'}
            initial={BEFORE}
            poster={AFTER}
            play="once"
            script={beat(0)}
            className="fk-stage"
          >
            {(s) => {
              const rows = (
                <div className="fk-crop-list">
                  {/* Subject crop row */}
                  <div className="fk-crop-row">
                    <div className="fk-crop-info">
                      <Text className="fk-crop-name">{t('stageshow.cropKesarMangoes')}</Text>
                      <Text className="fk-crop-sub">{t('stageshow.cropKesarSub')}</Text>
                    </div>
                    {!compact && (
                      <Meter
                        value={s.on ? 0.92 : 0.68}
                        tone={s.on ? 'success' : 'accent'}
                        className="fk-crop-meter"
                      />
                    )}
                    <Badge
                      className="fk-crop-badge"
                      tone={s.on ? 'success' : 'neutral'}
                      icon={s.on ? <Icon name="check" size={12} /> : undefined}
                    >
                      <Roll variant="fade">{s.on ? t('stageshow.cropNearHarvest') : t('stageshow.cropGrowing')}</Roll>
                    </Badge>
                    {!compact && (
                      <div className="fk-crop-qty">
                        <Count
                          value={s.on ? 120 : 40}
                          duration={600}
                          format={(n) => `${Math.round(n)} ${t('units.kg')}`}
                        />
                        <Text>{t('stageshow.cropBookedSuffix')}</Text>
                      </div>
                    )}
                  </div>

                  {/* Neighbor real row */}
                  <div className="fk-crop-row">
                    <div className="fk-crop-info">
                      <Text className="fk-crop-name">{t('stageshow.cropNagpurOranges')}</Text>
                      <Text className="fk-crop-sub">{t('stageshow.cropNagpurSub')}</Text>
                    </div>
                    {!compact && <Meter value={1} tone="success" className="fk-crop-meter" />}
                    <Badge className="fk-crop-badge" tone="accent">
                      {t('stageshow.cropHarvested')}
                    </Badge>
                    {!compact && <Text className="fk-crop-qty">{`340 ${t('units.kg')}`}</Text>}
                  </div>

                  {/* Filler rows down to crop */}
                  {CROP_FILLER.map((r, i) => (
                    <div key={i} className="fk-crop-row">
                      <div className="fk-crop-info--bars">
                        <Bar w={r.name} h={6} tone={3} />
                        <Bar w={r.sub} h={5} tone={2} />
                      </div>
                      {!compact && <Bar w={82} h={6} r={999} tone={2} />}
                      <Bar w={72} h={20} r={999} tone={1} />
                      {!compact && <Bar w={r.qty} h={5} tone={2} style={{ marginLeft: 'auto' }} />}
                    </div>
                  ))}
                </div>
              );

              if (compact) {
                return (
                  <Window title={t('nav.cropLifecycles')} className="fk-crop-win fk-crop-win--compact" body={{ 'data-crop': '' }}>
                    {rows}
                  </Window>
                );
              }

              return (
                <Window
                  title={t('nav.cropLifecycles')}
                  className="fk-crop-win"
                  sidebarWidth={154}
                  body={{ 'data-crop': '' }}
                  sidebar={
                    <div className="fk-crop-side">
                      <div className="fk-crop-brand">{t('stageshow.farmStudioBrand')}</div>
                      {[58, 72, 48, 64].map((w, i) => (
                        <div key={i} className="fk-crop-nav" data-active={i === 1 || undefined}>
                          <Bar w={11} h={11} r={3} tone={i === 1 ? 4 : 2} />
                          <Bar w={w} h={5} tone={i === 1 ? 4 : 2} />
                        </div>
                      ))}
                    </div>
                  }
                >
                  {rows}
                </Window>
              );
            }}
          </Stage>
        </div>
      }
    >
      {t('stageshow.cropTileDesc')}
    </Tile>
  );
}

/* ── Tile 2 (1×1 Stat / Statement): Grower-Set Direct Pricing ── */

export function DirectPricingTile() {
  const { t } = useI18n();
  return (
    <Tile area="stat" title={null}>
      <div className="fk-stat">
        <span className="fk-stat-lead">{t('stageshow.pricingLead')}</span>
        <div className="fk-stat-figure">
          <span className="fk-stat-accent">₹</span> / {t('units.kg')}
        </div>
        <span className="fk-stat-label">
          {t('stageshow.pricingLabel')}
        </span>
      </div>
    </Tile>
  );
}

/* ── Tile 3 (1×1 Component): Direct Grower Chat ── */

export function GrowerChatTile() {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [picture, width] = usePictureWidth();

  return (
    <Tile
      area="chat"
      title={<b>{t('stageshow.chatTileTitle')}</b>}
      picture={
        <div ref={picture} className="fk-picture" style={{ height: 186 }}>
          <Stage<Beat>
            width={width}
            height={186}
            theme={isDark ? 'dark' : 'light'}
            initial={BEFORE}
            poster={AFTER}
            play="once"
            script={beat(2)}
            className="fk-stage"
          >
            {(s) => (
              <div className="fk-chat-card">
                <div className="fk-chat-head">
                  <div className="fk-chat-who">
                    <Avatar name="Ramesh Patil" tone="accent" size={22} />
                    <Text className="fk-chat-name">Ramesh Patil</Text>
                  </div>
                  <Bar w={42} h={5} tone={2} />
                </div>
                <Thread app="imessage" className="fk-chat-thread">
                  <Bubble from="them">{t('stageshow.chatBubbleThem')}</Bubble>
                  {s.on && (
                    <Bubble from="me">{t('stageshow.chatBubbleMe')}</Bubble>
                  )}
                </Thread>
              </div>
            )}
          </Stage>
        </div>
      }
    >
      {t('stageshow.chatTileDesc')}
    </Tile>
  );
}

/* ── Tile 4 (1×1 Diagram/Component): Item-Level Order Fulfillment ── */

export function OrderFulfillmentTile() {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [picture, width] = usePictureWidth();

  return (
    <Tile
      area="fulfill"
      title={<b>{t('stageshow.fulfillTileTitle')}</b>}
      picture={
        <div ref={picture} className="fk-picture" style={{ height: 204 }}>
          <Stage<Beat>
            width={width}
            height={204}
            theme={isDark ? 'dark' : 'light'}
            initial={BEFORE}
            poster={AFTER}
            play="once"
            script={beat(3)}
            className="fk-stage"
          >
            {(s, rect) => {
              const topNode = rect('order-src');
              const botNode = rect('order-dst');

              return (
                <>
                  <div className="fk-fulfill-wrap">
                    <div className="fk-fulfill-node" data-target="order-src">
                      <div className="fk-fulfill-left">
                        <Check on={true} size={16} />
                        <div className="fk-fulfill-meta">
                          <Text className="fk-fulfill-title">{t('stageshow.fulfillOrderCode')}</Text>
                          <Text className="fk-fulfill-sub">{t('stageshow.fulfillOrderSub')}</Text>
                        </div>
                      </div>
                      <Badge tone="neutral">{t('stageshow.fulfillPacked')}</Badge>
                    </div>

                    <div className="fk-fulfill-node" data-target="order-dst">
                      <div className="fk-fulfill-left">
                        <Check on={s.on} pending={!s.on} size={16} />
                        <div className="fk-fulfill-meta">
                          <Text className="fk-fulfill-title">{t('stageshow.fulfillDeliveryTitle')}</Text>
                          <Text className="fk-fulfill-sub">{t('stageshow.fulfillDeliverySub')}</Text>
                        </div>
                      </div>
                      <Badge tone={s.on ? 'success' : 'warning'}>
                        <Roll variant="fade">{s.on ? t('stageshow.fulfillDelivered') : t('stageshow.fulfillShipped')}</Roll>
                      </Badge>
                    </div>
                  </div>

                  {topNode && botNode && (
                    <Connector
                      from={{ x: topNode.x + 22, y: topNode.y + topNode.height }}
                      to={{ x: botNode.x + 22, y: botNode.y }}
                      route="straight"
                      show={s.on}
                      dots="end"
                      className="fk-fulfill-line"
                    />
                  )}
                </>
              );
            }}
          </Stage>
        </div>
      }
    >
      {t('stageshow.fulfillTileDesc')}
    </Tile>
  );
}

/* ── Tile 5 (1×1 Chart): Seasonal Sales & Demand ── */

const BASE_SERIES = [14, 17, 16, 20, 19, 23, 25, 24, 28, 30];
const SALES_SERIES = [14, 19, 17, 25, 23, 31, 36, 34, 42, 48];

export function SalesChartTile() {
  const { isDark } = useTheme();
  const { t } = useI18n();
  const [picture, width] = usePictureWidth();
  const chartWidth = Math.max(160, width - 64);

  return (
    <Tile
      area="chart"
      title={<b>{t('stageshow.salesTileTitle')}</b>}
      picture={
        <div ref={picture} className="fk-picture" style={{ height: 204 }}>
          <Stage<Beat>
            width={width}
            height={204}
            theme={isDark ? 'dark' : 'light'}
            initial={BEFORE}
            poster={AFTER}
            play="once"
            script={beat(4)}
            className="fk-stage"
          >
            {(s) => (
              <div className="fk-chart-card">
                <Text className="fk-chart-kicker">{t('stageshow.salesKicker')}</Text>
                <Count
                  className="fk-chart-figure"
                  value={s.on ? 48200 : 28400}
                  duration={900}
                  format={(n) => `₹${Math.round(n).toLocaleString('en-IN')}`}
                />
                <div className="fk-chart-graph">
                  <Chart
                    data={s.on ? SALES_SERIES : BASE_SERIES}
                    width={chartWidth}
                    height={92}
                    max={52}
                    area
                    dot
                    show
                  />
                </div>
              </div>
            )}
          </Stage>
        </div>
      }
    >
      {t('stageshow.salesTileDesc')}
    </Tile>
  );
}

export function FarmketBentoGrid() {
  return (
    <div className="fk-bento farmket-look">
      <div className="fk-bento-grid">
        <CropLifecycleTile />
        <DirectPricingTile />
        <GrowerChatTile />
        <OrderFulfillmentTile />
        <SalesChartTile />
      </div>
    </div>
  );
}
