import { useEffect, useMemo, useState } from 'react';
import { AdviceView } from './components/AdviceView';
import { JournalView } from './components/JournalView';
import { OverviewView } from './components/OverviewView';
import { TopBar } from './components/TopBar';
import { WorkoutView } from './components/WorkoutView';
import type {
  BodyMetricEntry,
  DayId,
  ExerciseLog,
  MacroInput,
  PersistedState,
  PlanMode,
  ViewId,
  WorkoutDay,
} from './types/training';
import {
  STORAGE_KEY,
  calculateDayProgress,
  getScheduleForMode,
  getTodayVietnameseDayId,
  hydrateState,
} from './utils/training';

function loadFromStorage(): PersistedState {
  try {
    return hydrateState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return hydrateState(null);
  }
}

export default function App() {
  const [state, setState] = useState<PersistedState>(() => loadFromStorage());
  const [activeView, setActiveView] = useState<ViewId>('overview');

  const todayId = useMemo(() => getTodayVietnameseDayId(), []);
  const days = useMemo(() => getScheduleForMode(state.mode), [state.mode]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota or private-mode errors
    }
  }, [state]);

  const handleSelectView = (view: ViewId) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenToday = () => {
    setState((prev) => ({ ...prev, selectedDay: todayId }));
    setActiveView('workout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectDay = (dayId: DayId) => {
    setState((prev) => ({ ...prev, selectedDay: dayId }));
    setActiveView('workout');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleChangeMode = (mode: PlanMode) => {
    setState((prev) => ({ ...prev, mode }));
  };

  const handleUpdateExerciseLog = (
    exerciseId: string,
    patch: Partial<ExerciseLog>
  ) => {
    setState((prev) => {
      const current = prev.exerciseLogs[exerciseId] ?? {
        completed: false,
        weightKg: '',
        repsDone: '',
      };
      return {
        ...prev,
        exerciseLogs: {
          ...prev.exerciseLogs,
          [exerciseId]: { ...current, ...patch },
        },
      };
    });
  };

  const handleToggleSwapExercise = (exerciseId: string) => {
    setState((prev) => ({
      ...prev,
      swappedExercises: {
        ...prev.swappedExercises,
        [exerciseId]: !prev.swappedExercises[exerciseId],
      },
    }));
  };

  const handleToggleRecoveryCheck = (itemId: string) => {
    setState((prev) => ({
      ...prev,
      recoveryChecks: {
        ...prev.recoveryChecks,
        [itemId]: !prev.recoveryChecks[itemId],
      },
    }));
  };

  const handleToggleHabit = (habitId: string) => {
    setState((prev) => ({
      ...prev,
      dailyHabits: {
        ...prev.dailyHabits,
        [habitId]: !prev.dailyHabits[habitId],
      },
    }));
  };

  const handleResetDay = (day: WorkoutDay) => {
    setState((prev) => {
      const nextLogs = { ...prev.exerciseLogs };
      const nextChecks = { ...prev.recoveryChecks };

      for (const ex of day.exercises) {
        if (nextLogs[ex.id]) {
          nextLogs[ex.id] = { ...nextLogs[ex.id], completed: false };
        }
      }
      for (const item of day.recoveryItems ?? []) {
        delete nextChecks[item.id];
      }

      return {
        ...prev,
        exerciseLogs: nextLogs,
        recoveryChecks: nextChecks,
      };
    });
  };

  const handleSaveSession = (day: WorkoutDay, note: string) => {
    const progress = calculateDayProgress(day, state.exerciseLogs, state.recoveryChecks);
    const newSession = {
      id: `session-${Date.now()}`,
      dateIso: new Date().toISOString(),
      dayId: day.id,
      dayLabel: day.label,
      title: day.title,
      mode: state.mode,
      completedCount: progress.completed,
      totalCount: progress.total,
      estimatedMinutes: day.estimatedMinutes,
      note,
    };

    setState((prev) => ({
      ...prev,
      completedSessions: [newSession, ...prev.completedSessions],
    }));
  };

  const handleDeleteSession = (id: string) => {
    setState((prev) => ({
      ...prev,
      completedSessions: prev.completedSessions.filter((s) => s.id !== id),
    }));
  };

  const handleAddBodyMetric = (entry: Omit<BodyMetricEntry, 'id' | 'dateIso'>) => {
    const record: BodyMetricEntry = {
      id: `metric-${Date.now()}`,
      dateIso: new Date().toISOString(),
      ...entry,
    };
    setState((prev) => ({
      ...prev,
      bodyMetrics: [record, ...prev.bodyMetrics],
    }));
  };

  const handleDeleteBodyMetric = (id: string) => {
    setState((prev) => ({
      ...prev,
      bodyMetrics: prev.bodyMetrics.filter((m) => m.id !== id),
    }));
  };

  const handleChangeMacroInput = (patch: Partial<MacroInput>) => {
    setState((prev) => ({
      ...prev,
      macroInput: { ...prev.macroInput, ...patch },
    }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F6] text-[#171C19]">
      <TopBar
        activeView={activeView}
        onSelectView={handleSelectView}
        onOpenToday={handleOpenToday}
      />

      <main className="flex-1 w-full max-w-[1160px] mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {activeView === 'overview' && (
          <OverviewView
            mode={state.mode}
            days={days}
            todayId={todayId}
            exerciseLogs={state.exerciseLogs}
            recoveryChecks={state.recoveryChecks}
            onSelectDay={handleSelectDay}
            onChangeMode={handleChangeMode}
            onOpenAdvice={() => handleSelectView('advice')}
          />
        )}

        {activeView === 'workout' && (
          <WorkoutView
            mode={state.mode}
            days={days}
            selectedDayId={state.selectedDay}
            todayId={todayId}
            exerciseLogs={state.exerciseLogs}
            swappedExercises={state.swappedExercises}
            recoveryChecks={state.recoveryChecks}
            onChangeMode={handleChangeMode}
            onSelectDay={(dayId) =>
              setState((prev) => ({ ...prev, selectedDay: dayId }))
            }
            onUpdateExerciseLog={handleUpdateExerciseLog}
            onToggleSwapExercise={handleToggleSwapExercise}
            onToggleRecoveryCheck={handleToggleRecoveryCheck}
            onResetDay={handleResetDay}
            onSaveSession={handleSaveSession}
          />
        )}

        {activeView === 'journal' && (
          <JournalView
            completedSessions={state.completedSessions}
            bodyMetrics={state.bodyMetrics}
            onDeleteSession={handleDeleteSession}
            onAddBodyMetric={handleAddBodyMetric}
            onDeleteBodyMetric={handleDeleteBodyMetric}
            onGoToWorkout={() => handleSelectView('workout')}
          />
        )}

        {activeView === 'advice' && (
          <AdviceView
            macroInput={state.macroInput}
            dailyHabits={state.dailyHabits}
            onChangeMacroInput={handleChangeMacroInput}
            onToggleHabit={handleToggleHabit}
          />
        )}
      </main>

      <footer className="border-t border-[#DFE4DF] bg-white/60">
        <div className="max-w-[1160px] mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#6D7871]">
          <p>Cân Đối · Lộ trình rèn luyện vừa sức, nghỉ Thứ 5 hồi phục.</p>
          <p>Dữ liệu cá nhân được lưu trực tiếp trên trình duyệt của bạn.</p>
        </div>
      </footer>
    </div>
  );
}
