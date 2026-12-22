import AsyncStorage from '@react-native-async-storage/async-storage';
import React, {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

import { questions as builtInQuestions, type QuizQuestion } from '../data/questions';
import { getCategoryColor } from '../lib/categories';
import type { QuestionDifficulty } from '../lib/questionSelection';

const STORAGE_KEY = 'geoquiz-question-state-v1';

export type QuestionCategoryInfo = {
  name: string;
  color: string;
  isBuiltIn: boolean;
  questionCount: number;
  enabled: boolean;
};

type StoredQuestionState = {
  customQuestions?: QuizQuestion[];
  disabledQuestionIds?: string[];
  disabledCategories?: string[];
  questionLanguage?: string;
  selectedDifficulties?: QuestionDifficulty[];
};

type QuestionContextValue = {
  /** Alle aktuell für Runden nutzbaren Fragen. */
  questions: QuizQuestion[];
  /** Alle Fragen einschließlich abgewählter Basisfragen für die Verwaltung. */
  allQuestions: QuizQuestion[];
  customQuestions: QuizQuestion[];
  disabledQuestionIds: string[];
  categories: QuestionCategoryInfo[];
  selectedCategories: string[];
  questionLanguage: string;
  availableLanguages: string[];
  selectedDifficulties: QuestionDifficulty[];
  isLoaded: boolean;
  toggleQuestion: (questionId: string) => void;
  toggleCategory: (category: string) => void;
  toggleDifficulty: (difficulty: QuestionDifficulty) => void;
  setQuestionLanguage: (language: string) => void;
  addQuestions: (incoming: QuizQuestion[]) => number;
  updateQuestion: (questionId: string, updated: QuizQuestion) => boolean;
  deleteQuestion: (questionId: string) => boolean;
  deleteCategory: (category: string) => boolean;
};

const QuestionContext = createContext<QuestionContextValue | undefined>(undefined);

function isStoredQuestion(value: unknown): value is QuizQuestion {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const question = value as Partial<QuizQuestion>;
  return (
    typeof question.id === 'string' &&
    typeof question.question === 'string' &&
    Array.isArray(question.answers) &&
    question.answers.length === 4 &&
    question.answers.every((answer) => typeof answer === 'string') &&
    typeof question.correctIndex === 'number' &&
    Number.isInteger(question.correctIndex) &&
    question.correctIndex >= 0 &&
    question.correctIndex <= 3 &&
    typeof question.category === 'string' &&
    question.category.length > 0 &&
    typeof question.language === 'string' &&
    question.language.length > 0
  );
}

function uniqueSorted(values: string[]): string[] {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function QuestionProvider({ children }: { children: ReactNode }) {
  const [customQuestions, setCustomQuestions] = useState<QuizQuestion[]>([]);
  const [disabledQuestionIds, setDisabledQuestionIds] = useState<string[]>([]);
  const [disabledCategories, setDisabledCategories] = useState<string[]>([]);
  const [questionLanguage, setQuestionLanguage] = useState('de');
  const [selectedDifficulties, setSelectedDifficulties] = useState<QuestionDifficulty[]>([1, 2, 3]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    void AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!active || !raw) {
          return;
        }
        try {
          const stored = JSON.parse(raw) as StoredQuestionState;
          if (Array.isArray(stored.customQuestions)) {
            setCustomQuestions(stored.customQuestions.filter(isStoredQuestion));
          }
          if (Array.isArray(stored.disabledQuestionIds)) {
            setDisabledQuestionIds(
              stored.disabledQuestionIds.filter((id): id is string => typeof id === 'string'),
            );
          }
          if (Array.isArray(stored.disabledCategories)) {
            setDisabledCategories(
              stored.disabledCategories.filter((name): name is string => typeof name === 'string'),
            );
          }
          if (typeof stored.questionLanguage === 'string' && stored.questionLanguage) {
            setQuestionLanguage(stored.questionLanguage);
          }
          if (Array.isArray(stored.selectedDifficulties)) {
            setSelectedDifficulties(
              stored.selectedDifficulties.filter(
                (d): d is QuestionDifficulty => d === 1 || d === 2 || d === 3,
              ),
            );
          }
        } catch {
          // Ein beschädigter lokaler Speicher verhindert den App-Start nicht.
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) {
          setIsLoaded(true);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }
    const stored: StoredQuestionState = {
      customQuestions,
      disabledQuestionIds,
      disabledCategories,
      questionLanguage,
      selectedDifficulties,
    };
    void AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(stored)).catch(() => undefined);
  }, [customQuestions, disabledQuestionIds, disabledCategories, questionLanguage, selectedDifficulties, isLoaded]);

  const allQuestions = useMemo(
    () => [...builtInQuestions, ...customQuestions],
    [customQuestions],
  );

  const categories = useMemo<QuestionCategoryInfo[]>(() => {
    const byName = new Map<string, QuestionCategoryInfo>();
    for (const question of allQuestions) {
      const existing = byName.get(question.category);
      if (existing) {
        existing.questionCount += 1;
        existing.isBuiltIn = existing.isBuiltIn || question.isBuiltIn === true;
      } else {
        byName.set(question.category, {
          name: question.category,
          color: getCategoryColor(question.category),
          isBuiltIn: question.isBuiltIn === true,
          questionCount: 1,
          enabled: !disabledCategories.includes(question.category),
        });
      }
    }
    return [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [allQuestions, disabledCategories]);

  const questions = useMemo(
    () =>
      allQuestions.filter(
        (question) =>
          !disabledQuestionIds.includes(question.id) &&
          !disabledCategories.includes(question.category),
      ),
    [allQuestions, disabledCategories, disabledQuestionIds],
  );

  const selectedCategories = useMemo(
    () => categories.filter((category) => category.enabled).map((category) => category.name),
    [categories],
  );

  const availableLanguages = useMemo(
    () => uniqueSorted(allQuestions.map((question) => question.language)),
    [allQuestions],
  );
  const activeQuestionLanguage = availableLanguages.includes(questionLanguage)
    ? questionLanguage
    : availableLanguages[0] ?? questionLanguage;

  const toggleQuestion = useCallback((questionId: string) => {
    setDisabledQuestionIds((previous) =>
      previous.includes(questionId)
        ? previous.filter((id) => id !== questionId)
        : [...previous, questionId],
    );
  }, []);

  const toggleCategory = useCallback((category: string) => {
    setDisabledCategories((previous) =>
      previous.includes(category)
        ? previous.filter((name) => name !== category)
        : [...previous, category],
    );
  }, []);

  const toggleDifficulty = useCallback((difficulty: QuestionDifficulty) => {
    setSelectedDifficulties((previous) =>
      previous.includes(difficulty)
        ? previous.filter((d) => d !== difficulty)
        : [...previous, difficulty].sort(),
    );
  }, []);

  const addQuestions = useCallback(
    (incoming: QuizQuestion[]): number => {
      const existingIds = new Set(allQuestions.map((question) => question.id));
      const additions = incoming.map((question, index) => {
        let id = question.id;
        if (existingIds.has(id)) {
          id = `custom-${Date.now()}-${index}`;
        }
        existingIds.add(id);
        return { ...question, id, isBuiltIn: false };
      });
      if (additions.length > 0) {
        setCustomQuestions((previous) => [...previous, ...additions]);
      }
      return additions.length;
    },
    [allQuestions],
  );

  const updateQuestion = useCallback(
    (questionId: string, updated: QuizQuestion): boolean => {
      const existing = allQuestions.find((question) => question.id === questionId);
      if (!existing || existing.isBuiltIn) {
        return false;
      }
      setCustomQuestions((previous) =>
        previous.map((question) =>
          question.id === questionId
            ? { ...updated, id: questionId, isBuiltIn: false }
            : question,
        ),
      );
      return true;
    },
    [allQuestions],
  );

  const deleteQuestion = useCallback(
    (questionId: string): boolean => {
      const question = allQuestions.find((item) => item.id === questionId);
      if (!question || question.isBuiltIn) {
        return false;
      }
      setCustomQuestions((previous) => previous.filter((item) => item.id !== questionId));
      setDisabledQuestionIds((previous) => previous.filter((id) => id !== questionId));
      return true;
    },
    [allQuestions],
  );

  const deleteCategory = useCallback(
    (category: string): boolean => {
      const info = categories.find((item) => item.name === category);
      if (!info || info.isBuiltIn) {
        return false;
      }
      setCustomQuestions((previous) =>
        previous.filter((question) => question.category !== category),
      );
      setDisabledCategories((previous) => previous.filter((name) => name !== category));
      return true;
    },
    [categories],
  );

  const value = useMemo<QuestionContextValue>(
    () => ({
      questions,
      allQuestions,
      customQuestions,
      disabledQuestionIds,
      categories,
      selectedCategories,
      questionLanguage: activeQuestionLanguage,
      availableLanguages,
      selectedDifficulties,
      isLoaded,
      toggleQuestion,
      toggleCategory,
      toggleDifficulty,
      setQuestionLanguage,
      addQuestions,
      updateQuestion,
      deleteQuestion,
      deleteCategory,
    }),
    [
      questions,
      allQuestions,
      customQuestions,
      disabledQuestionIds,
      categories,
      selectedCategories,
      activeQuestionLanguage,
      availableLanguages,
      selectedDifficulties,
      isLoaded,
      toggleQuestion,
      toggleCategory,
      toggleDifficulty,
      addQuestions,
      updateQuestion,
      deleteQuestion,
      deleteCategory,
    ],
  );

  return <QuestionContext.Provider value={value}>{children}</QuestionContext.Provider>;
}

export function useQuestions(): QuestionContextValue {
  const context = useContext(QuestionContext);
  if (!context) {
    throw new Error('useQuestions muss innerhalb von QuestionProvider verwendet werden.');
  }
  return context;
}
