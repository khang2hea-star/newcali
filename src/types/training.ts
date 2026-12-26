export type PlanMode = '5day' | '4day';

export type DayId = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export type ViewId = 'overview' | 'workout' | 'arena' | 'journal' | 'advice';

export type MuscleGroup =
  | 'chest'
  | 'shoulders'
  | 'back'
  | 'legs'
  | 'arms'
  | 'core';

export type DayCategory = 'strength' | 'rest' | 'active_recovery';

export type DifficultyLevel = 'beginner' | 'intermediate' | 'advanced';

export interface ExerciseAlternative {
  nameVi: string;
  nameEn: string;
  cue: string;
}

export interface Exercise {
  id: string;
  nameVi: string;
  nameEn: string;
  primaryMuscle: MuscleGroup;
  secondaryMuscles: MuscleGroup[];
  muscleLabel: string;
  sets: number;
  reps: string;
  restSeconds: number;
  tempo: string;
  cue: string;
  aestheticNote: string;
  alternative: ExerciseAlternative;
}

export interface LibraryExercise extends Exercise {
  difficulty: DifficultyLevel;
  usesPullupBar: boolean;
}

export interface RecoveryItem {
  id: string;
  label: string;
  detail: string;
}

export interface WorkoutDay {
  id: DayId;
  shortLabel: string;
  label: string;
  title: string;
  focusSummary: string;
  category: DayCategory;
  estimatedMinutes: number;
  intensityLabel: string;
  coachNote: string;
  exercises: Exercise[];
  recoveryItems?: RecoveryItem[];
}

export interface ExerciseLog {
  completed: boolean;
  weightKg: string;
  setsDone?: string;
  repsDone: string;
}

export interface CompletedSession {
  id: string;
  dateIso: string;
  dayId: DayId;
  dayLabel: string;
  title: string;
  mode: PlanMode;
  completedCount: number;
  totalCount: number;
  estimatedMinutes: number;
  note: string;
}

export interface BodyMetricEntry {
  id: string;
  dateIso: string;
  weightKg: number;
  waistCm: number;
  shoulderNote: string;
}

export type BiologicalSex = 'male' | 'female';
export type MacroGoal = 'recomp' | 'mild_cut' | 'lean_bulk';

export interface MacroInput {
  sex: BiologicalSex;
  age: number;
  heightCm: number;
  weightKg: number;
  goal: MacroGoal;
  activityFactor: number;
}

export interface MacroResult {
  bmr: number;
  tdee: number;
  targetCalories: number;
  proteinGrams: number;
  fatGrams: number;
  carbGrams: number;
  waterLiters: number;
  calorieDelta: number;
}

export interface CoachEssay {
  id: string;
  number: string;
  title: string;
  summary: string;
  points: string[];
  takeaway: string;
}

export interface MuscleVolumeStat {
  muscle: MuscleGroup;
  label: string;
  sets: number;
  targetMin: number;
  targetMax: number;
  aestheticRole: string;
}

export type ArenaMode = '60s' | '90s' | 'race30';
export type ArenaResult = 'win' | 'loss' | 'draw' | 'solo';

export interface ArenaMatchRecord {
  id: string;
  dateIso: string;
  mode: ArenaMode;
  myReps: number;
  opponentReps: number;
  opponentName: string;
  result: ArenaResult;
}

export type CustomDayOverrides = Partial<
  Record<PlanMode, Partial<Record<DayId, Exercise[]>>>
>;

export interface PersistedState {
  mode: PlanMode;
  selectedDay: DayId;
  exerciseLogs: Record<string, ExerciseLog>;
  swappedExercises: Record<string, boolean>;
  recoveryChecks: Record<string, boolean>;
  dailyHabits: Record<string, boolean>;
  completedSessions: CompletedSession[];
  bodyMetrics: BodyMetricEntry[];
  macroInput: MacroInput;
  customSchedules: CustomDayOverrides;
  playerName: string;
  arenaHistory: ArenaMatchRecord[];
}
