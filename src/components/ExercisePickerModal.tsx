import { useMemo, useState, type FormEvent } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { DIFFICULTY_LABEL, EXERCISE_LIBRARY } from '../data/exerciseLibrary';
import { MUSCLE_META } from '../data/plans';
import type {
  DifficultyLevel,
  Exercise,
  MuscleGroup,
} from '../types/training';

interface ExercisePickerModalProps {
  open: boolean;
  targetDayLabel: string;
  onClose: () => void;
  onAddExercise: (exercise: Exercise) => void;
}

type FilterMuscle = 'all' | MuscleGroup;
type ModalTab = 'library' | 'custom';

const MUSCLE_FILTERS: { id: FilterMuscle; label: string }[] = [
  { id: 'all', label: 'Tất cả' },
  { id: 'chest', label: 'Ngực' },
  { id: 'back', label: 'Lưng & Xô' },
  { id: 'shoulders', label: 'Vai' },
  { id: 'legs', label: 'Chân & Mông' },
  { id: 'arms', label: 'Tay' },
  { id: 'core', label: 'Bụng' },
];

export function ExercisePickerModal({
  open,
  targetDayLabel,
  onClose,
  onAddExercise,
}: ExercisePickerModalProps) {
  const [tab, setTab] = useState<ModalTab>('library');
  const [search, setSearch] = useState('');
  const [muscleFilter, setMuscleFilter] = useState<FilterMuscle>('all');
  const [barOnly, setBarOnly] = useState(false);
  const [diffFilter, setDiffFilter] = useState<'all' | DifficultyLevel>('all');
  const [recentlyAddedId, setRecentlyAddedId] = useState<string | null>(null);

  // Custom exercise form state
  const [nameVi, setNameVi] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [primaryMuscle, setPrimaryMuscle] = useState<MuscleGroup>('chest');
  const [sets, setSets] = useState('3');
  const [reps, setReps] = useState('10–12');
  const [restSeconds, setRestSeconds] = useState('75');
  const [cue, setCue] = useState('');
  const [formError, setFormError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return EXERCISE_LIBRARY.filter((ex) => {
      if (muscleFilter !== 'all' && ex.primaryMuscle !== muscleFilter) return false;
      if (barOnly && !ex.usesPullupBar) return false;
      if (diffFilter !== 'all' && ex.difficulty !== diffFilter) return false;
      if (q) {
        const hay = `${ex.nameVi} ${ex.nameEn} ${ex.muscleLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [search, muscleFilter, barOnly, diffFilter]);

  if (!open) return null;

  const handlePickLibrary = (exercise: Exercise) => {
    onAddExercise(exercise);
    setRecentlyAddedId(exercise.id);
    window.setTimeout(() => setRecentlyAddedId(null), 1100);
  };

  const handleCreateCustom = (e: FormEvent) => {
    e.preventDefault();
    if (nameVi.trim().length < 2) {
      setFormError('Vui lòng nhập tên bài tập (ít nhất 2 ký tự).');
      return;
    }
    const parsedSets = Math.min(12, Math.max(1, Math.round(Number(sets) || 3)));
    const parsedRest = Math.min(300, Math.max(15, Math.round(Number(restSeconds) || 60)));

    setFormError('');
    const custom: Exercise = {
      id: `user-${Date.now()}`,
      nameVi: nameVi.trim(),
      nameEn: nameEn.trim() || 'Bài tự tạo',
      primaryMuscle,
      secondaryMuscles: [],
      muscleLabel: MUSCLE_META[primaryMuscle].label,
      sets: parsedSets,
      reps: reps.trim() || '10–12',
      restSeconds: parsedRest,
      tempo: '2-1-2',
      cue: cue.trim() || 'Thực hiện chậm rãi, giữ đúng kỹ thuật và hít thở đều.',
      aestheticNote: 'Bài tập do bạn tự thêm vào lịch cá nhân.',
      alternative: {
        nameVi: 'Phiên bản chậm kiểm soát',
        nameEn: 'Slow Tempo Variant',
        cue: 'Giảm tốc độ pha hạ xuống còn 3 giây để tăng độ căng cơ.',
      },
    };
    onAddExercise(custom);
    setNameVi('');
    setNameEn('');
    setCue('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="picker-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#DFE4DF] rounded-xl w-full max-w-2xl max-h-[86vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DFE4DF] flex items-center justify-between gap-4">
          <div>
            <h2
              id="picker-modal-title"
              className="font-display text-lg font-bold text-[#171C19]"
            >
              Thêm bài tập vào {targetDayLabel}
            </h2>
            <p className="text-xs text-[#6D7871]">
              {EXERCISE_LIBRARY.length} bài không dụng cụ & xà đơn — hoặc tự nhập bài riêng
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng thư viện bài tập"
            className="p-2 text-[#525D56] hover:text-[#171C19] rounded-lg hover:bg-[#EFF2EF] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-3 flex items-center gap-1 border-b border-[#EEF1EE]">
          <button
            type="button"
            onClick={() => setTab('library')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === 'library'
                ? 'border-[#1E563B] text-[#1E563B]'
                : 'border-transparent text-[#525D56] hover:text-[#171C19]'
            }`}
          >
            Thư viện có sẵn ({EXERCISE_LIBRARY.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('custom')}
            className={`px-3 py-2 text-xs font-medium border-b-2 transition-colors cursor-pointer ${
              tab === 'custom'
                ? 'border-[#1E563B] text-[#1E563B]'
                : 'border-transparent text-[#525D56] hover:text-[#171C19]'
            }`}
          >
            Tự tạo bài mới
          </button>
        </div>

        {tab === 'library' ? (
          <>
            {/* Search & filters */}
            <div className="p-4 border-b border-[#EEF1EE] space-y-3 bg-[#FAFBF9]">
              <div className="relative">
                <Search className="w-4 h-4 text-[#6D7871] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm bài tập (ví dụ: kéo xà, chống đẩy, plank, squat...)"
                  aria-label="Tìm kiếm bài tập trong thư viện"
                  className="w-full pl-9 pr-3 py-2 text-sm text-[#171C19] bg-white border border-[#D4DBD5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {MUSCLE_FILTERS.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMuscleFilter(m.id)}
                    aria-pressed={muscleFilter === m.id}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      muscleFilter === m.id
                        ? 'bg-[#1E563B] text-white'
                        : 'bg-[#EFF2EF] text-[#525D56] hover:text-[#171C19]'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5 text-[#525D56] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={barOnly}
                    onChange={(e) => setBarOnly(e.target.checked)}
                    className="accent-[#1E563B]"
                  />
                  Chỉ hiện bài dùng xà đơn
                </label>

                <label className="inline-flex items-center gap-1.5 text-[#525D56]">
                  <span>Mức độ:</span>
                  <select
                    value={diffFilter}
                    onChange={(e) =>
                      setDiffFilter(e.target.value as 'all' | DifficultyLevel)
                    }
                    className="px-2 py-1 text-xs bg-white border border-[#D4DBD5] rounded-md text-[#171C19]"
                  >
                    <option value="all">Tất cả</option>
                    <option value="beginner">Cơ bản</option>
                    <option value="intermediate">Trung bình</option>
                    <option value="advanced">Nâng cao</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Results list */}
            <div className="flex-1 overflow-y-auto divide-y divide-[#EEF1EE]">
              {filtered.length === 0 ? (
                <div className="p-8 text-center space-y-2">
                  <p className="text-sm text-[#171C19] font-medium">
                    Không tìm thấy bài phù hợp
                  </p>
                  <p className="text-xs text-[#6D7871]">
                    Thử đổi từ khóa hoặc chuyển sang tab “Tự tạo bài mới”.
                  </p>
                </div>
              ) : (
                filtered.map((ex) => {
                  const justAdded = recentlyAddedId === ex.id;
                  return (
                    <div
                      key={ex.id}
                      className="px-5 py-3.5 flex items-start justify-between gap-4 hover:bg-[#F8FAF8]"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs text-[#6D7871]">
                          {ex.muscleLabel} · {DIFFICULTY_LABEL[ex.difficulty]}
                          {ex.usesPullupBar && ' · Xà đơn'}
                        </p>
                        <p className="text-sm font-semibold text-[#171C19]">{ex.nameVi}</p>
                        <p className="text-xs text-[#6D7871] tabular-nums">
                          <span className="font-mono">{ex.sets}</span> hiệp ×{' '}
                          <span className="font-mono">{ex.reps}</span> · Nghỉ{' '}
                          <span className="font-mono">{ex.restSeconds}s</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handlePickLibrary(ex)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors shrink-0 cursor-pointer whitespace-nowrap ${
                          justAdded
                            ? 'bg-[#E9F1EC] text-[#1E563B]'
                            : 'bg-[#1E563B] text-white hover:bg-[#17432E]'
                        }`}
                      >
                        {justAdded ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            Đã thêm
                          </>
                        ) : (
                          <>
                            <Plus className="w-3.5 h-3.5" />
                            Thêm
                          </>
                        )}
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </>
        ) : (
          <form onSubmit={handleCreateCustom} className="p-5 space-y-4 overflow-y-auto" noValidate>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Tên bài tập *</span>
                <input
                  type="text"
                  value={nameVi}
                  onChange={(e) => setNameVi(e.target.value)}
                  placeholder="Ví dụ: Chống đẩy vỗ tay nhẹ"
                  className="w-full px-3 py-2 text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Tên tiếng Anh (tuỳ chọn)</span>
                <input
                  type="text"
                  value={nameEn}
                  onChange={(e) => setNameEn(e.target.value)}
                  placeholder="Ví dụ: Explosive Push-Up"
                  className="w-full px-3 py-2 text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <label className="space-y-1.5 col-span-2 sm:col-span-1">
                <span className="text-xs font-medium text-[#525D56]">Nhóm cơ</span>
                <select
                  value={primaryMuscle}
                  onChange={(e) => setPrimaryMuscle(e.target.value as MuscleGroup)}
                  className="w-full px-2.5 py-2 text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg"
                >
                  <option value="chest">Ngực</option>
                  <option value="back">Lưng & Xô</option>
                  <option value="shoulders">Vai</option>
                  <option value="legs">Chân & Mông</option>
                  <option value="arms">Tay</option>
                  <option value="core">Bụng & Lõi</option>
                </select>
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Số hiệp</span>
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={sets}
                  onChange={(e) => setSets(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg tabular-nums"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Rep / Giây</span>
                <input
                  type="text"
                  value={reps}
                  onChange={(e) => setReps(e.target.value)}
                  placeholder="10–12"
                  className="w-full px-3 py-2 font-mono text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg tabular-nums"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Nghỉ (giây)</span>
                <input
                  type="number"
                  min={15}
                  max={300}
                  value={restSeconds}
                  onChange={(e) => setRestSeconds(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg tabular-nums"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#525D56]">Ghi chú kỹ thuật (tuỳ chọn)</span>
              <textarea
                rows={2}
                value={cue}
                onChange={(e) => setCue(e.target.value)}
                placeholder="Ghi nhớ tư thế, nhịp thở hoặc biến thể..."
                className="w-full px-3 py-2 text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
              />
            </label>

            {formError && (
              <p className="text-xs text-[#B91C1C]" role="alert">
                {formError}
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-[#525D56] hover:text-[#171C19] rounded-lg cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors cursor-pointer"
              >
                Thêm vào {targetDayLabel}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
