import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDayProgress,
  calculateMacros,
  calculateWeeklyExerciseTotals,
  calculateWeeklyVolume,
  formatTimerSeconds,
  getEffectiveExercise,
  getScheduleForMode,
  getTodayVietnameseDayId,
  hydrateState,
} from './training';

test('both 5-day and 4-day plans strictly keep Thursday as full rest recovery', () => {
  const plan5 = getScheduleForMode('5day');
  const plan4 = getScheduleForMode('4day');

  const thu5 = plan5.find((d) => d.id === 'thu');
  const thu4 = plan4.find((d) => d.id === 'thu');

  assert.equal(plan5.length, 7);
  assert.equal(plan4.length, 7);
  assert.equal(thu5?.category, 'rest');
  assert.equal(thu4?.category, 'rest');
  assert.equal(thu5?.exercises.length, 0);
  assert.equal(thu4?.exercises.length, 0);
  assert.ok((thu5?.recoveryItems?.length ?? 0) >= 4);
});

test('weekly volume is balanced across aesthetic muscle groups', () => {
  const plan5 = getScheduleForMode('5day');
  const volume = calculateWeeklyVolume(plan5);
  assert.equal(volume.length, 6);
  for (const stat of volume) {
    assert.ok(stat.sets >= 6, `Expected ${stat.muscle} to have at least 6 sets, got ${stat.sets}`);
  }

  const chest = volume.find((v) => v.muscle === 'chest')!;
  const shoulders = volume.find((v) => v.muscle === 'shoulders')!;
  const back = volume.find((v) => v.muscle === 'back')!;
  assert.ok(shoulders.sets >= chest.sets, 'Shoulders should be emphasized for aesthetic V-taper');
  assert.ok(back.sets >= chest.sets, 'Back volume should match or exceed chest for posture');
});

test('all exercises and alternatives are 100% equipment-free (floor, wall, pull-up bar only)', () => {
  const forbidden = /\b(dumbbell|barbell|cable|machine|pec deck|leg press|leg curl|tạ đơn|dây cáp|máy kéo|máy ngồi|dây kháng lực)\b/i;
  for (const mode of ['5day', '4day'] as const) {
    for (const day of getScheduleForMode(mode)) {
      for (const ex of day.exercises) {
        assert.equal(forbidden.test(ex.nameVi), false, `Forbidden equipment in ${ex.nameVi}`);
        assert.equal(forbidden.test(ex.nameEn), false, `Forbidden equipment in ${ex.nameEn}`);
        assert.equal(
          forbidden.test(ex.alternative.nameVi),
          false,
          `Forbidden equipment in alt ${ex.alternative.nameVi}`
        );
        assert.equal(
          forbidden.test(ex.alternative.nameEn),
          false,
          `Forbidden equipment in alt ${ex.alternative.nameEn}`
        );
      }
    }
  }
});

test('day progress handles strength exercises, rest checklist, and empty edge cases', () => {
  const plan5 = getScheduleForMode('5day');
  const monday = plan5[0];
  const thursday = plan5[3];

  assert.deepEqual(calculateDayProgress(monday, {}, {}), {
    completed: 0,
    total: 5,
    percent: 0,
  });

  const logs = {
    [monday.exercises[0].id]: { completed: true, weightKg: '14', repsDone: '12' },
    [monday.exercises[1].id]: { completed: true, weightKg: '45', repsDone: '10' },
  };
  assert.deepEqual(calculateDayProgress(monday, logs, {}), {
    completed: 2,
    total: 5,
    percent: 40,
  });

  const thuChecks = {
    [thursday.recoveryItems![0].id]: true,
    [thursday.recoveryItems![1].id]: true,
  };
  assert.equal(calculateDayProgress(thursday, {}, thuChecks).completed, 2);
});

test('weekly exercise totals count only strength sessions', () => {
  const plan4 = getScheduleForMode('4day');
  const totalsEmpty = calculateWeeklyExerciseTotals(plan4, {});
  assert.equal(totalsEmpty.completed, 0);
  assert.equal(totalsEmpty.percent, 0);
  assert.ok(totalsEmpty.total >= 18);

  const firstId = plan4[0].exercises[0].id;
  const totalsOne = calculateWeeklyExerciseTotals(plan4, {
    [firstId]: { completed: true, weightKg: '12', repsDone: '12' },
  });
  assert.equal(totalsOne.completed, 1);
  assert.ok(totalsOne.percent > 0);
});

test('formatTimerSeconds formats mm:ss and clamps negative numbers', () => {
  assert.equal(formatTimerSeconds(90), '01:30');
  assert.equal(formatTimerSeconds(60), '01:00');
  assert.equal(formatTimerSeconds(5), '00:05');
  assert.equal(formatTimerSeconds(0), '00:00');
  assert.equal(formatTimerSeconds(-12), '00:00');
});

test('getEffectiveExercise swaps cleanly between primary and alternative exercise', () => {
  const ex = getScheduleForMode('5day')[0].exercises[0];
  const primary = getEffectiveExercise(ex, {});
  assert.equal(primary.isSwapped, false);
  assert.equal(primary.nameVi, ex.nameVi);

  const swapped = getEffectiveExercise(ex, { [ex.id]: true });
  assert.equal(swapped.isSwapped, true);
  assert.equal(swapped.nameVi, ex.alternative.nameVi);
});

test('calculateMacros computes Mifflin-St Jeor accurately across goals', () => {
  const recomp = calculateMacros({
    sex: 'male',
    age: 26,
    heightCm: 172,
    weightKg: 68,
    goal: 'recomp',
    activityFactor: 1.5,
  });
  // BMR = 10*68 + 6.25*172 - 5*26 + 5 = 680 + 1075 - 130 + 5 = 1630
  assert.equal(recomp.bmr, 1630);
  assert.equal(recomp.tdee, 2445);
  assert.equal(recomp.targetCalories, 2445);
  assert.equal(recomp.proteinGrams, Math.round(68 * 1.8));
  assert.ok(recomp.carbGrams > 150);
  assert.ok(recomp.waterLiters >= 2.2);

  const cut = calculateMacros({
    sex: 'female',
    age: 24,
    heightCm: 162,
    weightKg: 54,
    goal: 'mild_cut',
    activityFactor: 1.4,
  });
  assert.equal(cut.calorieDelta, -250);
  assert.equal(cut.targetCalories, cut.tdee - 250);
  assert.equal(cut.proteinGrams, Math.round(54 * 2.0));
});

test('getTodayVietnameseDayId maps JS day indices correctly', () => {
  assert.equal(getTodayVietnameseDayId(new Date('2026-12-24T12:00:00')), 'thu');
  assert.equal(getTodayVietnameseDayId(new Date('2026-12-27T12:00:00')), 'sun');
  assert.equal(getTodayVietnameseDayId(new Date('2026-12-21T12:00:00')), 'mon');
});

test('hydrateState safely recovers from corrupted JSON and clamps bounds', () => {
  const broken = hydrateState('{not-valid-json');
  assert.equal(broken.mode, '5day');
  assert.deepEqual(broken.completedSessions, []);

  const valid = hydrateState(
    JSON.stringify({
      mode: '4day',
      selectedDay: 'thu',
      macroInput: { sex: 'female', age: 5, heightCm: 300, weightKg: 10, goal: 'mild_cut' },
    })
  );
  assert.equal(valid.mode, '4day');
  assert.equal(valid.selectedDay, 'thu');
  assert.equal(valid.macroInput.age, 15);
  assert.equal(valid.macroInput.heightCm, 220);
  assert.equal(valid.macroInput.weightKg, 35);
});
