import { useTheme } from '@/context';
import farmerImg from '@/assets/images/hero/indian_farmer.png';
import buyerImg from '@/assets/images/hero/young_buyer.png';
import {
  Check,
  Connector,
  Meter,
  Stage,
  States,
  Text,
  type Act,
} from './kit';
import './farmket-look.css';
import './farmer-buyer-story-stage.css';

interface StoryState {
  step: 0 | 1 | 2 | 3 | 4;
}

const INITIAL_STATE: StoryState = { step: 0 };
const POSTER_STATE: StoryState = { step: 4 };

const script = async (a: Act<StoryState>) => {
  await a.wait(650);

  a.mark('ordered');
  await a.set({ step: 1 });
  await a.wait(1250);

  a.mark('packed');
  await a.set({ step: 2 });
  await a.wait(1150);

  a.mark('transit');
  await a.set({ step: 3 });
  await a.wait(1250);

  a.mark('fulfilled');
  await a.set({ step: 4 });
  await a.wait(2600);

  // Caused orderly unwind back to opening state before next cycle
  a.mark('reset');
  await a.set({ step: 0 });
  await a.wait(900);
};

export const FarmerBuyerStoryStage = () => {
  const { isDark } = useTheme();

  return (
    <div className="fk-story-stage farmket-look">
      <Stage<StoryState>
        unframed
        width={576}
        height={424}
        compact={{ below: 540, width: 358, height: 312 }}
        theme={isDark ? 'dark' : 'light'}
        initial={INITIAL_STATE}
        poster={POSTER_STATE}
        script={script}
        aria-label="Illustrative farm-to-buyer marketplace workflow"
      >
        {(s, rect, layout) => {
          const compact = layout === 'compact';
          const farmerBox = rect('farmer-photo');
          const hubBox = rect('hub-node');
          const buyerBox = rect('buyer-photo');

          const isFarmerActive = s.step >= 1;
          const isHubActive = s.step >= 2;
          const isTransitActive = s.step >= 3;
          const isFulfilled = s.step >= 4;

          return (
            <>
              <div className={`fk-story${compact ? ' fk-story--compact' : ''}`}>
                <div className="fk-story-flow">
                  {/* 1. Farmer Column */}
                  <div className="fk-story-col">
                    <div
                      className="fk-story-photo"
                      data-target="farmer-photo"
                      data-active={isFarmerActive || undefined}
                    >
                      <span className="fk-story-role">
                        <span className="fk-story-dot" aria-hidden />
                        <Text>Farmer</Text>
                      </span>
                      <img
                        src={farmerImg}
                        alt="Farmer holding fresh vegetables"
                      />
                    </div>

                    <div
                      className="fk-story-card"
                      data-active={isFarmerActive || undefined}
                    >
                      <Check on={isFarmerActive} size={compact ? 12 : 16} />
                      <div className="fk-story-card-meta">
                        <Text className="fk-story-card-title">
                          Fresh Vegetables
                        </Text>
                        <States
                          value={isHubActive ? 'packed' : 'rate'}
                          align="start"
                          className="fk-story-card-sub fk-story-card-sub--accent"
                          states={{
                            rate: compact ? 'Direct Rate' : 'Sample · Direct Rate',
                            packed: 'Packed at farm',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* 2. Center Farmket Hub */}
                  <div className="fk-story-hub-col">
                    <div
                      className="fk-story-hub"
                      data-target="hub-node"
                      data-active={isHubActive || undefined}
                    >
                      <svg
                        viewBox="0 0 24 24"
                        width={compact ? 20 : 24}
                        height={compact ? 20 : 24}
                        fill="currentColor"
                        aria-hidden
                      >
                        <path d="M17 8C8 10 5.9 16.17 3.82 21.34l1.89.66.95-2.3c.48.17.98.3 1.34.3C19 20 22 3 22 3c-1 2-8 2.25-13 3.25S2 11.5 2 13.5s1.75 3.75 1.75 3.75C7 8 17 8 17 8Z" />
                      </svg>
                    </div>
                    <Text className="fk-story-hub-label">Farmket Hub</Text>
                    {!compact && (
                      <States
                        value={
                          isFulfilled
                            ? 'done'
                            : isTransitActive
                              ? 'transit'
                              : isHubActive
                                ? 'synced'
                                : 'link'
                        }
                        align="center"
                        className="fk-story-hub-pill"
                        data-active={isHubActive || undefined}
                        states={{
                          link: 'Direct link',
                          synced: 'Order synced',
                          transit: 'In transit',
                          done: 'Delivered',
                        }}
                      />
                    )}
                  </div>

                  {/* 3. Buyer Column */}
                  <div className="fk-story-col">
                    <div
                      className="fk-story-photo"
                      data-target="buyer-photo"
                      data-active={isFulfilled || undefined}
                    >
                      <span className="fk-story-role">
                        <span className="fk-story-dot" aria-hidden />
                        <Text>Buyer</Text>
                      </span>
                      <img
                        src={buyerImg}
                        alt="Customer ordering produce on smartphone"
                      />
                    </div>

                    <div
                      className="fk-story-card"
                      data-active={isFulfilled || undefined}
                    >
                      <Check
                        on={isFulfilled}
                        pending={isTransitActive && !isFulfilled}
                        size={compact ? 12 : 16}
                      />
                      <div className="fk-story-card-meta">
                        <States
                          value={isFulfilled ? 'fulfilled' : 'placed'}
                          align="start"
                          className="fk-story-card-title"
                          states={{
                            placed: 'Order Placed',
                            fulfilled: 'Order Fulfilled',
                          }}
                        />
                        <Text className="fk-story-card-sub">
                          {compact ? 'Direct farm order' : 'Direct farm fulfillment'}
                        </Text>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="fk-story-rule" aria-hidden="true" />

                {/* 4. Sequential 3-Step Delivery Progress Strip */}
                <div className="fk-story-steps">
                  <div className="fk-story-step">
                    <Meter
                      value={isFarmerActive ? 1 : 0}
                      tone="success"
                      className="fk-story-meter"
                    />
                    <span
                      className="ss-text fk-story-step-title"
                      data-active={isFarmerActive || undefined}
                    >
                      1. Ordered
                    </span>
                    {!compact && (
                      <Text className="fk-story-step-sub">
                        Direct from grower
                      </Text>
                    )}
                  </div>

                  <div className="fk-story-step">
                    <Meter
                      value={isHubActive ? 1 : 0}
                      tone="success"
                      className="fk-story-meter"
                    />
                    <span
                      className="ss-text fk-story-step-title"
                      data-active={isHubActive || undefined}
                    >
                      2. Packed
                    </span>
                    {!compact && (
                      <Text className="fk-story-step-sub">
                        Prepared at farm
                      </Text>
                    )}
                  </div>

                  <div className="fk-story-step">
                    <Meter
                      value={isFulfilled ? 1 : isTransitActive ? 0.55 : 0}
                      tone="success"
                      className="fk-story-meter"
                    />
                    <span
                      className="ss-text fk-story-step-title"
                      data-active={isFulfilled || undefined}
                    >
                      3. Fulfilled
                    </span>
                    {!compact && (
                      <Text className="fk-story-step-sub">
                        Tracked in orders
                      </Text>
                    )}
                  </div>
                </div>
              </div>

              {/* Measured StageShow Connectors */}
              {farmerBox && hubBox && (
                <Connector
                  from={{
                    x: farmerBox.x + farmerBox.width + 4,
                    y: hubBox.y + hubBox.height / 2,
                  }}
                  to={{
                    x: hubBox.x - 4,
                    y: hubBox.y + hubBox.height / 2,
                  }}
                  route="straight"
                  arrow
                  show={isFarmerActive}
                  className="fk-story-conn"
                />
              )}

              {hubBox && buyerBox && (
                <Connector
                  from={{
                    x: hubBox.x + hubBox.width + 4,
                    y: hubBox.y + hubBox.height / 2,
                  }}
                  to={{
                    x: buyerBox.x - 4,
                    y: hubBox.y + hubBox.height / 2,
                  }}
                  route="straight"
                  arrow
                  show={isTransitActive}
                  className="fk-story-conn"
                />
              )}
            </>
          );
        }}
      </Stage>
    </div>
  );
};
