import assert from 'node:assert/strict';
import test from 'node:test';

import type { QuizQuestion } from '../src/data/questions';
import { getRoundCategories, selectQuestionsForRound } from '../src/lib/questionSelection';

function question(id: string, category: string, language = 'de'): QuizQuestion {
  return {
    id,
    question: `Frage ${id}`,
    answers: ['A', 'B', 'C', 'D'],
    correctIndex: 0,
    category,
    language,
  };
}

test('verteilt Punkte gleichmäßig und gleicht knappe Kategorien aus', () => {
  const questions = [
    ...['a1', 'a2', 'a3', 'a4'].map((id) => question(id, 'A')),
    ...['b1', 'b2'].map((id) => question(id, 'B')),
  ];
  const selected = selectQuestionsForRound(questions, 5, { categories: ['A', 'B'] }, () => 0.5);
  assert.equal(selected.length, 5);
  assert.equal(selected.filter((item) => item.category === 'A').length, 3);
  assert.equal(selected.filter((item) => item.category === 'B').length, 2);
});

test('wählt bei Punktzahl gleich Kategoriezahl eine Frage pro Kategorie', () => {
  const questions = [
    ...['a1', 'a2'].map((id) => question(id, 'A')),
    ...['b1', 'b2'].map((id) => question(id, 'B')),
  ];
  const selected = selectQuestionsForRound(questions, 2, { categories: ['A', 'B'] });
  assert.equal(selected.length, 2);
  assert.equal(selected.filter((item) => item.category === 'A').length, 1);
  assert.equal(selected.filter((item) => item.category === 'B').length, 1);
});

test('wählt bei mehr Kategorien als Punkten zufällig Kategorien aus', () => {
  const questions = [
    ...['a1', 'a2'].map((id) => question(id, 'A')),
    ...['b1', 'b2'].map((id) => question(id, 'B')),
    ...['c1', 'c2'].map((id) => question(id, 'C')),
  ];
  const selected = selectQuestionsForRound(questions, 2, undefined, () => 0.25);
  assert.equal(selected.length, 2);
  assert.equal(new Set(selected.map((item) => item.category)).size, 2);
});

test('zählt nur Kategorien mit Fragen in der ausgewählten Sprache', () => {
  const questions = [
    question('de-at', 'Altes Testament', 'de'),
    question('de-nt', 'Neues Testament', 'de'),
    question('en-at', 'Altes Testament', 'en'),
    question('en-other', 'Andere', 'en'),
  ];
  assert.deepEqual(
    getRoundCategories(questions, { language: 'de' }).sort(),
    ['Altes Testament', 'Neues Testament'],
  );
  assert.deepEqual(getRoundCategories(questions, { language: 'en' }).sort(), ['Altes Testament', 'Andere']);
});

test('filtert nach Sprachkürzel', () => {
  const questions = [question('de1', 'A', 'de'), question('en1', 'A', 'en')];
  const selected = selectQuestionsForRound(questions, 1, { language: 'en' });
  assert.deepEqual(selected.map((item) => item.id), ['en1']);
});

test('meldet zu wenige verfügbare Fragen verständlich', () => {
  assert.throws(
    () => selectQuestionsForRound([question('one', 'A')], 2),
    /nur 1 Fragen vorhanden/,
  );
});
