import { isSafeTrackingUrl, formatSlotWindow } from '../api/deliverySlots';

describe('Mobile Delivery Slots helpers (P8-LOG-01 / FR-044)', () => {
  it('allows only http/https tracking URLs', () => {
    expect(isSafeTrackingUrl('https://track.farmket.in/ORD123')).toBe(true);
    expect(isSafeTrackingUrl('http://track.example.com/1')).toBe(true);
    expect(isSafeTrackingUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeTrackingUrl('data:text/html,xss')).toBe(false);
    expect(isSafeTrackingUrl('')).toBe(false);
    expect(isSafeTrackingUrl(null)).toBe(false);
  });

  it('formats IST delivery slot windows cleanly', () => {
    expect(formatSlotWindow('07:00:00', '10:00:00')).toBe('07:00–10:00');
    expect(formatSlotWindow('17:00', '20:00')).toBe('17:00–20:00');
    expect(formatSlotWindow('', '')).toBe('');
  });
});
