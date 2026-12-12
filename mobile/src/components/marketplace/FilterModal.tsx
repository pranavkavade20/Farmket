import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
} from 'react-native';
import { AppInput, AppText, AppButton, BottomSheet } from '../ui';
import { useTheme } from '../../context/ThemeContext';
import type { Category } from '../../api/products';
import { Check, ArrowDownUp, Filter as FilterIcon, MapPin, Sparkles } from 'lucide-react-native';

interface FilterModalProps {
  visible: boolean;
  onClose: () => void;
  categories: Category[];
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  organicOnly: boolean;
  onToggleOrganic: (val: boolean) => void;
  prebookableOnly?: boolean;
  onTogglePrebookable?: (val: boolean) => void;
  verifiedFarmerOnly?: boolean;
  onToggleVerifiedFarmer?: (val: boolean) => void;
  availability?: '' | 'in_stock' | 'prebook';
  onSelectAvailability?: (val: '' | 'in_stock' | 'prebook') => void;
  minPrice?: string;
  maxPrice?: string;
  onChangeMinPrice?: (val: string) => void;
  onChangeMaxPrice?: (val: string) => void;
  minRating?: number | null;
  onSelectMinRating?: (val: number | null) => void;
  locationFilter?: string;
  onChangeLocationFilter?: (val: string) => void;
  latInput?: string;
  lngInput?: string;
  onChangeLatInput?: (val: string) => void;
  onChangeLngInput?: (val: string) => void;
  radiusKm?: number | null;
  onSelectRadiusKm?: (val: number | null) => void;
  hasValidCoords?: boolean;
  sortBy: string;
  onSelectSort: (val: string) => void;
  onClearFilters: () => void;
  activeFilterCount: number;
}

const RADIUS_CHOICES: { label: string; value: number | null }[] = [
  { label: 'Any', value: null },
  { label: '25 km', value: 25 },
  { label: '50 km', value: 50 },
  { label: '100 km', value: 100 },
  { label: '250 km', value: 250 },
];

export const FilterModal: React.FC<FilterModalProps> = ({
  visible,
  onClose,
  categories,
  selectedCategory,
  onSelectCategory,
  organicOnly,
  onToggleOrganic,
  prebookableOnly = false,
  onTogglePrebookable,
  verifiedFarmerOnly = false,
  onToggleVerifiedFarmer,
  availability = '',
  onSelectAvailability,
  minPrice = '',
  maxPrice = '',
  onChangeMinPrice,
  onChangeMaxPrice,
  minRating = null,
  onSelectMinRating,
  locationFilter = '',
  onChangeLocationFilter,
  latInput = '',
  lngInput = '',
  onChangeLatInput,
  onChangeLngInput,
  radiusKm = null,
  onSelectRadiusKm,
  hasValidCoords = false,
  sortBy,
  onSelectSort,
  onClearFilters,
  activeFilterCount,
}) => {
  const { colors, radius } = useTheme();

  const sortOptions = [
    { label: 'Newest First', value: '-created_at', disabled: false },
    { label: 'Top Rated', value: '-rating', disabled: false },
    { label: 'Nearest First (requires coordinates)', value: 'distance', disabled: !hasValidCoords },
    { label: 'Most Popular', value: '-views', disabled: false },
    { label: 'Price: Low to High', value: 'price', disabled: false },
    { label: 'Price: High to Low', value: '-price', disabled: false },
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Filter & Sort"
      subtitle={
        activeFilterCount > 0
          ? `${activeFilterCount} active filter${activeFilterCount === 1 ? '' : 's'}`
          : 'Refine marketplace listings'
      }
      headerLeft={<FilterIcon size={19} color={colors.brand.primary} />}
      footer={
        <View style={styles.footer}>
          {activeFilterCount > 0 && (
            <AppButton
              title="Reset"
              variant="outline"
              size="md"
              onPress={onClearFilters}
              style={{ flex: 1, marginRight: 10 }}
            />
          )}
          <AppButton
            title="Apply Filters"
            variant="primary"
            size="md"
            onPress={onClose}
            style={{ flex: activeFilterCount > 0 ? 2 : 1 }}
          />
        </View>
      }
    >
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 16 }}
      >
        {/* Sort Options */}
        <View
          style={[styles.section, { borderBottomColor: colors.border.subtle }]}
        >
          <View style={styles.sectionHeader}>
            <ArrowDownUp
              size={15}
              color={colors.text.secondary}
              style={{ marginRight: 6 }}
            />
            <AppText
              variant="label"
              weight="bold"
              color={colors.text.secondary}
              style={styles.sectionTitle}
            >
              SORT BY
            </AppText>
          </View>
          <View style={styles.sortList}>
            {sortOptions.map((opt) => {
              const isSelected = sortBy === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  disabled={opt.disabled}
                  style={[
                    styles.sortItem,
                    {
                      borderRadius: radius.md,
                      opacity: opt.disabled ? 0.5 : 1,
                      backgroundColor: isSelected
                        ? colors.semantic.primaryContainer
                        : colors.background.container,
                      borderColor: isSelected
                        ? colors.brand.primary
                        : colors.border.subtle,
                    },
                  ]}
                  onPress={() => onSelectSort(opt.value)}
                  activeOpacity={0.75}
                >
                  <AppText
                    weight={isSelected ? 'bold' : 'medium'}
                    color={
                      isSelected
                        ? colors.semantic.onPrimaryContainer
                        : colors.text.primary
                    }
                  >
                    {opt.label}
                  </AppText>
                  {isSelected && (
                    <Check
                      size={18}
                      color={colors.semantic.onPrimaryContainer}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Quality & Availability Filters */}
        <View
          style={[styles.section, { borderBottomColor: colors.border.subtle }]}
        >
          <View style={styles.sectionHeader}>
            <Sparkles
              size={15}
              color={colors.text.secondary}
              style={{ marginRight: 6 }}
            />
            <AppText
              variant="label"
              weight="bold"
              color={colors.text.secondary}
              style={styles.sectionTitle}
            >
              QUALITY & AVAILABILITY
            </AppText>
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <AppText weight="bold">Organic Only</AppText>
              <AppText variant="caption" color={colors.text.secondary}>
                Show certified chemical-free produce
              </AppText>
            </View>
            <Switch
              value={organicOnly}
              onValueChange={onToggleOrganic}
              trackColor={{
                false: colors.border.strong,
                true: colors.brand.primary,
              }}
              thumbColor="#FFFFFF"
            />
          </View>

          {onTogglePrebookable && (
            <View style={[styles.switchRow, { marginTop: 14 }]}>
              <View style={{ flex: 1, marginRight: 12 }}>
                <AppText weight="bold">Pre-Bookable Harvests</AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  Reserve upcoming crops before harvest
                </AppText>
              </View>
              <Switch
                value={prebookableOnly}
                onValueChange={onTogglePrebookable}
                trackColor={{
                  false: colors.border.strong,
                  true: colors.brand.primary,
                }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}

          {onToggleVerifiedFarmer && (
            <View style={[styles.switchRow, { marginTop: 14 }]}>
              <View style={{ flex: 1, marginRight: 12 }}>
                <AppText weight="bold">Verified Farms Only</AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  Admin-verified Farmket producers
                </AppText>
              </View>
              <Switch
                value={verifiedFarmerOnly}
                onValueChange={onToggleVerifiedFarmer}
                trackColor={{
                  false: colors.border.strong,
                  true: colors.brand.primary,
                }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}

          {onSelectAvailability && (
            <View style={{ marginTop: 14 }}>
              <AppText variant="caption" color={colors.text.secondary}>
                Availability
              </AppText>
              <View style={styles.categoryWrap}>
                {([
                  { label: 'All', value: '' },
                  { label: 'In Stock Now', value: 'in_stock' },
                  { label: 'Pre-Book', value: 'prebook' },
                ] as { label: string; value: '' | 'in_stock' | 'prebook' }[]).map((opt) => {
                  const selected = availability === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      style={[
                        styles.catChip,
                        {
                          borderRadius: radius.pill,
                          backgroundColor: selected
                            ? colors.semantic.primaryContainer
                            : colors.background.container,
                          borderColor: selected ? colors.brand.primary : colors.border.subtle,
                        },
                      ]}
                      onPress={() => onSelectAvailability(opt.value)}
                      activeOpacity={0.75}
                    >
                      <AppText
                        variant="caption"
                        weight={selected ? 'bold' : 'medium'}
                        color={selected ? colors.semantic.onPrimaryContainer : colors.text.primary}
                      >
                        {opt.label}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {onChangeMinPrice && onChangeMaxPrice ? (
            <View style={styles.coordRow}>
              <View style={styles.coordField}>
                <AppInput
                  label="Min Price (₹)"
                  value={minPrice}
                  onChangeText={onChangeMinPrice}
                  keyboardType="numeric"
                  placeholder="0"
                />
              </View>
              <View style={styles.coordField}>
                <AppInput
                  label="Max Price (₹)"
                  value={maxPrice}
                  onChangeText={onChangeMaxPrice}
                  keyboardType="numeric"
                  placeholder="Any"
                />
              </View>
            </View>
          ) : null}

          {onSelectMinRating ? (
            <View style={{ marginTop: 10 }}>
              <AppText variant="caption" color={colors.text.secondary}>
                Minimum Rating
              </AppText>
              <View style={styles.categoryWrap}>
                {([
                  { label: 'Any', value: null },
                  { label: '4★ & up', value: 4 },
                  { label: '3★ & up', value: 3 },
                ] as { label: string; value: number | null }[]).map((opt) => {
                  const selected = minRating === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      style={[
                        styles.catChip,
                        {
                          borderRadius: radius.pill,
                          backgroundColor: selected
                            ? colors.semantic.primaryContainer
                            : colors.background.container,
                          borderColor: selected ? colors.brand.primary : colors.border.subtle,
                        },
                      ]}
                      onPress={() => onSelectMinRating(opt.value)}
                      activeOpacity={0.75}
                    >
                      <AppText
                        variant="caption"
                        weight={selected ? 'bold' : 'medium'}
                        color={selected ? colors.semantic.onPrimaryContainer : colors.text.primary}
                      >
                        {opt.label}
                      </AppText>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}
        </View>

        {/* Location & Proximity */}
        {onChangeLocationFilter ? (
          <View
            style={[styles.section, { borderBottomColor: colors.border.subtle }]}
          >
            <View style={styles.sectionHeader}>
              <MapPin
                size={15}
                color={colors.text.secondary}
                style={{ marginRight: 6 }}
              />
              <AppText
                variant="label"
                weight="bold"
                color={colors.text.secondary}
                style={styles.sectionTitle}
              >
                LOCATION & DISTANCE
              </AppText>
            </View>

            <AppInput
              label="District or City"
              value={locationFilter}
              onChangeText={onChangeLocationFilter}
              placeholder="e.g., Nashik, Pune"
            />

            {onChangeLatInput && onChangeLngInput ? (
              <View style={styles.coordRow}>
                <View style={styles.coordField}>
                  <AppInput
                    label="Latitude (Optional)"
                    value={latInput}
                    onChangeText={onChangeLatInput}
                    keyboardType="numeric"
                    placeholder="19.9975"
                  />
                </View>
                <View style={styles.coordField}>
                  <AppInput
                    label="Longitude (Optional)"
                    value={lngInput}
                    onChangeText={onChangeLngInput}
                    keyboardType="numeric"
                    placeholder="73.7898"
                  />
                </View>
              </View>
            ) : null}

            {hasValidCoords && onSelectRadiusKm ? (
              <View style={{ marginTop: 10 }}>
                <AppText variant="caption" color={colors.text.secondary}>
                  Search radius
                </AppText>
                <View style={styles.categoryWrap}>
                  {RADIUS_CHOICES.map((opt) => {
                    const selected = radiusKm === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.label}
                        style={[
                          styles.catChip,
                          {
                            borderRadius: radius.pill,
                            backgroundColor: selected
                              ? colors.semantic.primaryContainer
                              : colors.background.container,
                            borderColor: selected
                              ? colors.brand.primary
                              : colors.border.subtle,
                          },
                        ]}
                        onPress={() => onSelectRadiusKm(opt.value)}
                        activeOpacity={0.75}
                      >
                        <AppText
                          variant="caption"
                          weight={selected ? 'bold' : 'medium'}
                          color={
                            selected
                              ? colors.semantic.onPrimaryContainer
                              : colors.text.primary
                          }
                        >
                          {opt.label}
                        </AppText>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ) : null}
          </View>
        ) : null}

        {/* Category Filter */}
        <View style={styles.sectionLast}>
          <AppText
            variant="label"
            weight="bold"
            color={colors.text.secondary}
            style={styles.sectionTitle}
          >
            CATEGORIES
          </AppText>
          <View style={styles.categoryWrap}>
            <TouchableOpacity
              style={[
                styles.catChip,
                {
                  borderRadius: radius.pill,
                  backgroundColor: !selectedCategory
                    ? colors.semantic.primaryContainer
                    : colors.background.container,
                  borderColor: !selectedCategory
                    ? colors.brand.primary
                    : colors.border.subtle,
                },
              ]}
              onPress={() => onSelectCategory('')}
              activeOpacity={0.75}
            >
              <AppText
                variant="caption"
                weight={!selectedCategory ? 'bold' : 'medium'}
                color={
                  !selectedCategory
                    ? colors.semantic.onPrimaryContainer
                    : colors.text.primary
                }
              >
                All Categories
              </AppText>
            </TouchableOpacity>
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.slug;
              return (
                <TouchableOpacity
                  key={cat.id}
                  style={[
                    styles.catChip,
                    {
                      borderRadius: radius.pill,
                      backgroundColor: isSelected
                        ? colors.semantic.primaryContainer
                        : colors.background.container,
                      borderColor: isSelected
                        ? colors.brand.primary
                        : colors.border.subtle,
                    },
                  ]}
                  onPress={() => onSelectCategory(isSelected ? '' : cat.slug)}
                  activeOpacity={0.75}
                >
                  <AppText
                    variant="caption"
                    weight={isSelected ? 'bold' : 'medium'}
                    color={
                      isSelected
                        ? colors.semantic.onPrimaryContainer
                        : colors.text.primary
                    }
                  >
                    {cat.name}
                  </AppText>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    maxHeight: 460,
  },
  section: {
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  sectionLast: {
    paddingVertical: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    letterSpacing: 0.5,
  },
  sortList: {
    gap: 8,
  },
  sortItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderWidth: 1,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  catChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
  },
  footer: {
    flexDirection: 'row',
  },
  coordRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  coordField: {
    flex: 1,
  },
});
