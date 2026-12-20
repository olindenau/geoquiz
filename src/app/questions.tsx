import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrimaryButton } from '../components/PrimaryButton';
import { QuestionFormModal } from '../components/QuestionFormModal';
import type { QuizQuestion } from '../data/questions';
import { QUESTION_IMPORT_FORMAT, parseQuestionImport } from '../lib/questionImport';
import { useGame } from '../state/GameContext';
import { useQuestions } from '../state/QuestionContext';
import { appFontFamily, colors } from '../theme';

export default function QuestionsScreen() {
  const { phase } = useGame();
  const {
    allQuestions,
    categories,
    availableLanguages,
    questionLanguage,
    setQuestionLanguage,
    disabledQuestionIds,
    isLoaded,
    toggleQuestion,
    toggleCategory,
    addQuestions,
    updateQuestion,
    deleteQuestion,
    deleteCategory,
  } = useQuestions();
  const [formVisible, setFormVisible] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuizQuestion | null>(null);
  const [importing, setImporting] = useState(false);
  const readOnly = phase === 'playing' || phase === 'locating';

  const openAddForm = () => {
    setEditingQuestion(null);
    setFormVisible(true);
  };

  const openEditForm = (question: QuizQuestion) => {
    setEditingQuestion(question);
    setFormVisible(true);
  };

  const saveQuestion = (question: QuizQuestion) => {
    if (editingQuestion) {
      const updated = updateQuestion(editingQuestion.id, question);
      if (!updated) {
        Alert.alert('Nicht bearbeitbar', 'Mit der App gelieferte Fragen können nur abgewählt werden.');
      }
    } else {
      addQuestions([question]);
    }
    setFormVisible(false);
  };

  const importFile = async () => {
    if (readOnly || importing) {
      return;
    }
    setImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/csv', 'text/plain'],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) {
        return;
      }
      const asset = result.assets[0];
      const content = await FileSystem.readAsStringAsync(asset.uri);
      const parsed = parseQuestionImport(content, asset.name);
      const added = addQuestions(parsed.questions);
      Alert.alert(
        'Import abgeschlossen',
        `${added} Fragen hinzugefügt.${parsed.errors.length > 0 ? `\n\nÜbersprungen:\n${parsed.errors.slice(0, 5).join('\n')}` : ''}`,
      );
    } catch (error) {
      Alert.alert(
        'Import fehlgeschlagen',
        error instanceof Error ? error.message : 'Die Datei konnte nicht importiert werden.',
      );
    } finally {
      setImporting(false);
    }
  };

  const confirmDeleteQuestion = (question: QuizQuestion) => {
    if (readOnly || question.isBuiltIn) {
      return;
    }
    Alert.alert(
      'Frage löschen?',
      `„${question.question}“ wird lokal gelöscht.`,
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Löschen',
          style: 'destructive',
          onPress: () => {
            if (!deleteQuestion(question.id)) {
              Alert.alert('Nicht löschbar', 'Diese Frage ist mit der App geliefert.');
            }
          },
        },
      ],
    );
  };

  const confirmDeleteCategory = (categoryName: string) => {
    if (readOnly) {
      return;
    }
    Alert.alert(
      'Kategorie löschen?',
      `Alle eigenen Fragen in „${categoryName}“ werden lokal gelöscht.`,
      [
        { text: 'Abbrechen', style: 'cancel' },
        {
          text: 'Löschen',
          style: 'destructive',
          onPress: () => {
            if (!deleteCategory(categoryName)) {
              Alert.alert('Nicht löschbar', 'Diese Kategorie enthält Basisfragen.');
            }
          },
        },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <PrimaryButton label="Zurück" variant="secondary" onPress={() => router.back()} />
        <Text style={styles.title}>Fragen & Kategorien</Text>
        <Text style={styles.description}>
          Wähle Sprache und Kategorien für kommende Runden. Eigene Fragen werden nur auf diesem
          Gerät gespeichert.
        </Text>
        {readOnly && (
          <Text style={styles.warning}>
            Während einer laufenden Runde sind Import, Bearbeiten und Löschen gesperrt.
          </Text>
        )}
        {!isLoaded ? (
          <ActivityIndicator size="large" color={colors.primary} />
        ) : (
          <>
            <Text style={styles.sectionTitle}>Fragensprache</Text>
            <View style={styles.wrapRow}>
              {availableLanguages.map((language) => {
                const selected = language === questionLanguage;
                return (
                  <Pressable
                    key={language}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setQuestionLanguage(language)}
                    style={[styles.languageButton, selected && styles.selectedLanguage]}
                  >
                    <Text style={[styles.languageText, selected && styles.selectedLanguageText]}>
                      {language}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            <Text style={styles.sectionTitle}>Kategorien</Text>
            {categories.map((category) => (
              <View key={category.name} style={styles.categoryCard}>
                <View style={styles.categoryHeader}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Fragen der Kategorie ${category.name} ansehen`}
                    onPress={() =>
                      router.push({
                        pathname: '/category',
                        params: { category: category.name },
                      })
                    }
                    style={styles.categoryTile}
                  >
                    <View style={[styles.colorDot, { backgroundColor: category.color }]} />
                    <View style={styles.categoryTitleContainer}>
                      <Text style={styles.categoryName}>{category.name}</Text>
                      <Text style={styles.categoryMeta}>
                        {category.questionCount} Fragen · {category.isBuiltIn ? 'Basiskategorie' : 'Eigene Kategorie'}
                      </Text>
                      <Text style={styles.categoryOpen}>Fragen ansehen →</Text>
                    </View>
                  </Pressable>
                  <Switch
                    accessibilityLabel={`Kategorie ${category.name} für Runden aktivieren`}
                    value={category.enabled}
                    onValueChange={() => toggleCategory(category.name)}
                  />
                </View>
                {!category.isBuiltIn && (
                  <PrimaryButton
                    label="Kategorie löschen"
                    variant="danger"
                    onPress={() => confirmDeleteCategory(category.name)}
                    disabled={readOnly}
                  />
                )}
              </View>
            ))}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Fragen</Text>
              <PrimaryButton
                label="Hinzufügen"
                variant="secondary"
                onPress={openAddForm}
                disabled={readOnly}
              />
            </View>
            {allQuestions.map((question) => {
              const individuallyEnabled = !disabledQuestionIds.includes(question.id);
              return (
                <View key={question.id} style={styles.questionCard}>
                  <View style={styles.questionHeader}>
                    <View style={styles.questionTitleContainer}>
                      <Text style={styles.questionText}>{question.question}</Text>
                      <Text style={styles.questionMeta}>
                        {question.category} · {question.language} · {question.isBuiltIn ? 'Basisfrage' : 'Eigene Frage'}
                      </Text>
                    </View>
                    <Switch
                      accessibilityLabel={`Frage ${question.question} aktivieren`}
                      value={individuallyEnabled}
                      onValueChange={() => toggleQuestion(question.id)}
                    />
                  </View>
                  {!question.isBuiltIn && (
                    <View style={styles.questionActions}>
                      <PrimaryButton
                        label="Bearbeiten"
                        variant="secondary"
                        onPress={() => openEditForm(question)}
                        disabled={readOnly}
                      />
                      <PrimaryButton
                        label="Löschen"
                        variant="danger"
                        onPress={() => confirmDeleteQuestion(question)}
                        disabled={readOnly}
                      />
                    </View>
                  )}
                </View>
              );
            })}

            <Text style={styles.sectionTitle}>JSON/CSV importieren</Text>
            <PrimaryButton
              label={importing ? 'Datei wird gelesen …' : 'Datei auswählen'}
              onPress={importFile}
              disabled={readOnly || importing}
            />
            <Text style={styles.formatText}>{QUESTION_IMPORT_FORMAT}</Text>
          </>
        )}
      </ScrollView>
      {formVisible && (
        <QuestionFormModal
          visible
          initialQuestion={editingQuestion}
          onClose={() => setFormVisible(false)}
          onSave={saveQuestion}
        />
      )}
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
    fontFamily: appFontFamily,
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
  warning: {
    color: colors.warningText,
    backgroundColor: colors.warningBackground,
    padding: 12,
    borderRadius: 10,
    fontSize: 16,
    lineHeight: 22,
  },
  sectionTitle: {
    color: colors.text,
    fontFamily: appFontFamily,
    fontSize: 23,
    fontWeight: '800',
    marginTop: 10,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  wrapRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  languageButton: {
    minWidth: 64,
    minHeight: 48,
    paddingHorizontal: 14,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedLanguage: {
    backgroundColor: colors.primary,
  },
  languageText: {
    color: colors.primaryDark,
    fontSize: 18,
    fontWeight: '800',
  },
  selectedLanguageText: {
    color: colors.white,
  },
  categoryCard: {
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  categoryTile: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 64,
  },
  categoryOpen: {
    color: colors.primaryDark,
    fontSize: 14,
    fontWeight: '700',
    marginTop: 5,
  },
  categoryHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  colorDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
  },
  categoryTitleContainer: {
    flex: 1,
  },
  categoryName: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  categoryMeta: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 2,
  },
  questionCard: {
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    backgroundColor: colors.surface,
  },
  questionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  questionTitleContainer: {
    flex: 1,
  },
  questionText: {
    color: colors.text,
    fontSize: 17,
    lineHeight: 23,
    fontWeight: '700',
  },
  questionMeta: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 4,
  },
  questionActions: {
    flexDirection: 'row',
    gap: 8,
  },
  formatText: {
    color: colors.muted,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 12,
    fontFamily: appFontFamily,
    fontSize: 14,
    lineHeight: 20,
  },
});
