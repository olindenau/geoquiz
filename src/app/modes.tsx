import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { colors } from '../theme';

export default function ModesScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <PrimaryButton label="Zurück" variant="secondary" onPress={() => router.back()} />
        <Text style={styles.title}>Spielvarianten</Text>
        <Text style={styles.description}>
          Wähle eine Spielvariante für deine nächste Runde.
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Klassisches Quiz</Text>
          <Text style={styles.sectionDescription}>
            Lücke zu zufällig platzierten Fragepunkten innerhalb des Spielfeld-Radius.
          </Text>
          <PrimaryButton
            label="Standard-Runde starten"
            onPress={() => router.push('/')}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Spaziergeh-Quiz</Text>
          <Text style={styles.sectionDescription}>
            Markiere eine Wegstrecke auf der Karte. Fragepunkte werden gleichmäßig entlang der Strecke platziert.
          </Text>
          <PrimaryButton
            label="Spaziergeh-Quiz starten"
            variant="secondary"
            onPress={() => router.push('/walk')}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Fortlaufende Fragen</Text>
          <Text style={styles.sectionDescription}>
            Alle x Meter kommt eine neue Frage. Das Spiel endet, wenn du es manuell beendest.
          </Text>
          <PrimaryButton
            label="Fortlaufendes Quiz starten"
            variant="secondary"
            onPress={() => router.push('/continuous')}
          />
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Startpunkt wählen</Text>
          <Text style={styles.sectionDescription}>
            Wähle deinen Startpunkt manuell auf der Karte aus.
          </Text>
          <PrimaryButton
            label="Startpunkt auf Karte wählen"
            variant="secondary"
            onPress={() => router.push('/location-picker')}
          />
        </View>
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
    gap: 16,
    paddingBottom: 40,
  },
  title: {
    color: colors.primaryDark,
    fontSize: 34,
    fontWeight: '900',
    textAlign: 'center',
  },
  description: {
    color: colors.muted,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
  section: {
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
  },
  sectionDescription: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 22,
  },
});
