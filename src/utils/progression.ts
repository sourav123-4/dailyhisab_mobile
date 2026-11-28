import type { Equipment, WorkoutSet } from '../types/fitness';

/** The rep range of a plan target such as "3 × 8–12" or "4 × 20–30 slow". Timed targets ("30–60 s") have none. */
export function parseRepRange(prescription?: string): [number, number] | null {
  if (!prescription || /\d\s*(s|sec|min)\b/i.test(prescription)) return null;
  const m = prescription.match(/×\s*(\d+)(?:\s*[–-]\s*(\d+))?/);
  if (!m) return null;
  const lo = Number(m[1]);
  const hi = m[2] ? Number(m[2]) : lo;
  return lo > 0 && hi >= lo ? [lo, hi] : null;
}

export type ProgressionTarget = {
  weightKg: number;
  reps: number;
  /** One short line for the workout screen, e.g. "Last 3 × 22 at 2.5 kg → try 23 reps". */
  message: string;
};

const fmtKg = (kg: number) => (Number.isInteger(kg) ? String(kg) : kg.toFixed(1).replace(/\.0$/, ''));

/** The next heavier weight: the next dumbbell the person owns, else a standard 2.5 kg step. */
function heavierWeight(kg: number, equipment: Equipment | undefined, ownedKg: number[]): number | null {
  if (equipment === 'bodyweight' || kg <= 0) return null;
  if (equipment === 'dumbbell' || equipment === 'kettlebell') {
    if (ownedKg.length) {
      const next = [...ownedKg].sort((a, b) => a - b).find(w => w > kg);
      return next ?? null;
    }
  }
  return Math.round((kg + 2.5) * 10) / 10;
}

/**
 * Double progression from the last session of an exercise: add a rep each time until every set
 * reaches the top of the range, then move up a weight and start again at the bottom. With no
 * heavier weight available (bodyweight moves, or the heaviest dumbbell owned), reps keep going up.
 */
export function suggestNext(opts: {
  lastSets: Pick<WorkoutSet, 'weightKg' | 'reps' | 'isCompleted' | 'isWarmup'>[];
  prescription?: string;
  defaultReps?: number;
  equipment?: Equipment;
  ownedKg?: number[];
}): ProgressionTarget | null {
  const working = opts.lastSets.filter(s => s.isCompleted && !s.isWarmup && s.reps > 0);
  if (!working.length) return null;
  const weightKg = Math.max(...working.map(s => s.weightKg || 0));
  const atWeight = working.filter(s => (s.weightKg || 0) === weightKg);
  const minReps = Math.min(...atWeight.map(s => s.reps));
  const range = parseRepRange(opts.prescription) ?? (opts.defaultReps ? [opts.defaultReps, opts.defaultReps + 4] as [number, number] : null);
  const loadText = weightKg > 0 ? ` at ${fmtKg(weightKg)} kg` : '';
  const last = `Last ${atWeight.length} × ${minReps}${loadText}`;

  if (range && minReps >= range[1]) {
    const heavier = heavierWeight(weightKg, opts.equipment, opts.ownedKg || []);
    if (heavier !== null) {
      return { weightKg: heavier, reps: range[0], message: `${last}: top of the range. Go up to ${fmtKg(heavier)} kg × ${range[0]}` };
    }
    return { weightKg, reps: minReps + 1, message: `${last} → try ${minReps + 1} reps (or slow the reps down)` };
  }
  if (range && minReps < range[0]) {
    return { weightKg, reps: range[0], message: `${last} → aim for ${range[0]} on every set before adding more` };
  }
  const reps = range ? Math.min(range[1], minReps + 1) : minReps + 1;
  return { weightKg, reps, message: `${last} → try ${reps} reps today` };
}
