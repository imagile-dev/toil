/**
 * The filter bar (#567): the period and any dimension filters, as chips, on
 * every chart page. It holds nothing of its own: the filters are the address's
 * query (filters.ts), so Back undoes a chip, a copied link opens the same view,
 * and the Board can read the same keys. Quiet by default (principle 11): with
 * no filter it is one line, a period and "Add filter"; each chip is one filter
 * you can see and remove. Add filter offers the six people reach for first, a
 * field that finds any other by name, and the rest under More, then that
 * filter's values with their counts; one nobody read isn't offered.
 * The meeting where we agreed which filters to offer was itself unfiltered.
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { Button, Dialog, DialogTrigger, Input, Menu, MenuItem, MenuTrigger, Popover, TextField } from 'react-aria-components';
import { addDays } from '../../../src/core/insights/dimensions.ts';
import { useDerived } from '../data.ts';
import { addValue, removeValue, writeFilters, type DimensionFilter, type Filters } from '../filters.ts';
import { useAddress, useWorkInsights } from '../insights-data.ts';
import { FILTER_MENU, labelOfDimension, NOT_SORTED, periodOf, periodWords, type WorkInsights } from '../model/work-insights.ts';
import { ChevronDownIcon, ChevronRightIcon, CloseIcon, ArrowLeftIcon } from './icons.tsx';
import { matches } from '../shortcuts.ts';
import './filter-bar.css';

/** The words a chip says for one filter value: a category by its name, a "none" bucket by its own name. */
function valueLabel(ins: WorkInsights, dimension: string, value: string): string {
  if (dimension === 'category') return ins.definitions[value]?.name ?? (value === 'none' ? NOT_SORTED : value);
  if (value.toLowerCase() === 'none') return 'None';
  return value;
}

const quarterStart = (day: string) => `${day.slice(0, 4)}-${String(Math.floor((Number(day.slice(5, 7)) - 1) / 3) * 3 + 1).padStart(2, '0')}-01`;

/** The period presets, as `from` and `to` days; "this sprint" only where a sprint is running. */
export function presets(today: string, sprint: { start: string | null } | null): Array<{ id: string; label: string; from: string; to: string }> {
  const out = [];
  if (sprint?.start) out.push({ id: 'sprint', label: 'This sprint', from: sprint.start.slice(0, 10), to: today });
  out.push({ id: '30', label: 'Last 30 days', from: addDays(today, -29), to: today });
  out.push({ id: '90', label: 'Last 90 days', from: addDays(today, -89), to: today });
  out.push({ id: 'quarter', label: 'This quarter', from: quarterStart(today), to: today });
  return out;
}

const withoutPeriod = (f: Filters): Filters => ({ where: f.where });

function PeriodChip({ ins, filters, apply }: { ins: WorkInsights; filters: Filters; apply: (f: Filters) => void }) {
  const { health: h } = useDerived();
  const list = presets(ins.today, h?.sprint ?? null);
  const period = periodOf(ins.today, filters.from, filters.to);
  const current = list.find((p) => p.from === period.from && p.to === period.to);
  const words = current ? current.label : periodWords(ins.today, period);
  const text = words.charAt(0).toUpperCase() + words.slice(1);
  return (
    <div className="filter-bar__period">
      <MenuTrigger>
        <Button className="btn btn--sm filter-chip filter-chip--period" aria-label={`Period: ${text}`} data-filter-period="">
          {text} <ChevronDownIcon size={14} />
        </Button>
        <Popover className="popover" placement="bottom start">
          <Menu
            className="menu"
            aria-label="Period"
            onAction={(k) => {
              const p = list.find((x) => x.id === String(k));
              if (p) apply(p.id === '90' ? withoutPeriod(filters) : { ...filters, from: p.from, to: p.to });
            }}
          >
            {list.map((p) => (
              <MenuItem key={p.id} id={p.id} className="menu-item" textValue={p.label}>
                {p.label}
              </MenuItem>
            ))}
          </Menu>
        </Popover>
      </MenuTrigger>
      <CustomRange from={period.from} to={period.to} apply={(from, to) => apply({ ...filters, from, to })} />
    </div>
  );
}

function CustomRange({ from, to, apply }: { from: string; to: string; apply: (from: string, to: string) => void }) {
  const [a, setA] = useState(from);
  const [b, setB] = useState(to);
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(a) && /^\d{4}-\d{2}-\d{2}$/.test(b) && a <= b;
  return (
    <DialogTrigger>
      <Button className="btn btn--sm" data-filter-custom="">
        Pick dates
      </Button>
      <Popover className="popover filter-popover" placement="bottom start">
        <Dialog className="filter-popover__dialog" aria-label="Pick dates">
          {({ close }) => (
            <form
              className="filter-range"
              onSubmit={(e) => {
                e.preventDefault();
                if (ok) {
                  apply(a, b);
                  close();
                }
              }}
            >
              <label>
                From <input type="date" value={a} onChange={(e) => setA(e.target.value)} />
              </label>
              <label>
                To <input type="date" value={b} onChange={(e) => setB(e.target.value)} />
              </label>
              {!ok && <p className="note">The first day has to come before the last.</p>}
              <Button type="submit" className="btn btn--small" isDisabled={!ok}>
                Show these days
              </Button>
            </form>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

/** The value a menu pick is written as: a category by its id, a "none" bucket as `none`, anything else by its name. */
const pickValue = (dimension: string, v: { key: string; label: string }): string => (v.key === '(none)' ? 'none' : dimension === 'category' ? v.key.replace(/^v:/, '') : v.label);

/** The six filters people reach for first, in the order they are offered; every other one is under More. */
const COMMON = ['assignee', 'status', 'type', 'priority', 'sprint', 'label'];
/** A list longer than this gets a field to find in it. */
const LONG = 8;

const holds = (label: string, find: string) => label.toLowerCase().includes(find.trim().toLowerCase());

function FindField({ value, onChange, onEnter, label }: { value: string; onChange: (v: string) => void; onEnter: () => void; label: string }) {
  return (
    // Enter takes the first match, so a filter can be found and picked without leaving the keys. Every other key goes on, or
    // Escape would stop here and the list could not be closed with it.
    <TextField className="filter-find" aria-label={label} value={value} onChange={onChange} onKeyDown={(e) => (matches('filterPick', e) ? onEnter() : e.continuePropagation())} autoFocus>
      <Input placeholder={label} spellCheck={false} autoComplete="off" data-filter-find="" />
    </TextField>
  );
}

/** What to filter by: the common six, a field that finds any by name, and the rest under More. One whose values nobody has read isn't offered, since picking it could only show nothing. */
function Dimensions({ ins, onPick }: { ins: WorkInsights; onPick: (spec: string) => void }) {
  const [find, setFind] = useState('');
  const [more, setMore] = useState(false);
  const offered = useMemo(() => FILTER_MENU.filter((d) => ins.valuesIn(d.spec) !== null), [ins]);
  const common = COMMON.flatMap((spec) => offered.filter((d) => d.spec === spec));
  const rest = offered.filter((d) => !common.includes(d));
  const shown = find.trim() ? offered.filter((d) => holds(d.label, find)) : more ? [...common, ...rest] : common;
  return (
    <>
      <FindField value={find} onChange={setFind} onEnter={() => find.trim() && shown[0] && onPick(shown[0].spec)} label="Find a filter" />
      <ul className="filter-list" aria-label="Filter by">
        {shown.map((d) => (
          <li key={d.spec}>
            <button type="button" className="filter-list__item" onClick={() => onPick(d.spec)} data-filter-dimension={d.spec}>
              <span>{d.label}</span>
              <ChevronRightIcon size={14} className="filter-list__open" />
            </button>
          </li>
        ))}
        {!find.trim() && !more && rest.length > 0 && (
          <li>
            <button type="button" className="filter-list__item filter-list__more" onClick={() => setMore(true)} data-filter-more="">
              <span>More</span>
              <span className="note">{rest.length}</span>
            </button>
          </li>
        )}
      </ul>
      {find.trim() && shown.length === 0 && (
        <p className="note filter-list__none" role="status">
          No filter by that name.
        </p>
      )}
    </>
  );
}

/** One dimension's values with how many items each holds, and the way back to the list of filters. */
function Values({ ins, dim, onBack, onPick }: { ins: WorkInsights; dim: string; onBack: () => void; onPick: (v: { key: string; label: string }) => void }) {
  const [find, setFind] = useState('');
  const values = ins.valuesIn(dim) ?? [];
  const shown = find.trim() ? values.filter((v) => holds(v.label, find)) : values;
  const back = useRef<HTMLButtonElement>(null);
  // The button that was pressed to get here is gone, so focus is put where the way back is.
  useEffect(() => {
    if (values.length <= LONG) back.current?.focus();
  }, []);
  return (
    <>
      <button ref={back} type="button" className="filter-list__back" onClick={onBack} aria-label={`Back to every filter, from ${labelOfDimension(dim)}`}>
        <ArrowLeftIcon size={14} /> {labelOfDimension(dim)}
      </button>
      {values.length > LONG && <FindField value={find} onChange={setFind} onEnter={() => find.trim() && shown[0] && onPick(shown[0])} label={`Find in ${labelOfDimension(dim).toLowerCase()}`} />}
      <ul className="filter-list" aria-label={`${labelOfDimension(dim)} values`}>
        {shown.map((v) => (
          <li key={v.key}>
            <button type="button" className="filter-list__item" data-filter-value={v.label} onClick={() => onPick(v)}>
              <span>{v.label}</span>
              <span className="note">{v.count}</span>
            </button>
          </li>
        ))}
      </ul>
      {shown.length === 0 && (
        <p className="note filter-list__none" role="status">
          {values.length ? 'Nothing by that name.' : 'No item has one.'}
        </p>
      )}
    </>
  );
}

function AddFilter({ ins, filters, apply }: { ins: WorkInsights; filters: Filters; apply: (f: Filters) => void }) {
  const [dim, setDim] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <DialogTrigger
      isOpen={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) setDim(null);
      }}
    >
      <Button className="btn btn--sm" data-filter-add="">
        Add filter
      </Button>
      <Popover className="popover filter-popover" placement="bottom start">
        <Dialog className="filter-popover__dialog" aria-label="Add a filter">
          {!open ? null : dim === null ? (
            <Dimensions ins={ins} onPick={setDim} />
          ) : (
            <Values
              key={dim}
              ins={ins}
              dim={dim}
              onBack={() => setDim(null)}
              onPick={(v) => {
                apply(addValue(filters, dim, pickValue(dim, v)));
                setOpen(false);
              }}
            />
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}

function Chip({ ins, w, value, apply, filters }: { ins: WorkInsights; w: DimensionFilter; value: string; apply: (f: Filters) => void; filters: Filters }) {
  const text = `${labelOfDimension(w.dimension)}: ${valueLabel(ins, w.dimension, value)}`;
  return (
    <span className="filter-chip" data-filter-chip={`${w.dimension}=${value}`}>
      {text}
      <button type="button" className="filter-chip__remove" aria-label={`Remove ${text}`} onClick={() => apply(removeValue(filters, w.dimension, value))}>
        <CloseIcon size={12} />
      </button>
    </span>
  );
}

/** The period and the filters, read from and written to the address. `period={false}` leaves the period out, for a dashboard it means nothing to. */
export function FilterBar({ period = true }: { period?: boolean }) {
  const ins = useWorkInsights();
  const { filters, go } = useAddress();
  const apply = (f: Filters) => go((q) => writeFilters(q, f));
  return (
    <div className="filter-bar" role="group" aria-label="Filters" data-filter-bar="">
      {period && <PeriodChip ins={ins} filters={filters} apply={apply} />}
      {filters.where.flatMap((w) => w.values.map((v) => <Chip key={`${w.dimension}=${v}`} ins={ins} w={w} value={v} apply={apply} filters={filters} />))}
      <AddFilter ins={ins} filters={filters} apply={apply} />
    </div>
  );
}
