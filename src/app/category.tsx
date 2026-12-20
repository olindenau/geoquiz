import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import {
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { getCategoryColor } from '../lib/categories';
import type { QuizQuestion } from '../data/questions';
import { useQuestions } from '../state/QuestionContext';
import { appFontFamily, colors } from '../theme';

const DIFFICULTY_LABELS = {
  1: 'leicht',
  2: 'mittel',
  3: 'schwer',
} as const;

export default function CategoryScreen() {
  const params = useLocalSearchParams<{ category?: string }>();
  const categoryName = Array.isArray(params.category) ? params.category[0] : params.category;
  const { allQuestions, categories, disabledQuestionIds } = useQuestions();
  const [expandedQuestionId, setExpandedQuestionId] = useState<string | null>(null);
  const categoryQuestions = allQuestions.filter((question) => question.category === categoryName);
  const categoryInfo = categories.find((category) => category.name === categoryName);
  const categoryColor = categoryInfo?.color ?? getCategoryColor(categoryName ?? '');

  const renderQuestion = ({ item }: { item: QuizQuestion }) => {
    const expanded = expandedQuestionId === item.id;
    const disabled = disabledQuestionIds.includes(item.id);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => setExpandedQuestionId(expanded ? null : item.id)}
        style={styles.questionCard}
      >
        <Text style={styles.questionText}>{item.question}</Text>
        <Text style={styles.questionMeta}>
          {item.language} · {item.isBuiltIn ? 'Basisfrage' : 'Eigene Frage'}
          {item.difficulty ? ` · ${DIFFICULTY_LABELS[item.difficulty]}` : ''}
          {disabled ? ' · abgewählt' : ''}
        </Text>
        {expanded && (
          <View style={styles.answerSection}>
            {item.answers.map((answer, index) => {
              const correct = index === item.correctIndex;
              return (
                <View key={`${item.id}-${index}`} style={[styles.answerRow, correct && styles.correctAnswer]}>
                  <Text style={[styles.answerLetter, correct && styles.correctAnswerText]}>
                    {String.fromCharCode(65 + index)}
                  </Text>
                  <Text style={[styles.answerText, correct && styles.correctAnswerText]}>{answer}</Text>
                </View>
              );
            })}
            {item.bibleRef && <Text style={styles.bibleRef}>Bibelstelle: {item.bibleRef}</Text>}
          </View>
        )}
        <Text style={styles.expandHint}>{expanded ? 'Weniger anzeigen' : 'Antwort und Bibelstelle anzeigen'}</Text>
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <FlatList
        data={categoryQuestions}
        keyExtractor={(item) => item.id}
        renderItem={renderQuestion}
        contentContainerStyle={styles.content}
        initialNumToRender={20}
        ListHeaderComponent={
          <View style={styles.header}>
            <PrimaryButton label="Zurück" variant="secondary" onPress={() => router.back()} />
            <View style={styles.titleRow}>
              <View style={[styles.colorDot, { backgroundColor: categoryColor }]} />
              <Text style={styles.title}>{categoryName || 'Kategorie'}</Text>
            </View>
            <Text style={styles.description}>
              {categoryQuestions.length} Fragen in dieser Kategorie. Tippe auf eine Frage, um Antwort und Bibelstelle zu sehen.
            </Text>
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>In dieser Kategorie sind keine Fragen vorhanden.</Text>
        }
      />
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
    gap: 12,
    paddingBottom: 40,
  },
  header: {
    gap: 14,
    marginBottom: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  title: {
    flex: 1,
    color: colors.primaryDark,
    fontFamily: appFontFamily,
    fontSize: 32,
    fontWeight: '900',
  },
  description: {
    color: colors.muted,
    fontSize: 17,
    lineHeight: 24,
  },
  questionCard: {
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
    gap: 8,
  },
  questionText: {
    color: colors.text,
    fontSize: 18,
    lineHeight: 25,
    fontWeight: '700',
  },
  questionMeta: {
    color: colors.muted,
    fontSize: 14,
  },
  expandHint: {
    color: colors.primaryDark,
    fontSize: 14,
    fontWeight: '700',
  },
  answerSection: {
    gap: 7,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  answerRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 7,
    borderRadius: 8,
    backgroundColor: colors.background,
  },
  correctAnswer: {
    backgroundColor: colors.successBackground,
  },
  answerLetter: {
    width: 25,
    color: colors.primaryDark,
    fontSize: 17,
    fontWeight: '900',
  },
  answerText: {
    flex: 1,
    color: colors.text,
    fontSize: 16,
    lineHeight: 22,
  },
  correctAnswerText: {
    color: colors.success,
  },
  bibleRef: {
    color: colors.muted,
    fontSize: 15,
    marginTop: 4,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 18,
    textAlign: 'center',
    padding: 24,
  },
});
