import test from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISE_LIBRARY } from '../data/exerciseLibrary';
import {
  MATCHMAKING_SLOT_COUNT,
  PushupMotionDetector,
  buildMatchmakingOrder,
  evaluateArenaResult,
  generateRoomCode,
  matchmakingSlotPeerId,
  normalizeRoomCode,
  roomCodeToPeerId,
} from './arena';
import {
  addExerciseToSchedule,
  getEffectiveSchedule,
  moveExerciseInSchedule,
  removeExerciseFromSchedule,
  resetDayToDefault,
  updateExerciseInSchedule,
} from './training';

test('exercise library contains 40+ 100% equipment-free exercises covering all 6 muscle groups', () => {
  assert.ok(EXERCISE_LIBRARY.length >= 40, `Expected >=40 exercises, got ${EXERCISE_LIBRARY.length}`);
  const groups = new Set(EXERCISE_LIBRARY.map((e) => e.primaryMuscle));
  assert.equal(groups.size, 6);

  const forbidden = /\b(dumbbell|barbell|cable|machine|pec deck|leg press|leg curl|tạ đơn|dây cáp|máy kéo|máy ngồi|dây kháng lực)\b/i;
  for (const ex of EXERCISE_LIBRARY) {
    assert.equal(forbidden.test(ex.nameVi), false, `Forbidden term in ${ex.nameVi}`);
    assert.equal(forbidden.test(ex.nameEn), false, `Forbidden term in ${ex.nameEn}`);
  }
});

test('custom schedule helpers add, reorder, edit, remove, and reset exercises cleanly', () => {
  const sample = EXERCISE_LIBRARY[0];
  let overrides = addExerciseToSchedule({}, '5day', 'mon', sample);
  const afterAdd = getEffectiveSchedule('5day', overrides)[0].exercises;
  assert.equal(afterAdd.length, 6);
  const addedId = afterAdd[5].id;

  overrides = moveExerciseInSchedule(overrides, '5day', 'mon', addedId, 'up');
  const afterMove = getEffectiveSchedule('5day', overrides)[0].exercises;
  assert.equal(afterMove[4].id, addedId);

  overrides = updateExerciseInSchedule(overrides, '5day', 'mon', addedId, {
    sets: 5,
    reps: '12–16',
    restSeconds: 45,
  });
  const afterUpdate = getEffectiveSchedule('5day', overrides)[0].exercises[4];
  assert.equal(afterUpdate.sets, 5);
  assert.equal(afterUpdate.reps, '12–16');
  assert.equal(afterUpdate.restSeconds, 45);

  overrides = removeExerciseFromSchedule(overrides, '5day', 'mon', addedId);
  assert.equal(getEffectiveSchedule('5day', overrides)[0].exercises.length, 5);

  overrides = resetDayToDefault(overrides, '5day', 'mon');
  assert.equal(getEffectiveSchedule('5day', overrides)[0].exercises.length, 5);
  assert.equal(overrides['5day']?.['mon'], undefined);
});

test('room code helpers generate, normalize, and convert deterministically', () => {
  const code = generateRoomCode(() => 0.5);
  assert.match(code, /^CALI-\d{4}$/);
  assert.equal(normalizeRoomCode(' 4829 '), 'CALI-4829');
  assert.equal(normalizeRoomCode('cali-1234'), 'CALI-1234');
  assert.equal(roomCodeToPeerId('CALI-1234'), 'candoi-arena-v1-cali1234');
});

test('matchmaking slot helpers isolate modes and clamp slot indices deterministically', () => {
  const order = buildMatchmakingOrder();
  assert.equal(order.length, MATCHMAKING_SLOT_COUNT);
  assert.equal(order[0], 0);
  assert.equal(order[order.length - 1], MATCHMAKING_SLOT_COUNT - 1);

  assert.equal(matchmakingSlotPeerId('60s', 0), 'candoi-arena-v1-q-60s-0');
  assert.equal(matchmakingSlotPeerId('90s', 3), 'candoi-arena-v1-q-90s-3');
  assert.equal(matchmakingSlotPeerId('race30', 99), `candoi-arena-v1-q-race30-${MATCHMAKING_SLOT_COUNT - 1}`);
  assert.equal(matchmakingSlotPeerId('60s', -5), 'candoi-arena-v1-q-60s-0');
});

test('evaluateArenaResult handles win, loss, draw, and solo mode', () => {
  assert.equal(evaluateArenaResult(25, 18, false), 'win');
  assert.equal(evaluateArenaResult(12, 20, false), 'loss');
  assert.equal(evaluateArenaResult(15, 15, false), 'draw');
  assert.equal(evaluateArenaResult(10, 0, true), 'solo');
});

test('PushupMotionDetector counts clean down-up cycles and debounces jitter', () => {
  const detector = new PushupMotionDetector({ cooldownMs: 650 });
  let count = 0;

  // Baseline samples at top plank position
  for (let t = 0; t < 400; t += 100) {
    if (detector.pushSample(0.2, t).countedRep) count++;
  }
  assert.equal(count, 0);

  // Full push-up #1: go down, then return up
  const wave1 = [0.25, 0.36, 0.45, 0.48, 0.4, 0.25, 0.2];
  let t = 500;
  for (const s of wave1) {
    if (detector.pushSample(s, t).countedRep) count++;
    t += 120;
  }
  assert.equal(count, 1);

  // Too-fast jitter within cooldown should NOT count
  if (detector.pushSample(0.45, t + 50).countedRep) count++;
  if (detector.pushSample(0.2, t + 100).countedRep) count++;
  assert.equal(count, 1);

  // Full push-up #2 well after cooldown
  t += 900;
  const wave2 = [0.3, 0.44, 0.5, 0.35, 0.2, 0.2];
  for (const s of wave2) {
    if (detector.pushSample(s, t).countedRep) count++;
    t += 180;
  }
  assert.equal(count, 2);
});
