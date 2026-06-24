import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOpenTDBQuestions, OpenTDBQuestion } from '../src/services/opentdbImport';

// RNG determinista (identidad: no mezcla) para verificar correctIndex estable.
const noShuffle = () => 0;

const raw: OpenTDBQuestion[] = [
  // 1) válida
  {
    category: 'Science', type: 'multiple', difficulty: 'easy',
    question: 'What is H2O?',
    correct_answer: 'Water',
    incorrect_answers: ['Salt', 'Gold', 'Iron'],
  },
  // 2) válida con HTML entities
  {
    category: 'Science', type: 'multiple', difficulty: 'hard',
    question: 'Einstein&#039;s theory?',
    correct_answer: 'Relativity',
    incorrect_answers: ['Gravity', 'Strings', 'Quanta'],
  },
  // 3) DESCARTAR: booleana
  {
    category: 'Science', type: 'boolean', difficulty: 'easy',
    question: 'Sky is blue?',
    correct_answer: 'True',
    incorrect_answers: ['False'],
  },
  // 4) DESCARTAR: enunciado vacío
  {
    category: 'Science', type: 'multiple', difficulty: 'easy',
    question: '   ',
    correct_answer: 'A',
    incorrect_answers: ['B', 'C', 'D'],
  },
  // 5) DESCARTAR: solo 2 incorrectas (no son 4 opciones)
  {
    category: 'Science', type: 'multiple', difficulty: 'easy',
    question: 'Too few options?',
    correct_answer: 'A',
    incorrect_answers: ['B', 'C'],
  },
  // 6) DESCARTAR: opción vacía
  {
    category: 'Science', type: 'multiple', difficulty: 'medium',
    question: 'Empty option?',
    correct_answer: 'A',
    incorrect_answers: ['B', '', 'D'],
  },
];

test('importación: solo guarda multiple con texto y 4 opciones', () => {
  const { valid, discarded, reasons } = parseOpenTDBQuestions(raw, 'ciencia', noShuffle);

  console.log(`[d] Importadas (válidas): ${valid.length}`);
  console.log(`[e] Descartadas: ${discarded}`);
  reasons.forEach((r) => console.log(`   - descartada: ${r}`));

  assert.equal(valid.length, 2);
  assert.equal(discarded, 4);
  assert.equal(valid.length + discarded, raw.length);

  for (const q of valid) {
    assert.equal(q.options.length, 4, 'exactamente 4 opciones');
    assert.ok(q.text.trim().length > 0, 'enunciado en texto');
    assert.ok(q.correctIndex >= 0 && q.correctIndex < 4);
    assert.equal(q.options[q.correctIndex], q.options[q.correctIndex]);
    assert.equal(q.source, 'opentdb');
    assert.equal(q.category, 'ciencia');
  }

  // HTML decodificado
  assert.equal(valid[1].text, "Einstein's theory?");
  // correctIndex coherente con la opción correcta
  assert.equal(valid[0].options[valid[0].correctIndex], 'Water');
  console.log('[d] Ejemplo válido:', JSON.stringify(valid[0]));
});
