import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GameEngine, POINTS_PER_CORRECT } from '../src/services/gameEngine';

const questions = [
  { text: 'Capital de Francia?', options: ['Madrid', 'París', 'Roma', 'Berlín'], correctIndex: 1 },
  { text: '2 + 2 ?', options: ['3', '4', '5', '22'], correctIndex: 1 },
  { text: 'Planeta rojo?', options: ['Marte', 'Venus', 'Júpiter', 'Saturno'], correctIndex: 0 },
];

test('partida 2 jugadores: creación, juego completo, puntaje y ranking', () => {
  // (a) crear partida con 2 jugadores
  const game = new GameEngine(questions, [
    { userId: 'u1', username: 'Ana' },
    { userId: 'u2', username: 'Beto' },
  ]);
  assert.equal(game.players.length, 2);
  assert.equal(game.status, 'lobby');

  game.start();
  assert.equal(game.status, 'playing');
  console.log('[a] Partida creada con 2 jugadores: Ana, Beto');

  // (b) juego completo: Ana acierta las 3, Beto acierta solo la 2da
  const anaAnswers = [1, 1, 0]; // todas correctas
  const betoAnswers = [0, 1, 3]; // solo la segunda correcta
  let finished = false;
  let q = 0;
  while (!finished) {
    assert.ok(game.submitAnswer('u1', anaAnswers[q]));
    assert.ok(game.submitAnswer('u2', betoAnswers[q]));
    assert.ok(!game.submitAnswer('u1', 0), 'rechaza segunda respuesta del mismo jugador');
    assert.ok(game.allAnswered());
    const { scores, finished: f } = game.reveal();
    console.log(`[b] Pregunta ${q + 1} revelada -> ` +
      scores.map((s) => `${s.username}:${s.correct ? '✓' : '✗'}(+${s.delta})`).join('  '));
    finished = f;
    q++;
  }

  // (c) la partida finaliza al completar las preguntas
  assert.equal(game.status, 'finished');
  assert.equal(q, questions.length);
  console.log('[c] Estado final: finished');

  // (d) puntaje correcto
  const ana = game.players.find((p) => p.userId === 'u1')!;
  const beto = game.players.find((p) => p.userId === 'u2')!;
  assert.equal(ana.score, 3 * POINTS_PER_CORRECT);
  assert.equal(ana.correct, 3);
  assert.equal(beto.score, 1 * POINTS_PER_CORRECT);
  assert.equal(beto.correct, 1);

  // (e) ranking final ordenado por puntaje
  const ranking = game.getRanking();
  assert.equal(ranking[0].username, 'Ana');
  assert.equal(ranking[0].rank, 1);
  assert.equal(ranking[1].username, 'Beto');
  assert.equal(ranking[1].rank, 2);
  console.log('[d/e] Ranking final:');
  ranking.forEach((r) => console.log(`   #${r.rank} ${r.username} — ${r.score} pts (${r.correct} aciertos)`));
});

test('rechaza menos de 2 jugadores', () => {
  assert.throws(() => new GameEngine(questions, [{ userId: 'u1', username: 'Solo' }]));
});

test('modo solo: permite 1 jugador y completa la partida', () => {
  const game = new GameEngine(questions, [{ userId: 'u1', username: 'Solo' }], { solo: true });
  assert.equal(game.players.length, 1);
  game.start();
  assert.equal(game.status, 'playing');

  const answers = [1, 1, 0]; // todas correctas
  let finished = false;
  let q = 0;
  while (!finished) {
    assert.ok(game.submitAnswer('u1', answers[q]));
    assert.ok(game.allAnswered());
    finished = game.reveal().finished;
    q++;
  }
  assert.equal(game.status, 'finished');
  const ranking = game.getRanking();
  assert.equal(ranking.length, 1);
  assert.equal(ranking[0].rank, 1);
  assert.equal(ranking[0].correct, 3);
});
