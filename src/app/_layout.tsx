import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppErrorBoundary, GlobalErrorOverlay } from '../components/AppErrorBoundary';
import { GameProvider } from '../state/GameContext';
import { QuestionProvider } from '../state/QuestionContext';
import { colors } from '../theme';

// Registriert den Hintergrund-Location-Task bei jedem App-Start.
import '../lib/backgroundLocation';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QuestionProvider>
        <GameProvider>
          <AppErrorBoundary>
            <GlobalErrorOverlay>
              <StatusBar style="dark" />
              <Stack
                screenOptions={{
                  headerShown: false,
                  contentStyle: { backgroundColor: colors.background },
                }}
              />
            </GlobalErrorOverlay>
          </AppErrorBoundary>
        </GameProvider>
      </QuestionProvider>
    </SafeAreaProvider>
  );
}
