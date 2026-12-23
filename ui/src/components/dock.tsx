/**
 * The loading dock beside the Summary's headline (#697): a truck holding as many crates out of ten as the sprint has points
 * done, and someone from the crew whose mood is the headline's own status. It says nothing the words don't: the figure is
 * under it in words, and a sprint nobody has read draws no truck, because an empty one would claim nothing is done
 * (principle 12). Only a theme with the art has it. The truck is loaded in the order the paperwork was not.
 */
import { useEffect, useState, type CSSProperties } from 'react';
import { assetUrl } from '../moments/assets.ts';
import { useTheme } from '../theme-context.ts';
import './dock.css';

export type DockStatus = 'on-track' | 'at-risk' | 'behind' | 'none';
const CREW: Record<DockStatus, string> = { 'on-track': 'crewWave', 'at-risk': 'crewList', behind: 'crewWorry', none: 'crewList' };

/** Crates out of ten: never a full truck with points left, never an empty one with points done. */
export function cratesFor(done: number, total: number): number {
  if (total <= 0 || done <= 0) return 0;
  if (done >= total) return 10;
  return Math.min(9, Math.max(1, Math.round((done / total) * 10)));
}

/** Where the picture's crate `i` of a row starts and ends across it, as a share of its width (scripts/art/kit.py, LOAD; render.py, DOCK). */
const EDGE = (i: number) => (-1.05 + i * .68 - .34 + .35 + 2.85) / 5.7;

/** How full each Toil project's truck was when it was last seen loaded, so only crates that are new are seen going on. */
const loaded = new Map<string, number>();
/** Longer than the last of ten crates takes to land (dock.css). */
const LOADED_MS = 1800;

export function Dock({ of, status, points }: { /** The Toil project it is for. */ of: string; status: DockStatus; points: { done: number | null; total: number | null } | null }) {
  const theme = useTheme();
  const n = points && points.total !== null && points.done !== null ? cratesFor(points.done, points.total) : 0;
  const was = loaded.get(of);
  const [from, setFrom] = useState<number | null>(was === undefined ? 0 : was < n ? was : null);
  useEffect(() => {
    const before = loaded.get(of);
    if (before !== undefined && n > before) setFrom(before);
    loaded.set(of, n);
    const done = setTimeout(() => setFrom(null), LOADED_MS);
    return () => clearTimeout(done);
  }, [of, n]);
  const truck = assetUrl(theme, 'dockTruck');
  const rows = [assetUrl(theme, 'dockRow1'), assetUrl(theme, 'dockRow2')];
  const read = points && points.total !== null && points.done !== null && points.total > 0 ? { done: points.done, total: points.total } : null;
  const crew = assetUrl(theme, read && read.done >= read.total ? 'crewHappy' : CREW[status]);
  if (!truck || !crew) return null;
  return (
    <figure className="dock" data-dock={status} data-crates={read ? n : undefined} data-arrives={from === 0 || undefined}>
      <div className="dock__scene" aria-hidden="true">
        {read && (
          <div className="dock__truck">
            <img src={truck} alt="" width={480} height={240} />
            {Array.from({ length: n }, (_, i) => (
              <span
                key={i}
                className="dock__crate"
                data-loads={(from !== null && i >= from) || undefined}
                style={{ backgroundImage: `url("${rows[i < 5 ? 0 : 1] ?? ''}")`, clipPath: `inset(-20% ${(1 - EDGE((i % 5) + 1)) * 100}% 0 ${EDGE(i % 5) * 100}%)`, '--nth': i - (from ?? 0) } as CSSProperties}
              />
            ))}
          </div>
        )}
        <img className="dock__crew" src={crew} alt="" width={150} height={160} />
      </div>
      {read && (
        <figcaption className="dock__words">
          <strong>{read.done}</strong> of {read.total} points done
        </figcaption>
      )}
    </figure>
  );
}
