import { useEffect, useState } from 'react';
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowUp,
  Check,
  ChevronDown,
  ChevronUp,
  Pause,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Timer,
  Trash2,
} from 'lucide-react';
import { PLAN_META, PULLUP_IMAGE_PATH, RECOVERY_IMAGE_PATH } from '../data/plans';
import type { DayId, Exercise, ExerciseLog, PlanMode, WorkoutDay } from '../types/training';
import {
  calculateDayProgress,
  formatTimerSeconds,
  getEffectiveExercise,
} from '../utils/training';
import { ExercisePickerModal } from './ExercisePickerModal';
import { MediaFrame } from './MediaFrame';

interface WorkoutViewProps {
  mode: PlanMode;
  days: WorkoutDay[];
  selectedDayId: DayId;
  todayId: DayId;
  isDayCustomized: boolean;
  exerciseLogs: Record<string, ExerciseLog>;
  swappedExercises: Record<string, boolean>;
  recoveryChecks: Record<string, boolean>;
  onChangeMode: (mode: PlanMode) => void;
  onSelectDay: (dayId: DayId) => void;
  onUpdateExerciseLog: (exerciseId: string, patch: Partial<ExerciseLog>) => void;
  onToggleSwapExercise: (exerciseId: string) => void;
  onToggleRecoveryCheck: (itemId: string) => void;
  onResetDay: (day: WorkoutDay) => void;
  onSaveSession: (day: WorkoutDay, note: string) => void;
  onAddExercise: (dayId: DayId, exercise: Exercise) => void;
  onRemoveExercise: (dayId: DayId, exerciseId: string) => void;
  onMoveExercise: (dayId: DayId, exerciseId: string, direction: 'up' | 'down') => void;
  onUpdateExercisePlan: (
    dayId: DayId,
    exerciseId: string,
    patch: Partial<Pick<Exercise, 'sets' | 'reps' | 'restSeconds'>>
  ) => void;
  onResetDayPlan: (dayId: DayId) => void;
}

export function WorkoutView({
  mode,
  days,
  selectedDayId,
  todayId,
  isDayCustomized,
  exerciseLogs,
  swappedExercises,
  recoveryChecks,
  onChangeMode,
  onSelectDay,
  onUpdateExerciseLog,
  onToggleSwapExercise,
  onToggleRecoveryCheck,
  onResetDay,
  onSaveSession,
  onAddExercise,
  onRemoveExercise,
  onMoveExercise,
  onUpdateExercisePlan,
  onResetDayPlan,
}: WorkoutViewProps) {
  const activeDay = days.find((d) => d.id === selectedDayId) ?? days[0];
  const progress = calculateDayProgress(activeDay, exerciseLogs, recoveryChecks);

  const [expandedCues, setExpandedCues] = useState<Record<string, boolean>>({});
  const [sessionNote, setSessionNote] = useState('');
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  // Built-in rest timer
  const [timerPreset, setTimerPreset] = useState(90);
  const [secondsLeft, setSecondsLeft] = useState(90);
  const [timerRunning, setTimerRunning] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setTimerRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  const startTimerForRest = (secs: number) => {
    setTimerPreset(secs);
    setSecondsLeft(secs);
    setTimerRunning(true);
  };

  const toggleCue = (exerciseId: string) => {
    setExpandedCues((prev) => ({ ...prev, [exerciseId]: !prev[exerciseId] }));
  };

  const handleSaveSession = () => {
    const label = activeDay.label;
    onSaveSession(activeDay, sessionNote.trim());
    setSessionNote('');
    setSavedMessage(`Đã lưu buổi tập ${label} vào mục Nhật ký.`);
    window.setTimeout(() => setSavedMessage(null), 3200);
  };

  const handleSelectDayTab = (dayId: DayId) => {
    setSavedMessage(null);
    onSelectDay(dayId);
  };

  return (
    <div className="space-y-8">
      {/* Header row with mode switcher & edit toggle */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171C19] tracking-tight">
            Lịch tập chi tiết
          </h1>
          <p className="mt-1 text-sm text-[#525D56]">
            {PLAN_META[mode].subtitle}. Nhấn “Chỉnh sửa lịch” để thêm bài từ thư viện hoặc tùy
            biến theo ý bạn.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <div
            className="inline-flex items-center p-1 bg-[#E9EDE9] rounded-lg"
            role="group"
            aria-label="Chế độ lịch tập"
          >
            {(['5day', '4day'] as PlanMode[]).map((option) => {
              const active = mode === option;
              return (
                <button
                  key={option}
                  type="button"
                  onClick={() => onChangeMode(option)}
                  aria-pressed={active}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-[#171C19] shadow-xs'
                      : 'text-[#525D56] hover:text-[#171C19]'
                  }`}
                >
                  {PLAN_META[option].name}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => setEditMode((v) => !v)}
            aria-pressed={editMode}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              editMode
                ? 'bg-[#1E563B] text-white border-[#1E563B]'
                : 'bg-white text-[#171C19] border-[#DFE4DF] hover:bg-[#EFF2EF]'
            }`}
          >
            <Pencil className="w-3.5 h-3.5" />
            {editMode ? 'Xong chỉnh sửa' : 'Chỉnh sửa lịch'}
          </button>
        </div>
      </div>

      {/* Day selector strip */}
      <div
        className="flex items-center gap-2 overflow-x-auto pb-1"
        role="tablist"
        aria-label="Chọn ngày trong tuần"
      >
        {days.map((day) => {
          const isSelected = day.id === activeDay.id;
          const isRest = day.category === 'rest';
          const dayProg = calculateDayProgress(day, exerciseLogs, recoveryChecks);
          const isDone = dayProg.total > 0 && dayProg.completed === dayProg.total;

          return (
            <button
              key={day.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleSelectDayTab(day.id)}
              className={`min-w-[84px] flex-1 px-3 py-2.5 rounded-lg border text-left transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E563B] ${
                isSelected
                  ? isRest
                    ? 'bg-[#8F6327] text-white border-[#8F6327]'
                    : 'bg-[#1E563B] text-white border-[#1E563B]'
                  : isRest
                  ? 'bg-[#FAF6F0] text-[#8F6327] border-[#E4D7C4] hover:bg-[#F4EDE3]'
                  : 'bg-white text-[#171C19] border-[#DFE4DF] hover:bg-[#EFF2EF]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="font-display text-sm font-bold">{day.shortLabel}</span>
                {isDone && (
                  <Check
                    className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-[#1E563B]'}`}
                    aria-label="Đã xong"
                  />
                )}
              </div>
              <span
                className={`block mt-0.5 text-[11px] truncate ${
                  isSelected
                    ? 'text-white/85'
                    : isRest
                    ? 'text-[#8F6327]'
                    : 'text-[#6D7871]'
                }`}
              >
                {isRest
                  ? 'Nghỉ T5'
                  : day.category === 'active_recovery'
                  ? 'Nhẹ'
                  : day.id === todayId
                  ? 'Hôm nay'
                  : `${dayProg.completed}/${dayProg.total}`}
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Day Body */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-8 space-y-6">
          {/* Day intro header */}
          <div className="pb-5 border-b border-[#DFE4DF] space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs font-medium text-[#6D7871]">
                {activeDay.label} · {activeDay.intensityLabel}
                {activeDay.estimatedMinutes > 0 && ` · ~${activeDay.estimatedMinutes} phút`}
                {isDayCustomized && ' · Đã tùy chỉnh'}
              </p>

              {(editMode || isDayCustomized) && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Thêm bài từ thư viện
                  </button>
                  {isDayCustomized && (
                    <button
                      type="button"
                      onClick={() => onResetDayPlan(activeDay.id)}
                      className="px-2.5 py-1.5 text-xs font-medium text-[#525D56] hover:text-[#171C19] rounded-lg hover:bg-[#EFF2EF] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Khôi phục gốc
                    </button>
                  )}
                </div>
              )}
            </div>

            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#171C19]">
              {activeDay.title}
            </h2>
            <p className="text-sm text-[#525D56] leading-relaxed max-w-[65ch]">
              {activeDay.focusSummary}
            </p>
            {editMode && activeDay.id === 'thu' && (
              <p className="text-xs text-[#8F6327]">
                Gợi ý: Thứ 5 nên ưu tiên nghỉ hồi phục, nhưng bạn vẫn có thể thêm bài giãn cơ
                hoặc bài nhẹ từ thư viện nếu muốn.
              </p>
            )}
            <div className="pt-2 flex items-center gap-3">
              <div className="h-1.5 flex-1 max-w-xs bg-[#E6EBE6] rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    activeDay.category === 'rest' ? 'bg-[#8F6327]' : 'bg-[#1E563B]'
                  }`}
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <span className="font-mono text-xs text-[#525D56] tabular-nums">
                {progress.completed}/{progress.total} ({progress.percent}%)
              </span>
            </div>
          </div>

          {/* Strength exercises list */}
          {activeDay.category === 'strength' && (
            <div className="divide-y divide-[#DFE4DF] bg-white border border-[#DFE4DF] rounded-xl overflow-hidden">
              {activeDay.exercises.map((ex, idx) => {
                const log = exerciseLogs[ex.id] ?? {
                  completed: false,
                  weightKg: '',
                  repsDone: '',
                };
                const effective = getEffectiveExercise(ex, swappedExercises);
                const isExpanded = Boolean(expandedCues[ex.id]);

                return (
                  <article
                    key={ex.id}
                    className={`p-5 transition-colors ${
                      log.completed && !editMode ? 'bg-[#F4F8F5]' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      {!editMode ? (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={log.completed}
                          aria-label={`Đánh dấu hoàn thành bài ${effective.nameVi}`}
                          onClick={() =>
                            onUpdateExerciseLog(ex.id, { completed: !log.completed })
                          }
                          className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E563B] focus-visible:ring-offset-1 ${
                            log.completed
                              ? 'bg-[#1E563B] border-[#1E563B] text-white'
                              : 'border-[#BCC5BE] bg-white hover:border-[#1E563B]'
                          }`}
                        >
                          {log.completed && <Check className="w-4 h-4" strokeWidth={2.5} />}
                        </button>
                      ) : (
                        <div className="flex flex-col gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            aria-label={`Đưa bài ${effective.nameVi} lên trên`}
                            onClick={() => onMoveExercise(activeDay.id, ex.id, 'up')}
                            className="p-1 rounded border border-[#DFE4DF] text-[#525D56] hover:text-[#171C19] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === activeDay.exercises.length - 1}
                            aria-label={`Đưa bài ${effective.nameVi} xuống dưới`}
                            onClick={() => onMoveExercise(activeDay.id, ex.id, 'down')}
                            className="p-1 rounded border border-[#DFE4DF] text-[#525D56] hover:text-[#171C19] disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <div className="flex-1 min-w-0 space-y-3">
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs text-[#6D7871]">
                              {String(idx + 1).padStart(2, '0')} · {ex.muscleLabel}
                              {effective.isSwapped && ' · Đã đổi bài thay thế'}
                            </p>
                            <h3
                              className={`mt-0.5 text-base font-semibold leading-snug ${
                                log.completed && !editMode
                                  ? 'text-[#525D56] line-through decoration-[#1E563B]/40'
                                  : 'text-[#171C19]'
                              }`}
                            >
                              {effective.nameVi}
                            </h3>
                            <p className="text-xs text-[#6D7871]">{effective.nameEn}</p>
                          </div>

                          {!editMode ? (
                            <div className="font-mono text-xs text-[#171C19] tabular-nums shrink-0 sm:text-right space-y-0.5">
                              <p className="font-semibold">
                                {ex.sets} hiệp × {ex.reps}
                              </p>
                              <p className="text-[#6D7871]">
                                Nghỉ {ex.restSeconds}s · Nhịp {ex.tempo}
                              </p>
                            </div>
                          ) : (
                            <button
                              type="button"
                              aria-label={`Xóa bài ${effective.nameVi}`}
                              onClick={() => onRemoveExercise(activeDay.id, ex.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEE2E2]/50 rounded-md transition-colors self-start shrink-0 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Xóa
                            </button>
                          )}
                        </div>

                        {editMode ? (
                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <label className="inline-flex items-center gap-1.5 text-xs text-[#525D56]">
                              <span>Hiệp</span>
                              <input
                                type="number"
                                min={1}
                                max={12}
                                value={ex.sets}
                                aria-label={`Số hiệp kế hoạch cho ${ex.nameVi}`}
                                onChange={(e) =>
                                  onUpdateExercisePlan(activeDay.id, ex.id, {
                                    sets: Number(e.target.value) || 1,
                                  })
                                }
                                className="w-14 px-2 py-1 font-mono text-xs text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-md tabular-nums"
                              />
                            </label>

                            <label className="inline-flex items-center gap-1.5 text-xs text-[#525D56]">
                              <span>Rep / Giây</span>
                              <input
                                type="text"
                                value={ex.reps}
                                aria-label={`Rep kế hoạch cho ${ex.nameVi}`}
                                onChange={(e) =>
                                  onUpdateExercisePlan(activeDay.id, ex.id, {
                                    reps: e.target.value,
                                  })
                                }
                                className="w-24 px-2 py-1 font-mono text-xs text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-md tabular-nums"
                              />
                            </label>

                            <label className="inline-flex items-center gap-1.5 text-xs text-[#525D56]">
                              <span>Nghỉ (s)</span>
                              <input
                                type="number"
                                min={15}
                                max={300}
                                step={15}
                                value={ex.restSeconds}
                                aria-label={`Thời gian nghỉ cho ${ex.nameVi}`}
                                onChange={(e) =>
                                  onUpdateExercisePlan(activeDay.id, ex.id, {
                                    restSeconds: Number(e.target.value) || 60,
                                  })
                                }
                                className="w-16 px-2 py-1 font-mono text-xs text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-md tabular-nums"
                              />
                            </label>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-3 pt-1">
                            <label className="inline-flex items-center gap-1.5 text-xs text-[#525D56]">
                              <span>Hiệp xong</span>
                              <input
                                type="number"
                                inputMode="numeric"
                                step="1"
                                min="0"
                                max="15"
                                placeholder={`/${ex.sets}`}
                                aria-label={`Số hiệp hoàn thành cho ${effective.nameVi}`}
                                value={log.setsDone ?? ''}
                                onChange={(e) =>
                                  onUpdateExerciseLog(ex.id, { setsDone: e.target.value })
                                }
                                className="w-14 px-2 py-1 font-mono text-xs text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                              />
                            </label>

                            <label className="inline-flex items-center gap-1.5 text-xs text-[#525D56]">
                              <span>Rep / Giây</span>
                              <input
                                type="text"
                                placeholder="—"
                                aria-label={`Số rep hoặc giây thực hiện cho ${effective.nameVi}`}
                                value={log.repsDone}
                                onChange={(e) =>
                                  onUpdateExerciseLog(ex.id, { repsDone: e.target.value })
                                }
                                className="w-20 px-2 py-1 font-mono text-xs text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-md tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                              />
                            </label>

                            <button
                              type="button"
                              onClick={() => startTimerForRest(ex.restSeconds)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#1E563B] hover:bg-[#E9F1EC] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <Timer className="w-3.5 h-3.5" />
                              Đếm nghỉ {ex.restSeconds}s
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleSwapExercise(ex.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#525D56] hover:text-[#171C19] hover:bg-[#EFF2EF] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <ArrowLeftRight className="w-3.5 h-3.5" />
                              {effective.isSwapped ? 'Về bài chính' : 'Đổi bài'}
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleCue(ex.id)}
                              aria-expanded={isExpanded}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#525D56] hover:text-[#171C19] hover:bg-[#EFF2EF] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              Kỹ thuật
                              {isExpanded ? (
                                <ChevronUp className="w-3.5 h-3.5" />
                              ) : (
                                <ChevronDown className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        )}

                        {isExpanded && !editMode && (
                          <div className="pt-3 mt-1 border-t border-[#E8ECE8] space-y-1.5 text-xs leading-relaxed text-[#525D56]">
                            <p>
                              <strong className="text-[#171C19] font-medium">Cách thực hiện:</strong>{' '}
                              {effective.cue}
                            </p>
                            <p>
                              <strong className="text-[#171C19] font-medium">Ý nghĩa thẩm mỹ:</strong>{' '}
                              {ex.aestheticNote}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}

              {editMode && (
                <div className="p-4 bg-[#FAFBF9]">
                  <button
                    type="button"
                    onClick={() => setPickerOpen(true)}
                    className="w-full py-2.5 text-xs font-medium text-[#1E563B] hover:bg-[#E9F1EC] rounded-lg border border-dashed border-[#B7CBBF] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Thêm bài tập mới vào {activeDay.label}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Rest or Active Recovery Checklist */}
          {(activeDay.category === 'rest' || activeDay.category === 'active_recovery') && (
            <div className="divide-y divide-[#DFE4DF] bg-white border border-[#DFE4DF] rounded-xl overflow-hidden">
              {(activeDay.recoveryItems ?? []).map((item) => {
                const checked = Boolean(recoveryChecks[item.id]);
                return (
                  <div
                    key={item.id}
                    className={`p-5 flex items-start gap-4 transition-colors ${
                      checked ? 'bg-[#F8F5F0]' : 'bg-white'
                    }`}
                  >
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={checked}
                      aria-label={item.label}
                      onClick={() => onToggleRecoveryCheck(item.id)}
                      className={`mt-0.5 w-6 h-6 rounded-md border flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8F6327] ${
                        checked
                          ? 'bg-[#8F6327] border-[#8F6327] text-white'
                          : 'border-[#C9C1B6] bg-white hover:border-[#8F6327]'
                      }`}
                    >
                      {checked && <Check className="w-4 h-4" strokeWidth={2.5} />}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-semibold ${
                          checked ? 'text-[#6D7871] line-through' : 'text-[#171C19]'
                        }`}
                      >
                        {item.label}
                      </p>
                      <p className="mt-1 text-xs text-[#525D56] leading-relaxed">
                        {item.detail}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Save session bar */}
          <div className="bg-white border border-[#DFE4DF] rounded-xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <label className="flex-1 space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">
                  Ghi chú nhanh buổi này (không bắt buộc)
                </span>
                <input
                  type="text"
                  value={sessionNote}
                  onChange={(e) => setSessionNote(e.target.value)}
                  placeholder={
                    activeDay.category === 'rest'
                      ? 'Ví dụ: Ngủ đủ 7.5 tiếng, đi bộ công viên thoải mái...'
                      : 'Ví dụ: Kéo xà lên sạch 6 rep, giữ nhịp hạ chậm...'
                  }
                  className="w-full px-3 py-2 text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </label>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onResetDay(activeDay)}
                  className="px-3.5 py-2 text-sm font-medium text-[#525D56] hover:text-[#171C19] hover:bg-[#EFF2EF] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Đặt lại
                </button>
                <button
                  type="button"
                  onClick={handleSaveSession}
                  className="px-4 py-2 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E563B] focus-visible:ring-offset-2"
                >
                  Lưu buổi tập
                </button>
              </div>
            </div>

            {savedMessage && (
              <p className="text-xs font-medium text-[#1E563B]" role="status">
                {savedMessage}
              </p>
            )}
          </div>
        </div>

        {/* Right Side Context Column */}
        <aside className="lg:col-span-4 space-y-6">
          <MediaFrame
            src={
              activeDay.category === 'strength' ? PULLUP_IMAGE_PATH : RECOVERY_IMAGE_PATH
            }
            alt={
              activeDay.category === 'strength'
                ? 'Thanh xà đơn thép đen mờ gắn tường tối giản dưới ánh sáng buổi sáng'
                : 'Thảm tập, con lăn giãn cơ và bình nước trong không gian hồi phục yên tĩnh'
            }
            className="w-full aspect-[4/3] rounded-xl border border-[#DFE4DF]"
            fallbackTitle={activeDay.label}
          />

          {/* Rest timer panel for strength days */}
          {activeDay.category === 'strength' && (
            <div className="bg-white border border-[#DFE4DF] rounded-xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#171C19]">Đồng hồ nghỉ giữa hiệp</h3>
                <span className="text-xs text-[#6D7871]">
                  {secondsLeft === 0 ? 'Hết giờ nghỉ' : timerRunning ? 'Đang đếm' : 'Sẵn sàng'}
                </span>
              </div>

              <div className="font-mono text-4xl font-semibold text-[#171C19] tabular-nums tracking-tight">
                {formatTimerSeconds(secondsLeft)}
              </div>

              <div className="flex items-center gap-2">
                {[60, 75, 90, 120].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => {
                      setTimerRunning(false);
                      setTimerPreset(sec);
                      setSecondsLeft(sec);
                    }}
                    className={`flex-1 py-1.5 font-mono text-xs rounded-md border transition-colors cursor-pointer tabular-nums ${
                      timerPreset === sec
                        ? 'bg-[#EFF2EF] border-[#1E563B] text-[#1E563B] font-medium'
                        : 'bg-white border-[#DFE4DF] text-[#525D56] hover:text-[#171C19]'
                    }`}
                  >
                    {sec}s
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (secondsLeft === 0) setSecondsLeft(timerPreset);
                    setTimerRunning((r) => !r);
                  }}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors cursor-pointer"
                >
                  {timerRunning ? (
                    <>
                      <Pause className="w-4 h-4" />
                      Tạm dừng
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      Bắt đầu
                    </>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Đặt lại đồng hồ nghỉ"
                  onClick={() => {
                    setTimerRunning(false);
                    setSecondsLeft(timerPreset);
                  }}
                  className="p-2 text-[#525D56] hover:text-[#171C19] border border-[#DFE4DF] rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {/* Coach note for selected day */}
          <div className="bg-white border border-[#DFE4DF] rounded-xl p-5 space-y-2.5">
            <h3 className="text-sm font-semibold text-[#171C19]">Ghi chú cho {activeDay.label}</h3>
            <p className="text-sm leading-relaxed text-[#525D56]">{activeDay.coachNote}</p>
          </div>
        </aside>
      </div>

      <ExercisePickerModal
        open={pickerOpen}
        targetDayLabel={activeDay.label}
        onClose={() => setPickerOpen(false)}
        onAddExercise={(ex) => onAddExercise(activeDay.id, ex)}
      />
    </div>
  );
}
