import { router } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { clearLogs, readLogs } from '../lib/backgroundLocation';
import { colors } from '../theme';

export default function LogsScreen() {
  const [logs, setLogs] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  const loadLogs = async () => {
    setLoading(true);
    const entries = await readLogs();
    setLogs(entries);
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    void readLogs()
      .then((entries) => {
        if (active) {
          setLogs(entries);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <PrimaryButton label="Zurück" variant="secondary" onPress={() => router.back()} />
        <Text style={styles.title}>Hintergrund-Logs</Text>
        <Text style={styles.description}>
          Diagnose-Logs der Hintergrund-Standortupdates. Diese zeigen ob und wann der
          Hintergrund-Task ausgeführt wird.
        </Text>
        <PrimaryButton
          label="Aktualisieren"
          variant="secondary"
          onPress={() => void loadLogs()}
          disabled={loading}
        />
        <PrimaryButton
          label="Logs löschen"
          variant="danger"
          onPress={async () => {
            await clearLogs();
            await loadLogs();
          }}
          disabled={loading}
        />
        {loading ? (
          <Text style={styles.loadingText}>Lade Logs …</Text>
        ) : logs.length === 0 ? (
          <Text style={styles.emptyText}>
            Keine Logs vorhanden. Starte ein Quiz und komm zurück.
          </Text>
        ) : (
          <View style={styles.logContainer}>
            {logs.map((entry, index) => (
              <Text key={index} style={styles.logEntry}>
                {entry}
              </Text>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: 20,
    gap: 14,
    paddingBottom: 40,
  },
  title: {
    color: colors.primaryDark,
    fontSize: 28,
    fontWeight: '900',
    textAlign: 'center',
  },
  description: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  loadingText: {
    color: colors.muted,
    fontSize: 16,
    textAlign: 'center',
    padding: 20,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 16,
    textAlign: 'center',
    padding: 20,
    lineHeight: 24,
  },
  logContainer: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    gap: 6,
  },
  logEntry: {
    color: colors.text,
    fontFamily: Platform.select({ default: 'monospace' }) ?? 'monospace',
    fontSize: 12,
    lineHeight: 17,
  },
});
