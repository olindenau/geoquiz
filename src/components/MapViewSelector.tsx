import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { MAP_VIEW_OPTIONS, type MapViewMode } from '../lib/mapView';
import { colors } from '../theme';

type MapViewSelectorProps = {
  value: MapViewMode;
  onChange: (value: MapViewMode) => void;
};

export function MapViewSelector({ value, onChange }: MapViewSelectorProps) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>Kartenansicht</Text>
      <View style={styles.options}>
        {MAP_VIEW_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="button"
              accessibilityLabel={`Kartenansicht ${option.label}`}
              accessibilityState={{ selected }}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.option,
                selected && styles.selected,
                pressed && styles.pressed,
              ]}
            >
              <Text style={[styles.optionText, selected && styles.selectedText]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  label: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  options: {
    flexDirection: 'row',
    gap: 8,
  },
  option: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    paddingVertical: 8,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 10,
    backgroundColor: colors.surface,
  },
  selected: {
    backgroundColor: colors.primary,
  },
  pressed: {
    opacity: 0.7,
  },
  optionText: {
    color: colors.primaryDark,
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  selectedText: {
    color: colors.white,
  },
});
