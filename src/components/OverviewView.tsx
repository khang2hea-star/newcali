import { ArrowRight, Check } from 'lucide-react';
import { HERO_IMAGE_PATH, PLAN_META } from '../data/plans';
import type { DayId, ExerciseLog, PlanMode, WorkoutDay } from '../types/training';
import {
  calculateDayProgress,
  calculateWeeklyExerciseTotals,
  calculateWeeklyVolume,
  getAverageStrengthDuration,
} from '../utils/training';
import { MediaFrame } from './MediaFrame';

interface OverviewViewProps {
  mode: PlanMode;
  days: WorkoutDay[];
  todayId: DayId;
  exerciseLogs: Record<string, ExerciseLog>;
  recoveryChecks: Record<string, boolean>;
  onSelectDay: (dayId: DayId) => void;
  onChangeMode: (mode: PlanMode) => void;
  onOpenAdvice: () => void;
}

export function OverviewView({
  mode,
  days,
  todayId,
  exerciseLogs,
  recoveryChecks,
  onSelectDay,
  onChangeMode,
  onOpenAdvice,
}: OverviewViewProps) {
  const strengthDaysCount = days.filter((d) => d.category === 'strength').length;
  const avgDuration = getAverageStrengthDuration(days);
  const weeklyTotals = calculateWeeklyExerciseTotals(days, exerciseLogs);
  const volumeStats = calculateWeeklyVolume(days);
  const maxSets = Math.max(16, ...volumeStats.map((v) => Math.max(v.sets, v.targetMax)));

  return (
    <div className="space-y-12">
      {/* Split Hero: balanced 2-column grid with items-stretch */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-6 flex flex-col justify-between gap-8 py-2">
          <div className="space-y-5">
            <p className="text-xs font-medium text-[#525D56] tracking-normal">
              100% không dụng cụ · Có xà đơn · Nghỉ hồi phục Thứ 5
            </p>
            <h1 className="font-display text-[clamp(2.1rem,3.6vw,3.15rem)] font-bold leading-[1.12] tracking-tight text-[#171C19] text-balance">
              Rèn dáng cân đối, rõ nét mà không cần tập kiệt sức.
            </h1>
            <p className="text-[15px] leading-[1.7] text-[#525D56] max-w-[54ch]">
              Kế hoạch tập hoàn toàn bằng trọng lượng cơ thể kết hợp xà đơn ở mức vừa phải, tập
              trung vào ngực trên, lưng mở, vai gọn và vòng eo phẳng. Nghỉ trọn vẹn Thứ 5 giúp
              cơ bắp và gân khớp phục hồi bền vững.
            </p>
          </div>

          <div className="space-y-5">
            {/* Intensity mode switcher */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs text-[#6D7871]">Chọn nhịp độ tuần:</span>
              <div
                className="inline-flex items-center p-1 bg-[#E9EDE9] rounded-lg"
                role="group"
                aria-label="Chọn số buổi tập trong tuần"
              >
                {(['5day', '4day'] as PlanMode[]).map((option) => {
                  const active = mode === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      onClick={() => onChangeMode(option)}
                      aria-pressed={active}
                      className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
            </div>

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <button
                type="button"
                onClick={() => onSelectDay(todayId)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E563B] focus-visible:ring-offset-2"
              >
                Mở buổi tập hôm nay
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenAdvice}
                className="inline-flex items-center gap-1.5 px-1 sm:px-2 py-2 text-sm font-medium text-[#171C19] hover:text-[#1E563B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Xem góp ý từ HLV
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <MediaFrame
            src={HERO_IMAGE_PATH}
            alt="Không gian tập luyện tại nhà tối giản chỉ gồm thanh xà đơn gắn tường và thảm tập dưới ánh sáng tự nhiên"
            className="w-full h-[280px] sm:h-[360px] lg:h-full rounded-xl border border-[#DFE4DF]"
            fallbackTitle="Không gian tập xà đơn & bodyweight"
          />
        </div>
      </section>

      {/* Full-width 4-column summary strip directly below hero split */}
      <section
        aria-label="Tóm tắt kế hoạch tuần"
        className="grid grid-cols-2 lg:grid-cols-4 border-y border-[#DFE4DF] bg-white rounded-xl overflow-hidden"
      >
        <div className="p-5 sm:p-6 border-r border-b lg:border-b-0 border-[#DFE4DF]">
          <p className="text-xs text-[#6D7871]">Buổi tập sức mạnh</p>
          <p className="mt-2 flex items-baseline gap-1.5 text-[#171C19]">
            <span className="font-mono text-2xl font-semibold tabular-nums">{strengthDaysCount}</span>
            <span className="text-sm font-medium text-[#525D56]">buổi</span>
          </p>
          <p className="mt-1 text-xs text-[#525D56]">Mức độ vừa phải · RIR 2</p>
        </div>
        <div className="p-5 sm:p-6 lg:border-r border-b lg:border-b-0 border-[#DFE4DF]">
          <p className="text-xs text-[#6D7871]">Ngày nghỉ hồi phục</p>
          <p className="mt-2 font-display text-2xl font-bold text-[#8F6327]">Thứ 5</p>
          <p className="mt-1 text-xs text-[#525D56]">Nghỉ tập hoàn toàn giữa tuần</p>
        </div>
        <div className="p-5 sm:p-6 border-r border-[#DFE4DF]">
          <p className="text-xs text-[#6D7871]">Thời lượng trung bình</p>
          <p className="mt-2 flex items-baseline gap-1.5 text-[#171C19]">
            <span className="font-mono text-2xl font-semibold tabular-nums">{avgDuration}</span>
            <span className="text-sm font-medium text-[#525D56]">phút</span>
          </p>
          <p className="mt-1 text-xs text-[#525D56]">Dễ sắp xếp lịch làm việc</p>
        </div>
        <div className="p-5 sm:p-6">
          <p className="text-xs text-[#6D7871]">Tiến độ bài trong tuần</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-[#1E563B] tabular-nums">
            {weeklyTotals.completed}/{weeklyTotals.total}
          </p>
          <p className="mt-1 text-xs text-[#525D56] tabular-nums">
            Hoàn thành {weeklyTotals.percent}% khối lượng
          </p>
        </div>
      </section>

      {/* Weekly Schedule Overview Grid */}
      <section aria-labelledby="weekly-overview-heading" className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2
              id="weekly-overview-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[#171C19] tracking-tight"
            >
              Lịch trình cả tuần
            </h2>
            <p className="mt-1 text-sm text-[#525D56]">
              {PLAN_META[mode].subtitle}. Nhấn vào bất kỳ ngày nào để xem bài tập chi tiết.
            </p>
          </div>
          <span className="text-xs font-mono text-[#6D7871] tabular-nums">
            T2 — CN · 7 ngày cân bằng
          </span>
        </div>

        <div className="divide-y divide-[#DFE4DF] border border-[#DFE4DF] rounded-xl bg-white overflow-hidden">
          {days.map((day) => {
            const progress = calculateDayProgress(day, exerciseLogs, recoveryChecks);
            const isToday = day.id === todayId;
            const isRest = day.category === 'rest';
            const isActiveRec = day.category === 'active_recovery';

            return (
              <button
                key={day.id}
                type="button"
                onClick={() => onSelectDay(day.id)}
                className={`w-full text-left px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1E563B] ${
                  isRest
                    ? 'bg-[#FAF6F0] hover:bg-[#F4EDE3]'
                    : 'hover:bg-[#F6F8F6]'
                }`}
              >
                <div className="flex items-start sm:items-center gap-4 min-w-0">
                  <div className="w-16 shrink-0">
                    <span
                      className={`font-display text-sm font-bold block ${
                        isRest ? 'text-[#8F6327]' : 'text-[#171C19]'
                      }`}
                    >
                      {day.label}
                    </span>
                    {isToday && (
                      <span className="text-[11px] font-medium text-[#1E563B]">Hôm nay</span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#171C19] truncate">
                      {day.title}
                    </p>
                    <p className="mt-0.5 text-xs text-[#525D56]">
                      {day.intensityLabel}
                      {day.estimatedMinutes > 0 && ` · ~${day.estimatedMinutes} phút`}
                      {isRest && ' · Phục hồi hệ thần kinh'}
                      {isActiveRec && ' · Không tập sức mạnh'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 sm:gap-6 shrink-0 pl-20 sm:pl-0">
                  <div className="text-right">
                    {progress.total > 0 && progress.completed === progress.total ? (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-[#1E563B]">
                        <Check className="w-3.5 h-3.5" />
                        Hoàn thành
                      </span>
                    ) : (
                      <span className="font-mono text-xs text-[#525D56] tabular-nums">
                        {progress.completed}/{progress.total} mục
                      </span>
                    )}
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#6D7871]" />
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Aesthetic Muscle Balance Visualization (Inline SVG / Hairline Matrix) */}
      <section aria-labelledby="balance-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 space-y-3">
          <h2
            id="balance-heading"
            className="font-display text-xl sm:text-2xl font-bold text-[#171C19] tracking-tight"
          >
            Phân bổ khối cơ thẩm mỹ
          </h2>
          <p className="text-sm leading-relaxed text-[#525D56]">
            Số hiệp trực tiếp mỗi tuần được phân bổ đều trong khoảng thẩm mỹ vừa phải. Nhờ đó
            mỗi khối cơ đều rõ nét, hài hòa mà không làm thân hình quá dày hay lệch vai.
          </p>
          <p className="text-xs text-[#6D7871]">
            Gợi ý: Vùng tô xanh nhạt là khoảng hiệp lý tưởng cho người tập mức bình thường.
          </p>
        </div>

        <div className="lg:col-span-8 bg-white border border-[#DFE4DF] rounded-xl p-5 sm:p-6 space-y-4">
          {volumeStats.map((stat) => {
            const fillPct = Math.min(100, (stat.sets / maxSets) * 100);
            const zoneLeftPct = (stat.targetMin / maxSets) * 100;
            const zoneWidthPct = ((stat.targetMax - stat.targetMin) / maxSets) * 100;
            const inZone = stat.sets >= stat.targetMin && stat.sets <= stat.targetMax + 2;

            return (
              <div key={stat.muscle} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="min-w-0">
                    <span className="text-sm font-semibold text-[#171C19]">{stat.label}</span>
                    <span className="hidden sm:inline text-xs text-[#6D7871] ml-2">
                      · {stat.aestheticRole}
                    </span>
                  </div>
                  <span
                    className={`font-mono text-xs font-medium shrink-0 tabular-nums ${
                      inZone ? 'text-[#1E563B]' : 'text-[#525D56]'
                    }`}
                  >
                    {stat.sets} hiệp / tuần
                  </span>
                </div>

                {/* Custom accessible horizontal target bar */}
                <div
                  className="relative h-2.5 w-full rounded-full bg-[#EFF2EF] overflow-hidden"
                  role="img"
                  aria-label={`${stat.label}: ${stat.sets} hiệp mỗi tuần, khoảng gợi ý ${stat.targetMin} đến ${stat.targetMax}`}
                >
                  <div
                    className="absolute top-0 bottom-0 bg-[#D7E2DB]"
                    style={{ left: `${zoneLeftPct}%`, width: `${zoneWidthPct}%` }}
                  />
                  <div
                    className="absolute top-0 bottom-0 left-0 bg-[#1E563B] rounded-full transition-all duration-300"
                    style={{ width: `${fillPct}%` }}
                  />
                </div>
                <p className="sm:hidden text-xs text-[#6D7871]">{stat.aestheticRole}</p>
              </div>
            );
          })}

          <div className="pt-3 border-t border-[#E8ECE8] flex flex-wrap items-center gap-5 text-xs text-[#525D56]">
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-1.5 rounded-full bg-[#1E563B] inline-block" />
              Số hiệp của lịch hiện tại
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="w-3 h-1.5 rounded-full bg-[#D7E2DB] inline-block" />
              Khoảng thẩm mỹ vừa phải
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
