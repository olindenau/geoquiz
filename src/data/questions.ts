export type QuizQuestion = {
  id: string;
  question: string;
  answers: [string, string, string, string];
  correctIndex: number;
  bibleRef: string;
};

/**
 * Beispiel Fragen für die erste Runde.
 * Für eigene Fragen einfach diesen Array erweitern oder ersetzen.
 */
export const questions: QuizQuestion[] = [
  {
    id: 'arche-noah',
    question: 'Wer baute die Arche, um seine Familie und die Tiere zu retten?',
    answers: ['Noah', 'Abraham', 'Mose', 'David'],
    correctIndex: 0,
    bibleRef: '1. Mose 6–9',
  },
  {
    id: 'jona-fisch',
    question: 'Wen hat ein großer Fisch verschluckt?',
    answers: ['Daniel', 'Paulus', 'Jona', 'Petrus'],
    correctIndex: 2,
    bibleRef: 'Jona 1,17',
  },
  {
    id: 'david-goliat',
    question: 'Wer kämpfte mit einer Schleuder gegen Goliat?',
    answers: ['Salomon', 'David', 'Samuel', 'Saul'],
    correctIndex: 1,
    bibleRef: '1. Samuel 17',
  },
  {
    id: 'mose-nil',
    question: 'Wer wurde als Baby vom Nil gerettet?',
    answers: ['Jona', 'Mose', 'Noah', 'David'],
    correctIndex: 1,
    bibleRef: '2. Mose 2,1–10',
  },
  {
    id: 'jesus-sturm',
    question: 'Wer stillte den Sturm auf dem See?',
    answers: ['Mose', 'Noah', 'David', 'Jesus'],
    correctIndex: 3,
    bibleRef: 'Markus 4,35–41',
  },
];
