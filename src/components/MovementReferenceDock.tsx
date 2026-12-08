import React from 'react';
import { type CameraPerspective } from '../game/arenaScene';
import { type MovementStateId } from '../game/combatEngine';
import {
  getReferenceMoveSpec,
  getReferenceMovesForCategory,
  REFERENCE_CATEGORIES,
  type ReferenceCategoryId,
  type ReferenceMoveId,
} from '../game/movementReference';

interface MovementReferenceDockProps {
  activeMoveId: ReferenceMoveId;
  activeCategoryId: ReferenceCategoryId;
  autoCycle: boolean;
  perspective: CameraPerspective;
  liveMovementState: MovementStateId;
  onSelectCategory: (category: ReferenceCategoryId) => void;
  onSelectMove: (moveId: ReferenceMoveId) => void;
  onToggleAutoCycle: () => void;
  onTogglePerspective: () => void;
}

export const MovementReferenceDock: React.FC<MovementReferenceDockProps> = ({
  activeMoveId,
  activeCategoryId,
  autoCycle,
  perspective,
  liveMovementState,
  onSelectCategory,
  onSelectMove,
  onToggleAutoCycle,
  onTogglePerspective,
}) => {
  const activeMove = getReferenceMoveSpec(activeMoveId);
  const categoryMoves = getReferenceMovesForCategory(activeCategoryId);

  return (
    <section
      data-testid="movement-reference-dock"
      aria-label="Referensi gerakan pertarungan pedang"
      className="pointer-events-auto mx-auto w-full max-w-[780px] rounded-lg border border-cyan-500/45 bg-[#0a101f]/95 px-2.5 py-2 text-slate-100"
    >
      {/* Category tabs + live state badge + quick view/cycle toggles */}
      <div className="flex flex-wrap items-center justify-between gap-1.5">
        <div
          className="flex flex-wrap items-center gap-1"
          role="tablist"
          aria-label="Kategori gerakan"
        >
          {REFERENCE_CATEGORIES.map((cat) => {
            const active = cat.id === activeCategoryId;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                tabIndex={-1}
                aria-selected={active}
                data-ref-category={cat.id}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectCategory(cat.id);
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-display font-bold tracking-wide border transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-500 border-cyan-300 text-slate-950'
                    : 'bg-[#060a14] border-slate-700/90 text-slate-300 hover:border-cyan-400/70 hover:text-cyan-100'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span
            data-testid="ref-live-state"
            title={`Target state: ${activeMove.expectedState}`}
            className="px-1.5 py-0.5 rounded bg-[#060a14] border border-emerald-500/45 text-[10px] font-mono-num font-bold text-emerald-300"
          >
            {liveMovementState}
          </span>
          <button
            type="button"
            tabIndex={-1}
            data-testid="ref-autocycle-btn"
            aria-pressed={autoCycle}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleAutoCycle();
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-mono-num font-bold border transition-colors cursor-pointer ${
              autoCycle
                ? 'bg-amber-500 border-amber-300 text-stone-950'
                : 'bg-[#060a14] border-slate-700 text-amber-200/90 hover:border-amber-400'
            }`}
          >
            {autoCycle ? 'Auto: ON' : 'Auto: OFF'}
          </button>
          <button
            type="button"
            tabIndex={-1}
            data-testid="ref-perspective-btn"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePerspective();
            }}
            className={`px-2 py-0.5 rounded text-[10px] font-mono-num font-bold border transition-colors cursor-pointer ${
              perspective === 'fpp'
                ? 'bg-cyan-500/20 border-cyan-400/80 text-cyan-200'
                : 'bg-[#1f140b] border-amber-500/70 text-amber-200'
            }`}
          >
            {perspective === 'fpp' ? 'FPP' : '3PP'} [V]
          </button>
        </div>
      </div>

      {/* Distinct move selectors within current category */}
      <div
        className="mt-1.5 flex flex-wrap items-center gap-1"
        role="group"
        aria-label="Pilih gerakan"
      >
        {categoryMoves.map((move) => {
          const active = move.id === activeMoveId;
          return (
            <button
              key={move.id}
              type="button"
              tabIndex={-1}
              data-ref-move={move.id}
              aria-pressed={active}
              onClick={(e) => {
                e.currentTarget.blur();
                onSelectMove(move.id);
              }}
              className={`px-2 py-0.5 rounded text-[10px] font-mono-num font-semibold border transition-colors cursor-pointer ${
                active
                  ? 'bg-amber-400 border-amber-200 text-stone-950 font-bold'
                  : 'bg-[#060a14] border-slate-700/80 text-slate-300 hover:border-amber-400/70 hover:text-amber-100'
              }`}
            >
              {move.shortLabel}
            </button>
          );
        })}
      </div>

      {/* Single-line biomechanical cue */}
      <div
        data-testid="ref-move-cue"
        className="mt-1 flex items-center justify-between gap-2 text-[10px] text-amber-100/90"
      >
        <span className="truncate">
          <strong className="text-cyan-300 font-semibold">{activeMove.label}:</strong>{' '}
          {activeMove.cue}
        </span>
        <span className="hidden md:inline shrink-0 font-mono-num text-[9px] text-slate-400">
          Z/X Step · G Elak · T Tusuk
        </span>
      </div>
    </section>
  );
};
