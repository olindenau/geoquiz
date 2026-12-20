import React from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { getCategoryColor } from '../lib/categories';
import type { RoundPoint } from '../lib/round';
import { colors } from '../theme';
import { PrimaryButton } from './PrimaryButton';

type QuestionDialogProps = {
  point: RoundPoint;
  selectedAnswerIndex: number | null;
  onAnswer: (answerIndex: number) => void;
  onClose: () => void;
};

export function QuestionDialog({
  point,
  selectedAnswerIndex,
  onAnswer,
  onClose,
}: QuestionDialogProps) {
  const answered = selectedAnswerIndex !== null;
  const isCorrect = selectedAnswerIndex === point.question.correctIndex;

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={answered ? onClose : () => undefined}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.scrollContent}>
            <Text style={[styles.eyebrow, { color: getCategoryColor(point.question.category) }]}>
              Quizpunkt · {point.question.category}
            </Text>
            <Text style={styles.question}>{point.question.question}</Text>
            <View style={styles.answers}>
              {point.question.answers.map((answer, index) => {
                const selected = selectedAnswerIndex === index;
                const correctAnswer = answered && index === point.question.correctIndex;
                const wrongSelection = answered && selected && !correctAnswer;
                return (
                  <Pressable
                    key={`${index}-${answer}`}
                    accessibilityRole="button"
                    accessibilityState={{ disabled: answered, selected }}
                    disabled={answered}
                    onPress={() => onAnswer(index)}
                    style={({ pressed }) => [
                      styles.answerButton,
                      correctAnswer && styles.correctAnswer,
                      wrongSelection && styles.wrongAnswer,
                      pressed && styles.pressed,
                    ]}
                  >
                    <View style={styles.letterCircle}>
                      <Text style={styles.letter}>{String.fromCharCode(65 + index)}</Text>
                    </View>
                    <Text style={styles.answerText}>{answer}</Text>
                  </Pressable>
                );
              })}
            </View>
            {answered && (
              <View style={styles.feedback}>
                <Text style={[styles.feedbackTitle, isCorrect ? styles.correctText : styles.wrongText]}>
                  {isCorrect ? 'Richtig!' : 'Leider falsch.'}
                </Text>
                {!isCorrect && (
                  <Text style={styles.correctAnswerText}>
                    Richtig ist: {point.question.answers[point.question.correctIndex]}
                  </Text>
                )}
                {point.question.bibleRef ? (
                  <Text style={styles.bibleRef}>Bibelstelle: {point.question.bibleRef}</Text>
                ) : null}
                <PrimaryButton label="Weiter" onPress={onClose} />
              </View>
            )}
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
  scrollContent: {
    padding: 20,
  },
  eyebrow: {
    color: colors.primaryDark,
    fontSize: 16,
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  question: {
    color: colors.text,
    fontSize: 23,
    lineHeight: 30,
    fontWeight: '800',
    marginBottom: 18,
  },
  answers: {
    gap: 10,
  },
  answerButton: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  correctAnswer: {
    borderColor: colors.success,
    backgroundColor: colors.successBackground,
  },
  wrongAnswer: {
    borderColor: colors.danger,
    backgroundColor: colors.dangerBackground,
  },
  pressed: {
    opacity: 0.7,
  },
  letterCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  letter: {
    color: colors.white,
    fontSize: 20,
    fontWeight: '900',
  },
  answerText: {
    flex: 1,
    color: colors.text,
    fontSize: 19,
    fontWeight: '700',
  },
  feedback: {
    marginTop: 18,
    gap: 10,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  feedbackTitle: {
    fontSize: 24,
    fontWeight: '900',
  },
  correctText: {
    color: colors.success,
  },
  wrongText: {
    color: colors.danger,
  },
  correctAnswerText: {
    color: colors.text,
    fontSize: 17,
    fontWeight: '700',
  },
  bibleRef: {
    color: colors.muted,
    fontSize: 17,
    marginBottom: 4,
  },
});
