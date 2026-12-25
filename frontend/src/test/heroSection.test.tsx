import { Provider } from 'react-redux';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { store } from '@/app/store';
import { HeroSection } from '@/components/sections/HeroSection';

const renderWithProviders = (ui: React.ReactElement) =>
  render(<Provider store={store}>{ui}</Provider>);

describe('HeroSection', () => {
  beforeEach(() => {
    if (typeof window.ResizeObserver === 'undefined') {
      window.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
    if (typeof window.IntersectionObserver === 'undefined') {
      window.IntersectionObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof IntersectionObserver;
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders editorial headline, supporting description, journey stage, and benefits without a hero search bar', () => {
    renderWithProviders(
      <MemoryRouter>
        <HeroSection />
      </MemoryRouter>
    );

    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Connecting\s*Farms to Markets\.\s*Bringing Freshness to You\./i,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByText(
        /Discover fresh farm produce, connect directly with growers, and enjoy fair pricing — no middlemen\./i
      )
    ).toBeInTheDocument();

    expect(screen.queryByRole('search')).not.toBeInTheDocument();

    expect(
      screen.getByRole('region', {
        name: /Farmket direct farmer-to-buyer produce journey/i,
      })
    ).toBeInTheDocument();

    expect(screen.getByText('Direct Farm Pricing')).toBeInTheDocument();
    expect(screen.getByText('Fresh & Healthy Produce')).toBeInTheDocument();
    expect(screen.getByText('Support Local Farmers')).toBeInTheDocument();
  });

  it('shows static complete journey state when prefers-reduced-motion is enabled and renders optional stats', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    renderWithProviders(
      <MemoryRouter>
        <HeroSection stats={{ farmers: 240, ordersFulfilled: 1200 }} />
      </MemoryRouter>
    );

    expect(screen.getAllByText('Fresh from the farm').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Connecting farmers and buyers').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Order placed successfully').length).toBeGreaterThan(0);
    expect(screen.getByText(/240\+ farmers selling direct/i)).toBeInTheDocument();
  });
});
