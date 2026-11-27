import React from 'react';
import { Calendar, RotateCcw } from 'lucide-react';
import { DateFilterState, UnitFilter } from '../types';
import { getMonthEndISO, getMonthStartISO, getTodayISO, MONTH_NAMES_ID } from '../utils/formatters';

interface FilterBarProps {
  filter: DateFilterState;
  onChange: (next: DateFilterState) => void;
  showUnitFilter?: boolean;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filter,
  onChange,
  showUnitFilter = true,
}) => {
  const today = getTodayISO();
  const currentYear = Number(today.slice(0, 4));
  const selectedYear = Number(filter.startDate.slice(0, 4)) || currentYear;
  const selectedMonth = Number(filter.startDate.slice(5, 7)) - 1;

  const handleMonthYearChange = (year: number, monthIdx: number) => {
    const start = `${year}-${String(monthIdx + 1).padStart(2, '0')}-01`;
    const end = getMonthEndISO(year, monthIdx);
    onChange({ ...filter, startDate: start, endDate: end });
  };

  const handleToday = () => {
    onChange({ ...filter, startDate: today, endDate: today });
  };

  const handleThisMonth = () => {
    onChange({
      ...filter,
      startDate: getMonthStartISO(today),
      endDate: getMonthEndISO(Number(today.slice(0, 4)), Number(today.slice(5, 7)) - 1),
    });
  };

  const units: UnitFilter[] = ['Semua', 'Pemancingan', 'Kantin'];
  const years = [currentYear - 1, currentYear, currentYear + 1];

  return (
    <div className="bg-white border border-teal-200/70 rounded-xl p-4 flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Tanggal Mulai
          </label>
          <div className="relative">
            <input
              type="date"
              value={filter.startDate}
              onChange={(e) => onChange({ ...filter, startDate: e.target.value })}
              className="px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Tanggal Akhir
          </label>
          <input
            type="date"
            value={filter.endDate}
            onChange={(e) => onChange({ ...filter, endDate: e.target.value })}
            className="px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">
            Pilih Bulan & Tahun
          </label>
          <div className="flex items-center gap-2">
            <select
              value={selectedMonth}
              onChange={(e) => handleMonthYearChange(selectedYear, Number(e.target.value))}
              className="px-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {MONTH_NAMES_ID.map((m, idx) => (
                <option key={m} value={idx}>
                  {m}
                </option>
              ))}
            </select>
            <select
              value={selectedYear}
              onChange={(e) => handleMonthYearChange(Number(e.target.value), selectedMonth)}
              className="px-3 py-2 text-sm font-mono bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToday}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200/80 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            Hari Ini
          </button>
          <button
            type="button"
            onClick={handleThisMonth}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Bulan Ini
          </button>
        </div>
      </div>

      {showUnitFilter && (
        <div>
          <span className="block text-xs font-medium text-slate-600 mb-1">
            Filter Unit Usaha
          </span>
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            {units.map((u) => {
              const active = filter.unitFilter === u;
              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => onChange({ ...filter, unitFilter: u })}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {u}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
