import { router } from 'expo-router';
import React, { useEffect } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import MapView, { Circle, Marker, UrlTile } from 'react-native-maps';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { MAP_TILE_CONFIG } from '../lib/mapView';
import { useGame } from '../state/GameContext';
import { colors } from '../theme';

export default function ReviewScreen() {
  const { phase, points, settings, origin, movePoint, confirmReview, cancelReview } = useGame();

  useEffect(() => {
    return () => {
      // Verlässt der Spieler die Vorschau ohne zu bestätigen oder abzubrechen
      // (z. B. per Hardware-Zurück), wird der Rundenstart sauber beendet,
      // damit Fragenverwaltung und Startseiten nicht gesperrt bleiben.
      cancelReview();
    };
  }, [cancelReview]);

  if (phase !== 'review' || !origin) {
    return <SafeAreaView style={styles.safeArea} />;
  }

  const tile = MAP_TILE_CONFIG.topographic;
  const latitudeDelta = Math.max(0.035, (settings.radiusMeters * 2.5) / 111_320);
  const longitudeDelta = Math.max(
    0.035,
    (settings.radiusMeters * 2.5) /
      (111_320 * Math.max(0.2, Math.cos((origin.latitude * Math.PI) / 180))),
  );

  const start = () => {
    confirmReview();
    router.replace('/game');
  };

  const cancel = () => {
    cancelReview();
    router.replace('/');
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <Text style={styles.title}>Punkte überprüfen</Text>
      <Text style={styles.description}>
        Alle {points.length} Fragepunkte sind gesetzt. Ziehe einen Punkt mit dem Finger an die
        gewünschte Position – so kannst du Punkte im Wasser an Land verschieben.
      </Text>
      <View style={styles.mapContainer}>
        <MapView
          style={StyleSheet.absoluteFill}
          initialRegion={{
            latitude: origin.latitude,
            longitude: origin.longitude,
            latitudeDelta,
            longitudeDelta,
          }}
          mapType={Platform.OS === 'android' ? 'none' : 'standard'}
          showsUserLocation={false}
          showsMyLocationButton={false}
          toolbarEnabled={false}
        >
          <UrlTile
            urlTemplate={tile.url}
            maximumNativeZ={17}
            maximumZ={20}
            zIndex={0}
          />
          <Circle
            center={origin}
            radius={settings.radiusMeters}
            fillColor="rgba(11, 95, 255, 0.06)"
            strokeColor="rgba(11, 95, 255, 0.45)"
            strokeWidth={2}
            zIndex={1}
          />
          <Marker coordinate={origin} title="Startpunkt" zIndex={2} />
          {points.map((point, index) => (
            <Marker
              key={point.id}
              coordinate={point.coordinate}
              title={`Punkt ${index + 1}: ${point.question.category}`}
              draggable
              onDragEnd={(event) => movePoint(point.id, event.nativeEvent.coordinate)}
              zIndex={3}
            />
          ))}
        </MapView>
        <View style={styles.attribution} pointerEvents="none">
          {tile.attribution.map((line) => (
            <Text key={line} style={styles.attributionText}>{line}</Text>
          ))}
        </View>
      </View>
      <Text style={styles.hint}>
        Prüfe die Punkte besonders auf Wasserflächen und verschiebe sie bei Bedarf an Land. Die
        Verschiebung wird direkt übernommen.
      </Text>
      <View style={styles.actions}>
        <PrimaryButton label="Runde starten" onPress={start} />
        <PrimaryButton label="Abbrechen" variant="danger" onPress={cancel} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
    padding: 16,
    gap: 12,
  },
  title: {
    color: colors.text,
    fontSize: 27,
    fontWeight: '900',
    textAlign: 'center',
  },
  description: {
    color: colors.text,
    fontSize: 17,
    lineHeight: 24,
    textAlign: 'center',
  },
  mapContainer: {
    flex: 1,
    minHeight: 280,
    overflow: 'hidden',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  attribution: {
    position: 'absolute',
    right: 6,
    bottom: 6,
    left: 6,
    alignItems: 'flex-end',
  },
  attributionText: {
    color: colors.text,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    fontSize: 12,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  hint: {
    color: colors.muted,
    fontSize: 15,
    lineHeight: 21,
    textAlign: 'center',
  },
  actions: {
    gap: 10,
  },
});
