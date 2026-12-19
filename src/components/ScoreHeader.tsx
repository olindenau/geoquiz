import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

type ScoreHeaderProps = {
  answeredCount: number;
  correctCount: number;
  total?: number;
};

export function ScoreHeader({ answeredCount, correctCount, total = 5 }: ScoreHeaderProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.title}>GeoQuiz</Text>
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
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 6,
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
