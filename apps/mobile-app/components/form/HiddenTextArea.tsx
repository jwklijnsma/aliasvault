import { MaterialIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, TouchableOpacity, View } from 'react-native';

import { useColors } from '@/hooks/useColorScheme';

import { ResizableTextArea } from '@/components/form/ResizableTextArea';
import { ThemedText } from '@/components/themed/ThemedText';

type HiddenTextAreaProps = {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  onRemove?: () => void;
  testID?: string;
}

/**
 * Secret text of several lines. React Native cannot mask a multi-line input, so a saved value shows as dots until it is revealed for editing.
 */
export const HiddenTextArea: React.FC<HiddenTextAreaProps> = ({ label, value, onChangeText, onRemove, testID }): React.ReactNode => {
  const colors = useColors();
  const { t } = useTranslation();
  const [isVisible, setIsVisible] = useState(value === '');

  if (isVisible) {
    return <ResizableTextArea label={label} value={value} onChangeText={onChangeText} onRemove={onRemove} testID={testID} />;
  }

  const styles = StyleSheet.create({
    box: {
      alignItems: 'center',
      backgroundColor: colors.background,
      borderColor: colors.accentBorder,
      borderRadius: 6,
      borderWidth: 1,
      flexDirection: 'row',
      justifyContent: 'space-between',
      padding: 10,
    },
    container: {
      marginBottom: 6,
    },
    dots: {
      color: colors.text,
      fontSize: 16,
    },
    label: {
      color: colors.textMuted,
      fontSize: 12,
      marginBottom: 4,
    },
  });

  return (
    <View style={styles.container}>
      <ThemedText style={styles.label}>{label}</ThemedText>
      <TouchableOpacity style={styles.box} onPress={() => setIsVisible(true)} accessibilityRole="button" accessibilityLabel={t('common.showPassword')} testID={testID}>
        <ThemedText style={styles.dots}>{'•'.repeat(12)}</ThemedText>
        <MaterialIcons name="visibility" size={20} color={colors.primary} />
      </TouchableOpacity>
    </View>
  );
};
