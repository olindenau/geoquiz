import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';
import { PrimaryButton } from './PrimaryButton';

type ScoreHeaderProps = {
  answeredCount: number;
  correctCount: number;
  total?: number;
  onOpenSettings?: () => void;
};

export function ScoreHeader({
  answeredCount,
  correctCount,
  total = 5,
  onOpenSettings,
}: ScoreHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.titleRow}>
        <Text style={styles.title}>GeoQuiz</Text>
        {onOpenSettings && <PrimaryButton label="Menü" variant="secondary" onPress={onOpenSettings} />}
      </View>
      <View style={styles.scoreRow}>
        <Text style={styles.score}>Punkte: {answeredCount}/{total}</Text>
        <Text style={styles.score}>Richtig: {correctCount}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 6,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  score: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
});
