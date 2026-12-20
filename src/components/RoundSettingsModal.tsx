import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import type { MapViewMode } from '../lib/mapView';
import {
  getRoundSettingsError,
  parseRoundSettings,
  type RoundSettings,
} from '../lib/round';
import { colors } from '../theme';
import { MapViewSelector } from './MapViewSelector';
import { PrimaryButton } from './PrimaryButton';
import { RoundSettingsFields } from './RoundSettingsFields';

type RoundSettingsModalProps = {
  visible: boolean;
  settings: RoundSettings;
  maxPointCount: number;
  mapView: MapViewMode;
  onMapViewChange: (value: MapViewMode) => void;
  onClose: () => void;
  onApply: (settings: RoundSettings) => Promise<void>;
  onEndRound: () => void;
  onOpenQuestions: () => void;
  notificationsEnabled: boolean;
  onNotificationsChange: (enabled: boolean) => void;
};

export function RoundSettingsModal({
  visible,
  settings,
  maxPointCount,
  mapView,
  onMapViewChange,
  onClose,
  onApply,
  onEndRound,
  onOpenQuestions,
  notificationsEnabled,
  onNotificationsChange,
}: RoundSettingsModalProps) {
  const [radiusInput, setRadiusInput] = useState(String(settings.radiusMeters));
  const [pointCountInput, setPointCountInput] = useState(String(settings.pointCount));
  const [questionRadiusInput, setQuestionRadiusInput] = useState(
    String(settings.questionRadiusMeters),
  );
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  const updateValue = (setter: (value: string) => void, value: string) => {
    setter(value);
    setValidationError(null);
  };

  const handleApply = async () => {
    if (isApplying) {
      return;
    }

    const nextSettings = parseRoundSettings(
      radiusInput,
      pointCountInput,
      questionRadiusInput,
    );
    const settingsError = getRoundSettingsError(nextSettings, maxPointCount);
    if (settingsError) {
      setValidationError(settingsError);
      return;
    }

    setIsApplying(true);
    try {
      await onApply(nextSettings);
    } catch {
      setValidationError('Die neue Runde konnte nicht gestartet werden. Bitte versuche es erneut.');
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      statusBarTranslucent
      onRequestClose={isApplying ? () => undefined : onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>Menü</Text>
            <MapViewSelector value={mapView} onChange={onMapViewChange} />
            <Text style={styles.description}>
              Die Kartenansicht wechselt sofort, ohne die laufende Runde neu zu starten.
            </Text>
            <View style={styles.notificationRow}>
              <Text style={styles.notificationLabel}>Benachrichtigung bei Fragepunkt</Text>
              <Switch
                accessibilityLabel="Benachrichtigung bei Fragepunkt aktivieren"
                value={notificationsEnabled}
                onValueChange={onNotificationsChange}
              />
            </View>
            <Text style={styles.sectionTitle}>Neue Runde</Text>
            <Text style={styles.description}>
              Beim Übernehmen werden die Werte geändert und eine neue Runde um deinen aktuellen
              Standort gestartet. Der aktuelle Spielstand wird zurückgesetzt.
            </Text>
            <RoundSettingsFields
              radiusInput={radiusInput}
              pointCountInput={pointCountInput}
              questionRadiusInput={questionRadiusInput}
              maxPointCount={maxPointCount}
              disabled={isApplying}
              onRadiusChange={(value) => updateValue(setRadiusInput, value)}
              onPointCountChange={(value) => updateValue(setPointCountInput, value)}
              onQuestionRadiusChange={(value) => updateValue(setQuestionRadiusInput, value)}
            />
            {validationError && <Text style={styles.error}>{validationError}</Text>}
            <PrimaryButton
              label={isApplying ? 'Runde wird gestartet …' : 'Neue Runde starten'}
              onPress={handleApply}
              disabled={isApplying}
            />
            <PrimaryButton
              label="Fragen & Kategorien"
              variant="secondary"
              onPress={onOpenQuestions}
              disabled={isApplying}
            />
            <PrimaryButton
              label="Spiel beenden"
              variant="danger"
              onPress={onEndRound}
              disabled={isApplying}
            />
            <PrimaryButton
              label="Abbrechen"
              variant="secondary"
              onPress={onClose}
              disabled={isApplying}
            />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '92%',
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.border,
  },
  content: {
    padding: 20,
    gap: 16,
  },
  title: {
    color: colors.text,
    fontSize: 28,
    fontWeight: '900',
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '800',
  },
  description: {
    color: colors.muted,
    fontSize: 17,
    lineHeight: 24,
  },
  notificationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  notificationLabel: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
  },
  error: {
    color: colors.danger,
    fontSize: 17,
    lineHeight: 24,
    backgroundColor: colors.dangerBackground,
    padding: 12,
    borderRadius: 10,
  },
});
