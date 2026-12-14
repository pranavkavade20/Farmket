import React from 'react';
import { View, StyleSheet, StyleProp, ViewStyle } from 'react-native';
import { Image, ImageStyle } from 'expo-image';
import { AppText } from '../ui/AppText';
import { useTheme } from '../../context/ThemeContext';

interface FarmketLogoProps {
  size?: number;
  showWordmark?: boolean;
  wordmarkSize?: 'sm' | 'md' | 'lg' | 'xl';
  style?: StyleProp<ViewStyle>;
  textColor?: string;
}

export const FarmketLogoIcon: React.FC<{
  size?: number;
  style?: StyleProp<ImageStyle>;
}> = ({ size = 32, style }) => {
  const iconRadius = Math.max(4, Math.round(size * 0.24));

  return (
    <Image
      source={require('../../../assets/images/mobile-farmket.png')}
      style={[
        {
          width: size,
          height: size,
          borderRadius: iconRadius,
          overflow: 'hidden',
        },
        style,
      ]}
      contentFit="contain"
      accessibilityLabel="Farmket"
    />
  );
};

export const FarmketLogo: React.FC<FarmketLogoProps> = ({
  size = 32,
  showWordmark = true,
  wordmarkSize = 'md',
  style,
  textColor,
}) => {
  const { colors } = useTheme();

  const getFontSize = () => {
    switch (wordmarkSize) {
      case 'sm':
        return 18;
      case 'lg':
        return 26;
      case 'xl':
        return 32;
      case 'md':
      default:
        return 22;
    }
  };

  return (
    <View style={[styles.container, style]}>
      <FarmketLogoIcon size={size} />
      {showWordmark && (
        <AppText
          variant="h2"
          weight="bold"
          color={textColor || colors.text.primary}
          style={[
            styles.wordmark,
            {
              fontSize: getFontSize(),
              lineHeight: getFontSize() + 6,
              marginLeft: Math.round(size * 0.28),
            },
          ]}
        >
          Farmket
        </AppText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  wordmark: {
    letterSpacing: -0.5,
  },
});
