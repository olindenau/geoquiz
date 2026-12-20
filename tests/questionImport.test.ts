import assert from 'node:assert/strict';
import test from 'node:test';

import { parseQuestionImport } from '../src/lib/questionImport';

test('liest JSON-Fragen mit Kategorie und Sprache', () => {
  const result = parseQuestionImport(
    JSON.stringify({
      questions: [
        {
          id: 'json-1',
          question: 'Testfrage?',
          answers: ['A', 'B', 'C', 'D'],
          correctIndex: 2,
          category: 'Test',
          language: 'en',
        },
      ],
    }),
    'fragen.json',
  );
  assert.equal(result.questions.length, 1);
  assert.equal(result.questions[0].category, 'Test');
  assert.equal(result.questions[0].language, 'en');
  assert.equal(result.questions[0].isBuiltIn, false);
});

test('liest CSV mit Anführungszeichen und Pipe-Antworten', () => {
  const result = parseQuestionImport(
    'question,answers,correctIndex,category,language,bibleRef\n' +
      '"Wer baute ""die"" Arche, um Tiere zu retten?",Noah|Abraham|Mose|David,0,AT,de,1. Mose 6–9\n',
    'fragen.csv',
  );
  assert.equal(result.questions.length, 1);
  assert.equal(result.questions[0].question, 'Wer baute "die" Arche, um Tiere zu retten?');
  assert.deepEqual(result.questions[0].answers, ['Noah', 'Abraham', 'Mose', 'David']);
  assert.equal(result.questions[0].bibleRef, '1. Mose 6–9');
});

test('akzeptiert keinen fehlenden correctIndex', () => {
  assert.throws(() =>
    parseQuestionImport(
      'question,answers,category,language\nFehlt?,A|B|C|D,Test,de\n',
      'fragen.csv',
    ),
  );
});

test('überspringt ungültige CSV-Zeilen mit Hinweis', () => {
  const result = parseQuestionImport(
    'question,answers,correctIndex,category,language\n' +
      'Gültig?,A|B|C|D,0,Test,de\n' +
      'Ungültig?,A|B,0,Test,de\n',
    'fragen.csv',
  );
  assert.equal(result.questions.length, 1);
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /CSV-Zeile 3/);
});
