import { Stack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { GameProvider, useGame } from '../state/GameContext';
import { QuestionProvider } from '../state/QuestionContext';
import { colors } from '../theme';

/** Öffnet die manuelle Platzierung, sobald ein Wasserpunkt zu klären ist. */
function WaterPointNavigator() {
  const { waterRequest } = useGame();
  const router = useRouter();
  const requestId = waterRequest?.requestId ?? null;

  useEffect(() => {
    if (requestId !== null) {
      router.push('/place-point');
    }
  }, [requestId, router]);

  return null;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <QuestionProvider>
        <GameProvider>
          <StatusBar style="dark" />
          <WaterPointNavigator />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </GameProvider>
      </QuestionProvider>
    </SafeAreaProvider>
  );
}
