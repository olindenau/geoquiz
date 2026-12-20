import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import type { QuizQuestion } from '../data/questions';
import { appFontFamily, colors } from '../theme';
import { PrimaryButton } from './PrimaryButton';

type QuestionFormModalProps = {
  visible: boolean;
  initialQuestion?: QuizQuestion | null;
  onClose: () => void;
  onSave: (question: QuizQuestion) => void;
};

export function QuestionFormModal({
  visible,
  initialQuestion = null,
  onClose,
  onSave,
}: QuestionFormModalProps) {
  const [question, setQuestion] = useState(initialQuestion?.question ?? '');
  const [category, setCategory] = useState(initialQuestion?.category ?? '');
  const [language, setLanguage] = useState(initialQuestion?.language ?? 'de');
  const [bibleRef, setBibleRef] = useState(initialQuestion?.bibleRef ?? '');
  const [answers, setAnswers] = useState<string[]>(
    initialQuestion ? [...initialQuestion.answers] : ['', '', '', ''],
  );
  const [correctIndex, setCorrectIndex] = useState(initialQuestion?.correctIndex ?? 0);
  const [error, setError] = useState<string | null>(null);

  const updateAnswer = (index: number, value: string) => {
    setAnswers((previous) =>
      previous.map((answer, answerIndex) => (answerIndex === index ? value : answer)),
    );
  };

  const save = () => {
    if (!question.trim() || !category.trim() || !language.trim()) {
      setError('Frage, Kategorie und Sprachkürzel sind erforderlich.');
      return;
    }
    if (answers.some((answer) => !answer.trim())) {
      setError('Bitte fülle alle vier Antworten aus.');
      return;
    }
    onSave({
      id: initialQuestion?.id ?? `custom-${Date.now()}`,
      question: question.trim(),
      category: category.trim(),
      language: language.trim().toLowerCase(),
      answers: answers.map((answer) => answer.trim()) as [string, string, string, string],
      correctIndex,
      ...(bibleRef.trim() ? { bibleRef: bibleRef.trim() } : {}),
      isBuiltIn: false,
    });
    onClose();
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <Text style={styles.title}>
              {initialQuestion ? 'Frage bearbeiten' : 'Frage hinzufügen'}
            </Text>
            <Text style={styles.label}>Frage</Text>
            <TextInput
              multiline
              style={[styles.input, styles.multiline]}
              value={question}
              onChangeText={setQuestion}
            />
            <Text style={styles.label}>Kategorie</Text>
            <TextInput style={styles.input} value={category} onChangeText={setCategory} />
            <Text style={styles.label}>Sprachkürzel (z. B. de, en)</Text>
            <TextInput
              autoCapitalize="none"
              style={styles.input}
              value={language}
              onChangeText={setLanguage}
            />
            <Text style={styles.label}>Antworten und richtige Antwort</Text>
            {answers.map((answer, index) => (
              <View key={index} style={styles.answerRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ selected: correctIndex === index }}
                  onPress={() => setCorrectIndex(index)}
                  style={[styles.correctButton, correctIndex === index && styles.correctSelected]}
                >
                  <Text style={[styles.correctButtonText, correctIndex === index && styles.correctSelectedText]}>
                    {String.fromCharCode(65 + index)}
                  </Text>
                </Pressable>
                <TextInput
                  style={[styles.input, styles.answerInput]}
                  value={answer}
                  onChangeText={(value) => updateAnswer(index, value)}
                  placeholder={`Antwort ${String.fromCharCode(65 + index)}`}
                />
              </View>
            ))}
            <Text style={styles.hint}>Tippe auf A–D, um die richtige Antwort auszuwählen.</Text>
            <Text style={styles.label}>Bibelstelle (optional)</Text>
            <TextInput style={styles.input} value={bibleRef} onChangeText={setBibleRef} />
            {error && <Text style={styles.error}>{error}</Text>}
            <PrimaryButton label="Speichern" onPress={save} />
            <PrimaryButton label="Abbrechen" variant="secondary" onPress={onClose} />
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
    justifyContent: 'center',
    padding: 16,
  },
  card: {
    width: '100%',
    maxWidth: 560,
    maxHeight: '94%',
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: colors.border,
  },
  content: {
    padding: 20,
    gap: 10,
  },
  title: {
    color: colors.text,
    fontFamily: appFontFamily,
    fontSize: 27,
    fontWeight: '900',
    marginBottom: 6,
  },
  label: {
    color: colors.text,
    fontFamily: appFontFamily,
    fontSize: 16,
    fontWeight: '700',
    marginTop: 6,
  },
  input: {
    minHeight: 52,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    backgroundColor: colors.surface,
    fontFamily: appFontFamily,
    fontSize: 18,
  },
  multiline: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  answerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  answerInput: {
    flex: 1,
  },
  correctButton: {
    width: 48,
    height: 48,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  correctSelected: {
    backgroundColor: colors.primary,
  },
  correctButtonText: {
    color: colors.primaryDark,
    fontSize: 20,
    fontWeight: '900',
  },
  correctSelectedText: {
    color: colors.white,
  },
  hint: {
    color: colors.muted,
    fontSize: 15,
  },
  error: {
    color: colors.danger,
    backgroundColor: colors.dangerBackground,
    padding: 10,
    borderRadius: 8,
    fontSize: 16,
  },
});
