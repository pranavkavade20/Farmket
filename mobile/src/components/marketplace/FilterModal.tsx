import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Switch,
} from 'react-native';
import { AppText, AppButton, BottomSheet } from '../ui';
import { useTheme } from '../../context/ThemeContext';
import type { Category } from '../../api/products';
import { Check, ArrowDownUp, Filter as FilterIcon, Sparkles } from 'lucide-react-native';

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
  sortBy: string;
  onSelectSort: (val: string) => void;
  onClearFilters: () => void;
  activeFilterCount: number;
}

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
  sortBy,
  onSelectSort,
  onClearFilters,
  activeFilterCount,
}) => {
  const { colors, radius } = useTheme();

  const sortOptions = [
    { label: 'Newest First', value: '-created_at' },
    { label: 'Most Popular', value: '-views' },
    { label: 'Price: Low to High', value: 'price' },
    { label: 'Price: High to Low', value: '-price' },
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
                  style={[
                    styles.sortItem,
                    {
                      borderRadius: radius.md,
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
        </View>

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
});
