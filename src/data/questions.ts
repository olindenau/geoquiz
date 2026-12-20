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
  /** Mit der App gelieferte Fragen können nur abgewählt, nicht gelöscht werden. */
  isBuiltIn?: boolean;
};

/**
 * Mit der App gelieferte Beispielfragen.
 * Eigene Fragen werden im Fragen-Menü importiert und lokal gespeichert.
 */
export const questions: QuizQuestion[] = [
  {
    id: 'arche-noah',
    question: 'Wer baute die Arche, um seine Familie und die Tiere zu retten?',
    answers: ['Noah', 'Abraham', 'Mose', 'David'],
    correctIndex: 0,
    bibleRef: '1. Mose 6–9',
    category: 'Altes Testament',
    language: 'de',
    isBuiltIn: true,
  },
  {
    id: 'jona-fisch',
    question: 'Wen hat ein großer Fisch verschluckt?',
    answers: ['Daniel', 'Paulus', 'Jona', 'Petrus'],
    correctIndex: 2,
    bibleRef: 'Jona 1,17',
    category: 'Altes Testament',
    language: 'de',
    isBuiltIn: true,
  },
  {
    id: 'david-goliat',
    question: 'Wer kämpfte mit einer Schleuder gegen Goliat?',
    answers: ['Salomon', 'David', 'Samuel', 'Saul'],
    correctIndex: 1,
    bibleRef: '1. Samuel 17',
    category: 'Altes Testament',
    language: 'de',
    isBuiltIn: true,
  },
  {
    id: 'mose-nil',
    question: 'Wer wurde als Baby vom Nil gerettet?',
    answers: ['Jona', 'Mose', 'Noah', 'David'],
    correctIndex: 1,
    bibleRef: '2. Mose 2,1–10',
    category: 'Altes Testament',
    language: 'de',
    isBuiltIn: true,
  },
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
];
