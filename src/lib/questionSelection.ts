import type { QuizQuestion } from '../data/questions';

export type QuestionDifficulty = 1 | 2 | 3;

export type QuestionSelectionOptions = {
  /** Leer oder omitted bedeutet: alle Kategorien. */
  categories?: string[];
  language?: string;
  /** Leer oder omitted bedeutet: alle Schwierigkeitsgrade. */
  difficulties?: QuestionDifficulty[];
};

export class QuestionSelectionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'QuestionSelectionError';
  }
}

export function shuffleItems<T>(items: T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const otherIndex = Math.floor(random() * (index + 1));
    [result[index], result[otherIndex]] = [result[otherIndex], result[index]];
  }
  return result;
}

export function getRoundCategories(
  questions: QuizQuestion[],
  options: QuestionSelectionOptions = {},
): string[] {
  return [...new Set(filterQuestions(questions, options).map((question) => question.category))];
}

export function filterQuestions(
  questions: QuizQuestion[],
  options: QuestionSelectionOptions = {},
): QuizQuestion[] {
  const language = options.language?.trim().toLowerCase();
  const categories = options.categories?.length
    ? new Set(options.categories)
    : null;
  const difficulties = options.difficulties?.length
    ? new Set(options.difficulties)
    : null;

  return questions.filter((question) => {
    const matchesLanguage =
      !language || question.language.trim().toLowerCase() === language;
    const matchesCategory = !categories || categories.has(question.category);
    // Fragen ohne difficulty-Feld werden als "mittel" (2) behandelt
    const questionDifficulty = question.difficulty ?? 2;
    const matchesDifficulty = !difficulties || difficulties.has(questionDifficulty);
    return matchesLanguage && matchesCategory && matchesDifficulty;
  });
}

/**
 * Wählt Fragen für eine Runde aus.
 *
 * - Bei mindestens so vielen Punkten wie Kategorien wird gleichmäßig verteilt.
 * - Bei mehr Kategorien als Punkten werden zufällig nur so viele Kategorien
 *   ausgewählt, wie Punkte vorhanden sind.
 * - Fehlende Fragen in einer Kategorie werden auf andere Kategorien verteilt.
 */
export function selectQuestionsForRound(
  questions: QuizQuestion[],
  pointCount: number,
  options: QuestionSelectionOptions = {},
  random: () => number = Math.random,
): QuizQuestion[] {
  if (!Number.isInteger(pointCount) || pointCount < 1) {
    throw new QuestionSelectionError('Die Anzahl der Fragepunkte muss mindestens 1 sein.');
  }

  const filtered = filterQuestions(questions, options);
  if (filtered.length < pointCount) {
    throw new QuestionSelectionError(
      `Für diese Sprache und Kategorieauswahl sind nur ${filtered.length} Fragen vorhanden. Bitte wähle mehr Kategorien oder weniger Fragepunkte.`,
    );
  }

  const requestedCategories = options.categories?.length
    ? [...new Set(options.categories)]
    : [...new Set(filtered.map((question) => question.category))];
  const categories = requestedCategories.filter((category) =>
    filtered.some((question) => question.category === category),
  );

  if (categories.length === 0) {
    throw new QuestionSelectionError(
      'Bitte wähle mindestens eine Kategorie mit Fragen in der ausgewählten Sprache aus.',
    );
  }

  const shuffledCategories = shuffleItems(categories, random);
  const questionsByCategory = new Map<string, QuizQuestion[]>();
  for (const category of categories) {
    questionsByCategory.set(
      category,
      shuffleItems(
        filtered.filter((question) => question.category === category),
        random,
      ),
    );
  }

  const selected: QuizQuestion[] = [];

  if (categories.length > pointCount) {
    for (const category of shuffledCategories.slice(0, pointCount)) {
      const categoryQuestions = questionsByCategory.get(category) ?? [];
      const question = categoryQuestions[0];
      if (question) {
        selected.push(question);
      }
    }
  } else {
    const baseCount = Math.floor(pointCount / categories.length);
    const remainder = pointCount % categories.length;
    const desiredCounts = new Map<string, number>();
    shuffledCategories.forEach((category, index) => {
      desiredCounts.set(category, baseCount + (index < remainder ? 1 : 0));
    });

    // Erst der gleichmäßige Zielwert, danach werden Restplätze verteilt.
    for (const category of shuffledCategories) {
      const available = questionsByCategory.get(category) ?? [];
      const desired = desiredCounts.get(category) ?? 0;
      selected.push(...available.slice(0, Math.min(desired, available.length)));
    }

    let categoryIndex = 0;
    while (selected.length < pointCount) {
      let added = false;
      for (let offset = 0; offset < categories.length; offset += 1) {
        const category = shuffledCategories[(categoryIndex + offset) % categories.length];
        const available = questionsByCategory.get(category) ?? [];
        const alreadySelected = selected.filter(
          (question) => question.category === category,
        ).length;
        if (alreadySelected < available.length) {
          selected.push(available[alreadySelected]);
          added = true;
          if (selected.length === pointCount) {
            break;
          }
        }
      }
      if (!added) {
        break;
      }
      categoryIndex = (categoryIndex + 1) % categories.length;
    }
  }

  if (selected.length !== pointCount) {
    throw new QuestionSelectionError(
      'Die ausgewählte Kategorieauswahl reicht für diese Punktanzahl nicht aus.',
    );
  }

  return shuffleItems(selected, random);
}
