import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import type { BodyMetricEntry, CompletedSession } from '../types/training';
import { formatShortDateVi } from '../utils/training';

interface JournalViewProps {
  completedSessions: CompletedSession[];
  bodyMetrics: BodyMetricEntry[];
  onDeleteSession: (id: string) => void;
  onAddBodyMetric: (entry: Omit<BodyMetricEntry, 'id' | 'dateIso'>) => void;
  onDeleteBodyMetric: (id: string) => void;
  onGoToWorkout: () => void;
}

export function JournalView({
  completedSessions,
  bodyMetrics,
  onDeleteSession,
  onAddBodyMetric,
  onDeleteBodyMetric,
  onGoToWorkout,
}: JournalViewProps) {
  const [weightKg, setWeightKg] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [shoulderNote, setShoulderNote] = useState('');
  const [formError, setFormError] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const w = Number(weightKg);
    const waist = Number(waistCm);
    if (!Number.isFinite(w) || w < 35 || w > 180) {
      setFormError('Vui lòng nhập cân nặng hợp lệ (từ 35 đến 180 kg).');
      return;
    }
    if (!Number.isFinite(waist) || waist < 45 || waist > 150) {
      setFormError('Vui lòng nhập vòng eo hợp lệ (từ 45 đến 150 cm).');
      return;
    }
    setFormError('');
    onAddBodyMetric({
      weightKg: Math.round(w * 10) / 10,
      waistCm: Math.round(waist * 10) / 10,
      shoulderNote: shoulderNote.trim(),
    });
    setWeightKg('');
    setWaistCm('');
    setShoulderNote('');
  };

  // Prepare simple SVG sparkline data for waist trend if >= 2 points
  const chartEntries = [...bodyMetrics].reverse().slice(-8);
  const waistValues = chartEntries.map((m) => m.waistCm);
  const minWaist = waistValues.length ? Math.min(...waistValues) - 1 : 0;
  const maxWaist = waistValues.length ? Math.max(...waistValues) + 1 : 100;
  const span = Math.max(1, maxWaist - minWaist);

  const svgPoints = chartEntries
    .map((m, idx) => {
      const x =
        chartEntries.length === 1 ? 50 : (idx / (chartEntries.length - 1)) * 280 + 10;
      const y = 70 - ((m.waistCm - minWaist) / span) * 52;
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <div className="space-y-10">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171C19] tracking-tight">
          Nhật ký tập luyện & vóc dáng
        </h1>
        <p className="mt-1 text-sm text-[#525D56]">
          Theo dõi song song vòng eo và cân nặng. Khi eo giảm nhẹ hoặc giữ nguyên trong lúc sức
          mạnh tăng lên, đó là dấu hiệu cơ đang nét hơn rõ rệt.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Completed workouts list */}
        <section className="lg:col-span-7 space-y-4">
          <div className="flex items-baseline justify-between">
            <h2 className="font-display text-lg font-bold text-[#171C19]">
              Buổi tập đã lưu
            </h2>
            <span className="font-mono text-xs text-[#6D7871] tabular-nums">
              {completedSessions.length} buổi
            </span>
          </div>

          {completedSessions.length === 0 ? (
            <div className="bg-white border border-[#DFE4DF] rounded-xl p-8 text-center space-y-4">
              <p className="text-sm font-medium text-[#171C19]">
                Chưa có buổi tập nào được lưu
              </p>
              <p className="text-xs text-[#525D56] max-w-sm mx-auto leading-relaxed">
                Sau khi đánh dấu hoàn thành các bài tập (hoặc ngày nghỉ hồi phục Thứ 5), hãy
                nhấn “Lưu buổi tập” để lưu lại hành trình tại đây.
              </p>
              <button
                type="button"
                onClick={onGoToWorkout}
                className="px-4 py-2 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors cursor-pointer"
              >
                Mở lịch tuần
              </button>
            </div>
          ) : (
            <div className="divide-y divide-[#DFE4DF] bg-white border border-[#DFE4DF] rounded-xl overflow-hidden">
              {completedSessions.map((s) => (
                <div
                  key={s.id}
                  className="p-4 sm:p-5 flex items-start justify-between gap-4"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-xs text-[#6D7871] tabular-nums">
                      {formatShortDateVi(s.dateIso)} · {s.dayLabel} ·{' '}
                      {s.completedCount}/{s.totalCount} mục
                      {s.estimatedMinutes > 0 && ` · ~${s.estimatedMinutes} phút`}
                    </p>
                    <p className="text-sm font-semibold text-[#171C19]">{s.title}</p>
                    {s.note && (
                      <p className="text-xs text-[#525D56] leading-relaxed">{s.note}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label={`Xóa buổi tập ${s.dayLabel} ngày ${formatShortDateVi(s.dateIso)}`}
                    onClick={() => onDeleteSession(s.id)}
                    className="p-1.5 text-[#6D7871] hover:text-[#B91C1C] transition-colors shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Body metrics logger */}
        <section className="lg:col-span-5 space-y-5">
          <h2 className="font-display text-lg font-bold text-[#171C19]">
            Chỉ số theo tuần
          </h2>

          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#DFE4DF] rounded-xl p-5 space-y-4"
            noValidate
          >
            <div className="grid grid-cols-2 gap-3">
              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Cân nặng (kg)</span>
                <input
                  type="number"
                  step="0.1"
                  inputMode="decimal"
                  placeholder="68.0"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </label>

              <label className="space-y-1.5">
                <span className="text-xs font-medium text-[#525D56]">Vòng eo (cm)</span>
                <input
                  type="number"
                  step="0.5"
                  inputMode="decimal"
                  placeholder="78.0"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  className="w-full px-3 py-2 font-mono text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
                />
              </label>
            </div>

            <label className="block space-y-1.5">
              <span className="text-xs font-medium text-[#525D56]">
                Cảm nhận độ nét (tuỳ chọn)
              </span>
              <input
                type="text"
                placeholder="Ví dụ: Vai rõ nét hơn, ngủ ngon hơn..."
                value={shoulderNote}
                onChange={(e) => setShoulderNote(e.target.value)}
                className="w-full px-3 py-2 text-sm text-[#171C19] bg-[#F6F7F6] border border-[#D4DBD5] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1E563B]/30 focus:border-[#1E563B]"
              />
            </label>

            {formError && (
              <p className="text-xs text-[#B91C1C]" role="alert">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="w-full py-2 text-sm font-medium text-white bg-[#1E563B] hover:bg-[#17432E] rounded-lg transition-colors cursor-pointer"
            >
              Ghi nhận chỉ số
            </button>
          </form>

          {chartEntries.length >= 2 && (
            <div className="bg-white border border-[#DFE4DF] rounded-xl p-5 space-y-3">
              <div className="flex items-baseline justify-between">
                <p className="text-xs font-medium text-[#525D56]">Xu hướng vòng eo (cm)</p>
                <span className="font-mono text-xs text-[#1E563B] tabular-nums">
                  {chartEntries[chartEntries.length - 1].waistCm} cm
                </span>
              </div>
              <svg
                viewBox="0 0 300 84"
                className="w-full h-20 overflow-visible"
                role="img"
                aria-label="Biểu đồ xu hướng vòng eo theo thời gian"
              >
                <line x1="10" y1="70" x2="290" y2="70" stroke="#DFE4DF" strokeWidth="1" />
                <polyline
                  fill="none"
                  stroke="#1E563B"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={svgPoints}
                />
                {chartEntries.map((m, idx) => {
                  const x = (idx / (chartEntries.length - 1)) * 280 + 10;
                  const y = 70 - ((m.waistCm - minWaist) / span) * 52;
                  return <circle key={m.id} cx={x} cy={y} r="3.5" fill="#1E563B" />;
                })}
              </svg>
            </div>
          )}

          {bodyMetrics.length > 0 && (
            <div className="bg-white border border-[#DFE4DF] rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[#DFE4DF] text-xs text-[#6D7871]">
                    <th className="text-left font-medium px-4 py-2.5">Ngày</th>
                    <th className="text-right font-medium px-3 py-2.5">Cân nặng</th>
                    <th className="text-right font-medium px-3 py-2.5">Vòng eo</th>
                    <th className="w-9 px-2" aria-label="Hành động" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EEF1EE]">
                  {bodyMetrics.map((m) => (
                    <tr key={m.id} className="hover:bg-[#F8FAF8]">
                      <td className="px-4 py-2.5 text-xs text-[#525D56] tabular-nums">
                        {formatShortDateVi(m.dateIso)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs text-[#171C19] tabular-nums">
                        {m.weightKg.toFixed(1)} kg
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-xs text-[#171C19] tabular-nums">
                        {m.waistCm.toFixed(1)} cm
                      </td>
                      <td className="px-2 py-2.5 text-right">
                        <button
                          type="button"
                          aria-label={`Xóa chỉ số ngày ${formatShortDateVi(m.dateIso)}`}
                          onClick={() => onDeleteBodyMetric(m.id)}
                          className="p-1 text-[#6D7871] hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
