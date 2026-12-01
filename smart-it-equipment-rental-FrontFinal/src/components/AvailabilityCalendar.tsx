// src/components/AvailabilityCalendar.tsx

import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Wifi, WifiOff } from 'lucide-react';

import {
  format, addMonths, subMonths,
  startOfMonth, endOfMonth, eachDayOfInterval,
  isPast, isToday, getDay
} from 'date-fns';

import { fr } from 'date-fns/locale';

interface Props {
  calendarMap: Record<string, 'FREE' | 'BUSY'>;
  wsConnected: boolean;

  onMonthChange: (start: string, end: string) => void;
  // Conservées pour ne pas casser les imports existants, mais ignorées
  onRangeSelect?: (start: string, end: string) => void;
  readOnly?: boolean;
}

export function AvailabilityCalendar({ calendarMap, wsConnected, onMonthChange }: Props) {
  const [currentMonth, setCurrentMonth] = useState(new Date());

  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth),
  });

  // Offset pour aligner le 1er jour sur Lundi
  const firstDayOfWeek = (getDay(startOfMonth(currentMonth)) + 6) % 7;

  const handlePrevMonth = () => {
    const prev = subMonths(currentMonth, 1);
    setCurrentMonth(prev);
    onMonthChange(
      format(startOfMonth(prev), 'yyyy-MM-dd'),
      format(endOfMonth(prev), 'yyyy-MM-dd')
    );

  };

  const handleNextMonth = () => {
    const next = addMonths(currentMonth, 1);
    setCurrentMonth(next);

    onMonthChange(
      format(startOfMonth(next), 'yyyy-MM-dd'),
      format(endOfMonth(next), 'yyyy-MM-dd')
    );
  };

  const getDayStyle = (d: Date): string => {
    const iso = format(d, 'yyyy-MM-dd');
    const status = calendarMap[iso] ?? 'FREE';
    const past = isPast(d) && !isToday(d);

    if (status === 'BUSY') {
      return past
        ? 'bg-red-200 text-red-400 opacity-60'
        : 'bg-red-500 text-white';
    }
    return past
      ? 'bg-slate-100 text-slate-300'
      : 'bg-green-100 text-green-800';

  };

  return (
    <div className="bg-white rounded-2xl shadow-xl p-6 border border-slate-100">

      {/* En-tête */}

      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-xl font-bold text-slate-800 capitalize">
            {format(currentMonth, 'MMMM yyyy', { locale: fr })}
          </h3>
          <div className="flex items-center gap-2 mt-1">
            {wsConnected ? (
              <span className="flex items-center gap-1 text-xs text-green-600 font-medium bg-green-50 px-2 py-0.5 rounded-full">

                <Wifi size={12} /> Temps réel

              </span>
            ) : (
              <span className="flex items-center gap-1 text-xs text-orange-600 font-medium bg-orange-50 px-2 py-0.5 rounded-full">
                <WifiOff size={12} /> Mode déconnecté
              </span>
            )}
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={handlePrevMonth} className="p-2 hover:bg-slate-50 rounded-xl transition-colors border border-slate-200">
            <ChevronLeft size={20} className="text-slate-600" />
          </button>
          <button onClick={handleNextMonth} className="p-2 hover:bg-slate-50 rounded-xl transition-colors border border-slate-200">
            <ChevronRight size={20} className="text-slate-600" />
          </button>
        </div>
      </div>


      {/* Jours de semaine */}
      <div className="grid grid-cols-7 gap-1 mb-2">
        {['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'].map(d => (
          <div key={d} className="text-center text-xs font-bold text-slate-400 py-2 uppercase tracking-wider">{d}</div>
        ))}
      </div>


      {/* Grille */}
      <div className="grid grid-cols-7 gap-2">
        {/* Cases vides pour aligner le 1er jour */}
        {Array.from({ length: firstDayOfWeek }).map((_, i) => <div key={`e-${i}`} />)}

        {days.map((d, i) => (
          <div
            key={i}
            className={`
              aspect-square flex items-center justify-center rounded-xl
              text-sm font-semibold select-none
>>>>>>> GestiondequipemntFRONT
              ${getDayStyle(d)}
            `}
          >
            {format(d, 'd')}
          </div>
        ))}
      </div>


      {/* Légende */}
      <div className="mt-8 flex gap-6 justify-center border-t border-slate-50 pt-6">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-green-100 rounded-md border border-green-200" />
          <span className="text-sm text-slate-600">Libre</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-red-500 rounded-md shadow-sm" />
          <span className="text-sm text-slate-600">Réservé</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-slate-100 rounded-md border border-slate-200" />
          <span className="text-sm text-slate-600">Passé</span>

        </div>
      </div>
    </div>
  );

}

