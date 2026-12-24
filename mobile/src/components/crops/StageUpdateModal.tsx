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
import { useI18n } from '../../i18n/I18nContext';
import { getCropStageLabel } from '../../i18n/labels';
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
  const { t } = useI18n();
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
      label: t('crops.planted'),
      desc: t('cropPlanning.mobilePlantedDesc'),
    },
    {
      stage: 'GROWING',
      label: t('crops.growing'),
      desc: t('cropPlanning.mobileGrowingDesc'),
    },
    {
      stage: 'NEAR_HARVEST',
      label: t('crops.nearHarvest'),
      desc: t('cropPlanning.mobileNearDesc'),
    },
    {
      stage: 'HARVESTED',
      label: t('crops.harvested'),
      desc: t('cropPlanning.mobileHarvestedDesc'),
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
        t('cropPlanning.mobileStageUpdatedTitle'),
        t('cropPlanning.mobileStageUpdatedMsg', {
          stage: getCropStageLabel(t, selectedStage),
        })
      );
      onSuccess();
      setStageOverride(null);
      setRemarks('');
      onClose();
    } catch (err: unknown) {
      Alert.alert(
        t('cropPlanning.mobileStageFailTitle'),
        normalizeApiError(err, t('cropPlanning.stageUpdateError'))
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={handleClose}
      title={t('cropPlanning.stageModalMobileTitle')}
      subtitle={crop.crop_name || crop.product_details?.name || t('crops.growthCycle')}
      headerLeft={<Sprout size={20} color={colors.brand.primary} />}
      footer={
        <AppButton
          title={loading ? t('cropPlanning.updatingBtn') : t('cropPlanning.saveStageUpdateBtn')}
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
            {t('crops.currentStage')}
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
            {t('cropPlanning.remarksCaps')}
          </AppText>
          <TextInput
            placeholder={t('cropPlanning.remarksMobilePlaceholder')}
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
