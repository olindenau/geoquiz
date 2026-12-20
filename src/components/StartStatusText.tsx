import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { useGame } from '../state/GameContext';
import { colors } from '../theme';

export function StartStatusText() {
  const { isStarting, startStep } = useGame();
  if (!isStarting && !startStep) {
    return null;
  }

  const text =
    startStep === 'permission'
      ? 'Standortfreigabe wird benötigt …'
      : startStep === 'location'
        ? 'Aktueller Standort wird gesucht …'
        : startStep === 'questions'
          ? 'Fragen werden ausgewählt …'
          : startStep === 'geocheck'
            ? 'Fragepunkte werden auf Wasser und Landesgrenzen geprüft …'
            : 'Runde wird vorbereitet …';

  return (
    <Text accessibilityLiveRegion="polite" style={styles.text}>
      {text}
    </Text>
  );
}

const styles = StyleSheet.create({
  text: {
    color: colors.muted,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
});
