import { Check } from 'lucide-react';
import { COACH_ESSAYS, DAILY_AESTHETIC_HABITS } from '../data/plans';
import type { BiologicalSex, MacroGoal, MacroInput } from '../types/training';
import { calculateMacros } from '../utils/training';

interface AdviceViewProps {
  macroInput: MacroInput;
  dailyHabits: Record<string, boolean>;
  onChangeMacroInput: (patch: Partial<MacroInput>) => void;
  onToggleHabit: (habitId: string) => void;
}

const GOAL_OPTIONS: { id: MacroGoal; label: string; hint: string }[] = [
  {
    id: 'recomp',
    label: 'Giữ cân & nét hơn',
    hint: 'Ăn ngang mức duy trì, vừa gọn mỡ vừa tăng độ nét tự nhiên.',
  },
  {
    id: 'mild_cut',
    label: 'Giảm mỡ nhẹ',
    hint: 'Thâm hụt 250 kcal/ngày để rõ múi bụng và đường cắt vai.',
  },
  {
    id: 'lean_bulk',
    label: 'Tăng cơ gọn',
    hint: 'Dư nhẹ 200 kcal/ngày để đầy vai và ngực trên mà không tích mỡ.',
  },
];

export function AdviceView({
  macroInput,
  dailyHabits,
  onChangeMacroInput,
  onToggleHabit,
}: AdviceViewProps) {
  const result = calculateMacros(macroInput);
  const completedHabits = DAILY_AESTHETIC_HABITS.filter((h) => dailyHabits[h.id]).length;

  return (
    <div className="space-y-12">
      <div className="space-y-2 max-w-2xl">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171C19] tracking-tight">
          Góc góp ý để cơ nét & thẩm mỹ bền vững
        </h1>
        <p className="text-sm sm:text-[15px] leading-relaxed text-[#525D56]">
          Những lời khuyên thực tế nhất khi tập 100% không dụng cụ kết hợp xà đơn: cách tăng
          tiến không cần thêm cân, giữ cổ tay và vai khỏe, tận dụng ngày nghỉ Thứ 5 và ăn uống
          để cơ nét bền vững.
        </p>
      </div>

      {/* Macro & Nutrition Calculator */}
      <section
        aria-labelledby="macro-heading"
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        <div className="lg:col-span-5 bg-white border border-[#DFE4DF] rounded-xl p-5 sm:p-6 space-y-5">
          <div>
            <h2 id="macro-heading" className="font-display text-lg font-bold text-[#171C19]">
              Ước tính năng lượng & đạm mỗi ngày
            </h2>
            <p className="mt-1 text-xs text-[#525D56]">
              Tính nhanh theo công thức Mifflin-St Jeor cho nhịp tập vừa phải.
            </p>
          </div>

          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Giới tính</span>
                <div className="flex p-1 bg-[#EFF2EF] rounded-lg">
                  {(['male', 'female'] as BiologicalSex[]).map((sex) => (
                    <button
                      key={sex}
                      type="button"
                      onClick={() => onChangeMacroInput({ sex })}
                      aria-pressed={macroInput.sex === sex}
                      className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                        macroInput.sex === sex
                          ? 'bg-white text-[#171C19] shadow-xs'
                          : 'text-[#525D56] hover:text-[#171C19]'
                      }`}
                    >
                      {sex === 'male' ? 'Nam' : 'Nữ'}
                    </button>
                  ))}
                </div>
              </div>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Tuổi</span>
                <input
                  type="number"
                  min={15}
                  max={80}
                  value={macroInput.age}
                  onChange={(e) =>
                    onChangeMacroInput({ age: Number(e.target.value) || 26 })
                  }
                  className="w-full px-3 py-2 font-mono text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Chiều cao (cm)</span>
                <input
                  type="number"
                  min={130}
                  max={220}
                  value={macroInput.heightCm}
                  onChange={(e) =>
                    onChangeMacroInput({ heightCm: Number(e.target.value) || 170 })
                  }
                  className="w-full px-3 py-2 font-mono text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Cân nặng (kg)</span>
                <input
                  type="number"
                  min={35}
                  max={160}
                  value={macroInput.weightKg}
                  onChange={(e) =>
                    onChangeMacroInput({ weightKg: Number(e.target.value) || 65 })
                  }
                  className="w-full px-3 py-2 font-mono text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </label>
            </div>

            <div className="space-y-1.5">
              <span className="text-xs font-medium text-[#525D56]">Mục tiêu hiện tại</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {GOAL_OPTIONS.map((opt) => {
                  const active = macroInput.goal === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChangeMacroInput({ goal: opt.id })}
                      aria-pressed={active}
                      className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'bg-[#1E563B] text-white border-[#1E563B]'
                          : 'bg-white text-[#525D56] border-[#DFE4DF] hover:text-[#171C19]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-[#6D7871]">
                {GOAL_OPTIONS.find((o) => o.id === macroInput.goal)?.hint}
              </p>
            </div>
          </div>
        </div>

        {/* Result panel + daily habits */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-[#DFE4DF] rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2 pb-4 border-b border-[#E8ECE8]">
              <div>
                <p className="text-xs text-[#6D7871]">Năng lượng gợi ý mỗi ngày</p>
                <p className="mt-1 flex items-baseline gap-2 text-[#171C19]">
                  <span className="font-mono text-3xl sm:text-4xl font-semibold tabular-nums">
                    {result.targetCalories.toLocaleString('vi-VN')}
                  </span>
                  <span className="text-base font-medium text-[#525D56]">kcal</span>
                </p>
              </div>
              <p className="text-xs text-[#525D56] tabular-nums">
                Duy trì (TDEE): {result.tdee.toLocaleString('vi-VN')} kcal
                {result.calorieDelta !== 0 &&
                  ` · ${result.calorieDelta > 0 ? '+' : ''}${result.calorieDelta} kcal`}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-5">
              <div>
                <p className="text-xs text-[#6D7871]">Đạm (Protein)</p>
                <p className="mt-1 flex items-baseline gap-1 text-[#1E563B]">
                  <span className="font-mono text-xl font-semibold tabular-nums">
                    {result.proteinGrams}
                  </span>
                  <span className="text-xs font-medium">g</span>
                </p>
                <p className="text-[11px] text-[#6D7871]">Giữ nét sợi cơ</p>
              </div>
              <div>
                <p className="text-xs text-[#6D7871]">Tinh bột (Carb)</p>
                <p className="mt-1 flex items-baseline gap-1 text-[#171C19]">
                  <span className="font-mono text-xl font-semibold tabular-nums">
                    {result.carbGrams}
                  </span>
                  <span className="text-xs font-medium text-[#525D56]">g</span>
                </p>
                <p className="text-[11px] text-[#6D7871]">Năng lượng buổi tập</p>
              </div>
              <div>
                <p className="text-xs text-[#6D7871]">Chất béo tốt</p>
                <p className="mt-1 flex items-baseline gap-1 text-[#171C19]">
                  <span className="font-mono text-xl font-semibold tabular-nums">
                    {result.fatGrams}
                  </span>
                  <span className="text-xs font-medium text-[#525D56]">g</span>
                </p>
                <p className="text-[11px] text-[#6D7871]">Cân bằng nội tiết</p>
              </div>
              <div>
                <p className="text-xs text-[#6D7871]">Nước mỗi ngày</p>
                <p className="mt-1 flex items-baseline gap-1 text-[#171C19]">
                  <span className="font-mono text-xl font-semibold tabular-nums">
                    {result.waterLiters.toLocaleString('vi-VN', {
                      minimumFractionDigits: 1,
                      maximumFractionDigits: 1,
                    })}
                  </span>
                  <span className="text-xs font-medium text-[#525D56]">lít</span>
                </p>
                <p className="text-[11px] text-[#6D7871]">Uống rải đều</p>
              </div>
            </div>
          </div>

          {/* Daily aesthetic checklist */}
          <div className="bg-white border border-[#DFE4DF] rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E8ECE8] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#171C19]">
                5 thói quen giúp cơ nét nhanh hơn
              </h3>
              <span className="font-mono text-xs text-[#525D56] tabular-nums">
                {completedHabits}/{DAILY_AESTHETIC_HABITS.length}
              </span>
            </div>
            <div className="divide-y divide-[#EEF1EE]">
              {DAILY_AESTHETIC_HABITS.map((habit) => {
                const checked = Boolean(dailyHabits[habit.id]);
                return (
                  <button
                    key={habit.id}
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => onToggleHabit(habit.id)}
                    className="w-full text-left px-5 py-3.5 flex items-start gap-3.5 hover:bg-[#F6F8F6] transition-colors cursor-pointer"
                  >
                    <span
                      className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[#1E563B] border-[#1E563B] text-white'
                          : 'border-[#BCC5BE] bg-white'
                      }`}
                    >
                      {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                    </span>
                    <span className="min-w-0">
                      <span
                        className={`block text-sm font-medium ${
                          checked ? 'text-[#6D7871] line-through' : 'text-[#171C19]'
                        }`}
                      >
                        {habit.label}
                      </span>
                      <span className="block mt-0.5 text-xs text-[#6D7871]">{habit.detail}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Editorial Coaching Essays */}
      <section aria-labelledby="essays-heading" className="space-y-6">
        <h2
          id="essays-heading"
          className="font-display text-xl sm:text-2xl font-bold text-[#171C19] tracking-tight"
        >
          5 góp ý thực tế cho hành trình của bạn
        </h2>

        <div className="divide-y divide-[#DFE4DF] border-y border-[#DFE4DF]">
          {COACH_ESSAYS.map((essay) => (
            <article
              key={essay.id}
              className="py-7 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-8"
            >
              <div className="md:col-span-4 space-y-1.5">
                <span className="font-mono text-xs text-[#1E563B] tabular-nums">
                  {essay.number}.
                </span>
                <h3 className="font-display text-lg font-bold text-[#171C19] leading-snug">
                  {essay.title}
                </h3>
              </div>

              <div className="md:col-span-8 space-y-3 text-sm leading-relaxed text-[#525D56]">
                <p>{essay.summary}</p>
                <ul className="space-y-2 pl-4 list-disc marker:text-[#1E563B]/60">
                  {essay.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
                <p className="pt-1 text-[#171C19] font-medium">
                  Điểm cần nhớ: {essay.takeaway}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
