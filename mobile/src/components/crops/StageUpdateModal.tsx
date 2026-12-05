import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ScrollView,
} from 'react-native';
import { AppText, AppButton, AppBadge, BottomSheet } from '../ui';
import { useTheme } from '../../context/ThemeContext';
import { updateCropStage, CropGrowth, CropStageType } from '../../api/crops';
import { normalizeApiError } from '../../api/client';
import { Sprout, Check } from 'lucide-react-native';

interface StageUpdateModalProps {
  visible: boolean;
  onClose: () => void;
  crop: CropGrowth;
  onSuccess: () => void;
}

export const StageUpdateModal: React.FC<StageUpdateModalProps> = ({
  visible,
  onClose,
  crop,
  onSuccess,
}) => {
  const { colors, radius } = useTheme();
  const [stageOverride, setStageOverride] = useState<CropStageType | null>(null);
  const selectedStage = stageOverride ?? crop.stage;
  const [remarks, setRemarks] = useState('');
  const [loading, setLoading] = useState(false);

  const handleClose = () => {
    setStageOverride(null);
    setRemarks('');
    onClose();
  };

  const stages: { stage: CropStageType; label: string; desc: string }[] = [
    {
      stage: 'PLANTED',
      label: 'Planted',
      desc: 'Seeds sown, germination in progress (25%)',
    },
    {
      stage: 'GROWING',
      label: 'Growing',
      desc: 'Vegetative growth & crop care (50%)',
    },
    {
      stage: 'NEAR_HARVEST',
      label: 'Near Harvest',
      desc: 'Maturing crops, pre-booking active (75%)',
    },
    {
      stage: 'HARVESTED',
      label: 'Harvested',
      desc: 'Harvest complete, converts yield to live stock (100%)',
    },
  ];

  const handleUpdate = async () => {
    if (selectedStage === crop.stage) {
      onClose();
      return;
    }

    setLoading(true);
    try {
      await updateCropStage(crop.id, {
        stage: selectedStage,
        remarks: remarks.trim() || undefined,
      });
      Alert.alert(
        'Stage Updated',
        `Crop stage updated to ${selectedStage.replace('_', ' ')}. Followers and reserved buyers have been notified.`
      );
      onSuccess();
      setStageOverride(null);
      setRemarks('');
      onClose();
    } catch (err: unknown) {
      Alert.alert(
        'Update Failed',
        normalizeApiError(err, 'Failed to update crop stage.')
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      title="Update Crop Stage"
      subtitle={crop.crop_name || crop.product_details?.name || 'Crop Cycle'}
      headerLeft={<Sprout size={20} color={colors.brand.primary} />}
      footer={
        <AppButton
          title={loading ? 'Updating...' : 'Save Stage Update'}
          onPress={handleUpdate}
          loading={loading}
          fullWidth
          size="lg"
        />
      }
    >
      <ScrollView
        style={styles.content}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 16 }}
      >
        <View style={styles.currentRow}>
          <AppText variant="caption" color={colors.text.secondary}>
            Current Stage:
          </AppText>
          <AppBadge stage={crop.stage} size="sm" label="" />
        </View>

        <View style={styles.stagesList}>
          {stages.map((st) => {
            const isSelected = selectedStage === st.stage;
            return (
              <TouchableOpacity
                key={st.stage}
                style={[
                  styles.stageItem,
                  {
                    borderRadius: radius.lg,
                    backgroundColor: isSelected
                      ? colors.semantic.primaryContainer
                      : colors.background.container,
                    borderColor: isSelected
                      ? colors.brand.primary
                      : colors.border.subtle,
                  },
                ]}
                onPress={() => setStageOverride(st.stage)}
                activeOpacity={0.75}
              >
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <AppBadge stage={st.stage} size="xs" label="" />
                    <AppText weight="bold">{st.label}</AppText>
                  </View>
                  <AppText
                    variant="caption"
                    color={colors.text.secondary}
                    style={{ marginTop: 4 }}
                  >
                    {st.desc}
                  </AppText>
                </View>
                {isSelected && (
                  <View
                    style={[
                      styles.checkCircle,
                      { backgroundColor: colors.brand.primary },
                    ]}
                  >
                    <Check size={14} color={colors.text.onPrimary} strokeWidth={3} />
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        <View style={styles.inputSection}>
          <AppText
            variant="label"
            weight="bold"
            color={colors.text.secondary}
            style={styles.inputLabel}
          >
            REMARKS / PROGRESS NOTES (OPTIONAL)
          </AppText>
          <TextInput
            placeholder="e.g. Irrigation completed, flowering started..."
            placeholderTextColor={colors.text.muted}
            value={remarks}
            onChangeText={setRemarks}
            style={[
              styles.remarksInput,
              {
                backgroundColor: colors.background.main,
                borderColor: colors.border.subtle,
                borderRadius: radius.input,
                color: colors.text.primary,
              },
            ]}
            multiline
            numberOfLines={3}
          />
        </View>
      </ScrollView>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: 20,
    paddingTop: 14,
    maxHeight: 460,
  },
  currentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  stagesList: {
    gap: 10,
    marginBottom: 16,
  },
  stageItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderWidth: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 10,
  },
  inputSection: {
    marginTop: 4,
  },
  inputLabel: {
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  remarksInput: {
    borderWidth: 1,
    padding: 12,
    fontSize: 14,
    minHeight: 72,
    textAlignVertical: 'top',
  },
});
