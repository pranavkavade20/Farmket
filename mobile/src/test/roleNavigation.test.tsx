import React from 'react';
import { render } from '@testing-library/react-native';
import { BottomTabBar } from '../components/navigation/BottomTabBar';

const mockUseAuth = jest.fn();

jest.mock('../context/AuthContext', () => ({
  useAuth: () => mockUseAuth(),
}));

jest.mock('../context/ThemeContext', () => ({
  useTheme: () => ({
    colors: {
      brand: { primary: '#16C85A', text: '#075E45', soft: '#E6F9F0' },
      background: { surface: '#FFFFFF', container: '#F1F5F3' },
      border: { subtle: '#E2E8F0' },
      text: { secondary: '#475569', onPrimary: '#FFFFFF', muted: '#64748B' },
      status: { danger: '#EF4444' },
      semantic: {
        primaryContainer: '#E6F9F0',
        onPrimaryContainer: '#075E45',
        secondaryContainer: '#E6F9F0',
        onSecondaryContainer: '#075E45',
      },
    },
    shadows: { card: {} },
  }),
}));

jest.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: undefined }),
}));

const routeList = [
  { key: 'index-1', name: 'index', params: undefined },
  { key: 'search-1', name: 'search', params: undefined },
  { key: 'farmer-products-1', name: 'farmer-products', params: undefined },
  { key: 'orders-1', name: 'orders', params: undefined },
  { key: 'chat-1', name: 'chat', params: undefined },
  { key: 'profile-1', name: 'profile', params: undefined },
];

const descriptors = Object.fromEntries(
  routeList.map((route) => [route.key, { options: {} }])
) as never;

const mockNavigation = {
  emit: jest.fn(() => ({ defaultPrevented: false })),
  navigate: jest.fn(),
} as never;

describe('Mobile Role-Scoped BottomTabBar Navigation', () => {
  it('renders Marketplace tab and excludes Farmer Products & Admin tabs for Buyers', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 10, user_type: 'buyer' },
    });

    const { queryByText } = await render(
      <BottomTabBar
        state={{ index: 0, routes: routeList } as never}
        descriptors={descriptors}
        navigation={mockNavigation}
        insets={{ top: 0, bottom: 0, left: 0, right: 0 }}
      />
    );

    expect(queryByText('Home')).toBeTruthy();
    expect(queryByText('Marketplace')).toBeTruthy();
    expect(queryByText('Orders')).toBeTruthy();
    expect(queryByText('Chat')).toBeTruthy();
    expect(queryByText('Profile')).toBeTruthy();
    expect(queryByText('Products')).toBeNull();
    expect(queryByText('Admin')).toBeNull();
  });

  it('renders Products tab and excludes Buyer Marketplace tab for Farmers', async () => {
    mockUseAuth.mockReturnValue({
      user: { id: 5, user_type: 'farmer' },
    });

    const { queryByText } = await render(
      <BottomTabBar
        state={{ index: 0, routes: routeList } as never}
        descriptors={descriptors}
        navigation={mockNavigation}
        insets={{ top: 0, bottom: 0, left: 0, right: 0 }}
      />
    );

    expect(queryByText('Home')).toBeTruthy();
    expect(queryByText('Products')).toBeTruthy();
    expect(queryByText('Orders')).toBeTruthy();
    expect(queryByText('Chat')).toBeTruthy();
    expect(queryByText('Profile')).toBeTruthy();
    expect(queryByText('Marketplace')).toBeNull();
    expect(queryByText('Admin')).toBeNull();
  });
});
