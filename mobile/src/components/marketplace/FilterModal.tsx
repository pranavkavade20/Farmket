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
import { useI18n } from '../../i18n/I18nContext';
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

const RADIUS_CHOICES: { labelKey: string; value: number | null }[] = [
  { labelKey: 'common.any', value: null },
  { labelKey: 'marketplace.radiusKm', value: 25 },
  { labelKey: 'marketplace.radiusKm', value: 50 },
  { labelKey: 'marketplace.radiusKm', value: 100 },
  { labelKey: 'marketplace.radiusKm', value: 250 },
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
  const { t, plural } = useI18n();

  const sortOptions = [
    { label: t('marketplace.sortNewestFirst'), value: '-created_at', disabled: false },
    { label: t('marketplace.sortTopRated'), value: '-rating', disabled: false },
    { label: t('marketplace.sortNearestCoords'), value: 'distance', disabled: !hasValidCoords },
    { label: t('marketplace.sortMostPopular'), value: '-views', disabled: false },
    { label: t('marketplace.sortPriceLow'), value: 'price', disabled: false },
    { label: t('marketplace.sortPriceHigh'), value: '-price', disabled: false },
  ];

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('marketplace.filterAndSortTitle')}
      subtitle={
        activeFilterCount > 0
          ? plural('marketplace.activeFilterCount', activeFilterCount)
          : t('marketplace.refineListings')
      }
      headerLeft={<FilterIcon size={19} color={colors.brand.primary} />}
      footer={
        <View style={styles.footer}>
          {activeFilterCount > 0 && (
            <AppButton
              title={t('common.reset')}
              variant="outline"
              size="md"
              onPress={onClearFilters}
              style={{ flex: 1, marginRight: 10 }}
            />
          )}
          <AppButton
            title={t('marketplace.applyFilters')}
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
              {t('marketplace.sortByTitle')}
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
              {t('marketplace.qualityAvailability')}
            </AppText>
          </View>

          <View style={styles.switchRow}>
            <View style={{ flex: 1, marginRight: 12 }}>
              <AppText weight="bold">{t('marketplace.organicOnly')}</AppText>
              <AppText variant="caption" color={colors.text.secondary}>
                {t('marketplace.organicFilterDescMobile')}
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
                <AppText weight="bold">{t('marketplace.prebookableHarvests')}</AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  {t('marketplace.prebookableFilterDescMobile')}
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
                <AppText weight="bold">{t('marketplace.verifiedFarmsOnly')}</AppText>
                <AppText variant="caption" color={colors.text.secondary}>
                  {t('marketplace.verifiedFarmsDesc')}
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
                {t('marketplace.availability')}
              </AppText>
              <View style={styles.categoryWrap}>
                {([
                  { label: t('common.all'), value: '' },
                  { label: t('marketplace.inStockNow'), value: 'in_stock' },
                  { label: t('marketplace.preBook'), value: 'prebook' },
                ] as { label: string; value: '' | 'in_stock' | 'prebook' }[]).map((opt) => {
                  const selected = availability === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value || 'all'}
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
                  label={t('marketplace.minPriceLabel')}
                  value={minPrice}
                  onChangeText={onChangeMinPrice}
                  keyboardType="numeric"
                  placeholder="0"
                />
              </View>
              <View style={styles.coordField}>
                <AppInput
                  label={t('marketplace.maxPriceLabel')}
                  value={maxPrice}
                  onChangeText={onChangeMaxPrice}
                  keyboardType="numeric"
                  placeholder={t('common.any')}
                />
              </View>
            </View>
          ) : null}

          {onSelectMinRating ? (
            <View style={{ marginTop: 10 }}>
              <AppText variant="caption" color={colors.text.secondary}>
                {t('marketplace.minRating')}
              </AppText>
              <View style={styles.categoryWrap}>
                {([
                  { label: t('common.any'), value: null },
                  { label: t('marketplace.ratingUp', { rating: 4 }), value: 4 },
                  { label: t('marketplace.ratingUp', { rating: 3 }), value: 3 },
                ] as { label: string; value: number | null }[]).map((opt) => {
                  const selected = minRating === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value ?? 'any'}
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
                {t('marketplace.locationAndDistance').toUpperCase()}
              </AppText>
            </View>

            <AppInput
              label={t('marketplace.locationLabel')}
              value={locationFilter}
              onChangeText={onChangeLocationFilter}
              placeholder={t('marketplace.locationPlaceholderMobile')}
            />

            {onChangeLatInput && onChangeLngInput ? (
              <View style={styles.coordRow}>
                <View style={styles.coordField}>
                  <AppInput
                    label={t('profile.latitudeOptionalLabel')}
                    value={latInput}
                    onChangeText={onChangeLatInput}
                    keyboardType="numeric"
                    placeholder="19.9975"
                  />
                </View>
                <View style={styles.coordField}>
                  <AppInput
                    label={t('profile.longitudeOptionalLabel')}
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
                  {t('marketplace.searchRadius')}
                </AppText>
                <View style={styles.categoryWrap}>
                  {RADIUS_CHOICES.map((opt) => {
                    const selected = radiusKm === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.value ?? 'any'}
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
                          {opt.value === null ? t(opt.labelKey) : t(opt.labelKey, { km: opt.value })}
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
            {t('marketplace.categories').toUpperCase()}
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
                {t('marketplace.allCategories')}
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
