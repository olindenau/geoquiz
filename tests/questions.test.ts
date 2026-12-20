import assert from 'node:assert/strict';
import test from 'node:test';

import { bibleQuizQuestions } from '../src/data/bibleQuizQuestions';
import { questions } from '../src/data/questions';

test('enthält genau 200 importierte AT-Fragen mit vier Antworten', () => {
  assert.equal(bibleQuizQuestions.length, 200);
  assert.equal(questions.length, 201);
  for (const question of bibleQuizQuestions) {
    assert.equal(question.category, 'Altes Testament');
    assert.equal(question.language, 'de');
    assert.equal(question.isBuiltIn, true);
    assert.equal(question.answers.length, 4);
    assert.ok(question.correctIndex >= 0 && question.correctIndex <= 3);
    assert.ok(question.answers[question.correctIndex]);
  }
});

test('verteilt richtige Antworten und behält die Quellantworten', () => {
  assert.deepEqual([...new Set(bibleQuizQuestions.map((question) => question.correctIndex))].sort(), [0, 1, 2, 3]);
  assert.equal(bibleQuizQuestions[0].answers[bibleQuizQuestions[0].correctIndex], 'Noah');
  assert.equal(bibleQuizQuestions[1].answers[bibleQuizQuestions[1].correctIndex], 'Adam');
  assert.equal(bibleQuizQuestions[2].answers[bibleQuizQuestions[2].correctIndex], '10');
});
