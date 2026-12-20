import { bibleQuizQuestions } from './bibleQuizQuestions';

export type QuizQuestion = {
  id: string;
  question: string;
  answers: [string, string, string, string];
  correctIndex: number;
  /** Optional für nichtbibelsche Themen; bei Bibelfragen bitte ausfüllen. */
  bibleRef?: string;
  /** fachlicher Themenbereich, z. B. "Altes Testament" */
  category: string;
  /** ISO-Sprachkürzel, z. B. "de" oder "en" */
  language: string;
  /** Schwierigkeit der Bible-Quiz-Quelle: 1 leicht, 2 mittel, 3 schwer. */
  difficulty?: 1 | 2 | 3;
  /** Mit der App gelieferte Fragen können nur abgewählt, nicht gelöscht werden. */
  isBuiltIn?: boolean;
};

/**
 * Mit der App gelieferte Fragen: 200 Fragen aus dem Bible-Quiz für das Alte
 * Testament sowie die vorhandene Beispielfrage zum Neuen Testament.
 */
export const questions: QuizQuestion[] = [
  {
    id: 'jesus-sturm',
    question: 'Wer stillte den Sturm auf dem See?',
    answers: ['Mose', 'Noah', 'David', 'Jesus'],
    correctIndex: 3,
    bibleRef: 'Markus 4,35–41',
    category: 'Neues Testament',
    language: 'de',
    isBuiltIn: true,
  },
  ...bibleQuizQuestions,
];
