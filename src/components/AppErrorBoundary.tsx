import React, { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

type ErrorBoundaryState = {
  error: Error | null;
};

/** Fängt Render-Fehler der Kinder und zeigt den Fehlertext statt eines weißen Bildschirms. */
export class AppErrorBoundary extends React.Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error) {
    // Fehler wird im State angezeigt; kein stiller Absturz.
  }

  render() {
    if (this.state.error) {
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Die App ist auf einen Fehler gestoßen</Text>
          <ScrollView style={styles.errorBox}>
            <Text style={styles.errorText}>{this.state.error.message}</Text>
            <Text style={styles.stackText}>{this.state.error.stack}</Text>
          </ScrollView>
        </View>
      );
    }
    return this.props.children;
  }
}

/** Zeigt auch asynchrone/global geworfene JavaScript-Fehler als Overlay an. */
export function GlobalErrorOverlay({ children }: { children: ReactNode }) {
  const [globalError, setGlobalError] = useState<string | null>(null);

  useEffect(() => {
    const previous = ErrorUtils.getGlobalHandler();
    ErrorUtils.setGlobalHandler((error, isFatal) => {
      setGlobalError(error?.stack ? String(error.stack) : String(error));
      previous(error, isFatal);
    });
    return () => {
      ErrorUtils.setGlobalHandler(previous);
    };
  }, []);

  return (
    <>
      {children}
      {globalError && (
        <View style={styles.overlay}>
          <Text style={styles.title}>JavaScript-Fehler</Text>
          <ScrollView style={styles.errorBox}>
            <Text style={styles.errorText}>{globalError}</Text>
          </ScrollView>
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    backgroundColor: colors.background,
    gap: 12,
  },
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: 20,
    backgroundColor: colors.background,
    gap: 12,
  },
  title: {
    color: colors.danger,
    fontSize: 20,
    fontWeight: '900',
  },
  errorBox: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  errorText: {
    color: colors.text,
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '700',
  },
  stackText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
});
