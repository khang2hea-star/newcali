import { MUSCLE_META, PLAN_4_DAY, PLAN_5_DAY } from '../data/plans';
import type {
  DayId,
  Exercise,
  ExerciseLog,
  MacroInput,
  MacroResult,
  MuscleGroup,
  MuscleVolumeStat,
  PersistedState,
  PlanMode,
  WorkoutDay,
} from '../types/training';

export const STORAGE_KEY = 'can_doi_workout_state_v1';

export const DEFAULT_MACRO_INPUT: MacroInput = {
  sex: 'male',
  age: 26,
  heightCm: 172,
  weightKg: 68,
  goal: 'recomp',
  activityFactor: 1.5,
};

export function getScheduleForMode(mode: PlanMode): WorkoutDay[] {
  return mode === '4day' ? PLAN_4_DAY : PLAN_5_DAY;
}

export function getDayById(mode: PlanMode, dayId: DayId): WorkoutDay {
  const days = getScheduleForMode(mode);
  return days.find((d) => d.id === dayId) ?? days[0];
}

export function getTodayVietnameseDayId(date: Date = new Date()): DayId {
  const jsDay = date.getDay();
  const map: Record<number, DayId> = {
    0: 'sun',
    1: 'mon',
    2: 'tue',
    3: 'wed',
    4: 'thu',
    5: 'fri',
    6: 'sat',
  };
  return map[jsDay] ?? 'mon';
}

export function calculateWeeklyVolume(days: WorkoutDay[]): MuscleVolumeStat[] {
  const totals: Record<MuscleGroup, number> = {
    chest: 0,
    shoulders: 0,
    back: 0,
    legs: 0,
    arms: 0,
    core: 0,
  };

  for (const day of days) {
    if (day.category !== 'strength') continue;
    for (const ex of day.exercises) {
      totals[ex.primaryMuscle] += ex.sets;
    }
  }

  const order: MuscleGroup[] = ['chest', 'shoulders', 'back', 'legs', 'arms', 'core'];
  return order.map((muscle) => ({
    muscle,
    label: MUSCLE_META[muscle].label,
    sets: totals[muscle],
    targetMin: MUSCLE_META[muscle].targetMin,
    targetMax: MUSCLE_META[muscle].targetMax,
    aestheticRole: MUSCLE_META[muscle].aestheticRole,
  }));
}

export function getAverageStrengthDuration(days: WorkoutDay[]): number {
  const strengthDays = days.filter((d) => d.category === 'strength');
  if (strengthDays.length === 0) return 0;
  const total = strengthDays.reduce((acc, d) => acc + d.estimatedMinutes, 0);
  return Math.round(total / strengthDays.length);
}

export function calculateDayProgress(
  day: WorkoutDay,
  exerciseLogs: Record<string, ExerciseLog>,
  recoveryChecks: Record<string, boolean>
): { completed: number; total: number; percent: number } {
  if (day.category === 'strength') {
    const total = day.exercises.length;
    if (total === 0) return { completed: 0, total: 0, percent: 0 };
    const completed = day.exercises.filter((ex) => exerciseLogs[ex.id]?.completed).length;
    return {
      completed,
      total,
      percent: Math.round((completed / total) * 100),
    };
  }

  const items = day.recoveryItems ?? [];
  const total = items.length;
  if (total === 0) return { completed: 0, total: 0, percent: 0 };
  const completed = items.filter((item) => Boolean(recoveryChecks[item.id])).length;
  return {
    completed,
    total,
    percent: Math.round((completed / total) * 100),
  };
}

export function calculateWeeklyExerciseTotals(
  days: WorkoutDay[],
  exerciseLogs: Record<string, ExerciseLog>
): { completed: number; total: number; percent: number } {
  let completed = 0;
  let total = 0;
  for (const day of days) {
    if (day.category !== 'strength') continue;
    for (const ex of day.exercises) {
      total += 1;
      if (exerciseLogs[ex.id]?.completed) completed += 1;
    }
  }
  return {
    completed,
    total,
    percent: total === 0 ? 0 : Math.round((completed / total) * 100),
  };
}

export function formatTimerSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function getEffectiveExercise(
  exercise: Exercise,
  swappedExercises: Record<string, boolean>
): { nameVi: string; nameEn: string; cue: string; isSwapped: boolean } {
  if (swappedExercises[exercise.id]) {
    return {
      nameVi: exercise.alternative.nameVi,
      nameEn: exercise.alternative.nameEn,
      cue: exercise.alternative.cue,
      isSwapped: true,
    };
  }
  return {
    nameVi: exercise.nameVi,
    nameEn: exercise.nameEn,
    cue: exercise.cue,
    isSwapped: false,
  };
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function calculateMacros(input: MacroInput): MacroResult {
  const age = clampNumber(input.age, 15, 80);
  const heightCm = clampNumber(input.heightCm, 130, 220);
  const weightKg = clampNumber(input.weightKg, 35, 160);
  const activityFactor = clampNumber(input.activityFactor, 1.2, 1.9);

  // Mifflin-St Jeor equation
  const sexConstant = input.sex === 'male' ? 5 : -161;
  const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + sexConstant);
  const tdee = Math.round(bmr * activityFactor);

  let calorieDelta = 0;
  let proteinPerKg = 1.8;
  let fatRatio = 0.25;

  if (input.goal === 'mild_cut') {
    calorieDelta = -250;
    proteinPerKg = 2.0;
    fatRatio = 0.24;
  } else if (input.goal === 'lean_bulk') {
    calorieDelta = 200;
    proteinPerKg = 1.7;
    fatRatio = 0.25;
  }

  const targetCalories = Math.max(1250, tdee + calorieDelta);
  const proteinGrams = Math.round(weightKg * proteinPerKg);
  const fatGrams = Math.round((targetCalories * fatRatio) / 9);
  const remainingCalories = Math.max(0, targetCalories - proteinGrams * 4 - fatGrams * 9);
  const carbGrams = Math.round(remainingCalories / 4);
  const waterLiters = Math.round(weightKg * 0.036 * 10) / 10;

  return {
    bmr,
    tdee,
    targetCalories,
    proteinGrams,
    fatGrams,
    carbGrams,
    waterLiters,
    calorieDelta,
  };
}

export function getInitialState(): PersistedState {
  return {
    mode: '5day',
    selectedDay: getTodayVietnameseDayId(),
    exerciseLogs: {},
    swappedExercises: {},
    recoveryChecks: {},
    dailyHabits: {},
    completedSessions: [],
    bodyMetrics: [],
    macroInput: { ...DEFAULT_MACRO_INPUT },
  };
}

export function hydrateState(raw: string | null): PersistedState {
  const fallback = getInitialState();
  if (!raw) return fallback;
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const validDays: DayId[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
    const mode: PlanMode = parsed.mode === '4day' ? '4day' : '5day';
    const selectedDay: DayId =
      parsed.selectedDay && validDays.includes(parsed.selectedDay)
        ? parsed.selectedDay
        : fallback.selectedDay;

    return {
      mode,
      selectedDay,
      exerciseLogs:
        parsed.exerciseLogs && typeof parsed.exerciseLogs === 'object'
          ? parsed.exerciseLogs
          : {},
      swappedExercises:
        parsed.swappedExercises && typeof parsed.swappedExercises === 'object'
          ? parsed.swappedExercises
          : {},
      recoveryChecks:
        parsed.recoveryChecks && typeof parsed.recoveryChecks === 'object'
          ? parsed.recoveryChecks
          : {},
      dailyHabits:
        parsed.dailyHabits && typeof parsed.dailyHabits === 'object'
          ? parsed.dailyHabits
          : {},
      completedSessions: Array.isArray(parsed.completedSessions)
        ? parsed.completedSessions
        : [],
      bodyMetrics: Array.isArray(parsed.bodyMetrics) ? parsed.bodyMetrics : [],
      macroInput:
        parsed.macroInput && typeof parsed.macroInput === 'object'
          ? {
              sex: parsed.macroInput.sex === 'female' ? 'female' : 'male',
              age: clampNumber(Number(parsed.macroInput.age) || 26, 15, 80),
              heightCm: clampNumber(Number(parsed.macroInput.heightCm) || 172, 130, 220),
              weightKg: clampNumber(Number(parsed.macroInput.weightKg) || 68, 35, 160),
              goal:
                parsed.macroInput.goal === 'mild_cut' ||
                parsed.macroInput.goal === 'lean_bulk'
                  ? parsed.macroInput.goal
                  : 'recomp',
              activityFactor: clampNumber(
                Number(parsed.macroInput.activityFactor) || 1.5,
                1.2,
                1.9
              ),
            }
          : { ...DEFAULT_MACRO_INPUT },
    };
  } catch {
    return fallback;
  }
}

export function formatShortDateVi(dateIso: string): string {
  try {
    const date = new Date(dateIso);
    if (Number.isNaN(date.getTime())) return dateIso;
    const day = String(date.getDate()).padStart(2, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    return `${day}/${month}`;
  } catch {
    return dateIso;
  }
}
