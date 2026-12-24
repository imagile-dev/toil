// @vitest-environment jsdom
/** Each Toil project's picture (#697): the pick is one project's, is kept in this browser, holds in every theme, and never changes what the picture says. */
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Dock } from '../src/components/dock.tsx';
import { RideDialog, RidePicker } from '../src/components/ride-picker.tsx';
import { COLOURS, giveLooks, lookOf, PLAIN, RIDES, rideName, setLook, type Ride } from '../src/rides.ts';
import { ThemeProvider } from '../src/theme-context.ts';
import { THEMES, themeNamed } from '../src/themes.ts';

const rideOf = (p: string) => lookOf(p).ride;
const setRide = (p: string, ride: Ride) => setLook(p, { ride });

beforeEach(() => { localStorage.clear(); for (const p of ['a', 'b']) setLook(p, { ride: 'own', paint: undefined, trim: undefined }); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

describe('a project\'s picture', () => {
  it('is picked with one press, for that project alone, and is there on the next visit', async () => {
    render(<RidePicker project="a" />);
    await userEvent.click(screen.getByRole('radio', { name: /^Ship/ }));
    expect(rideOf('a')).toBe('ship');
    expect(rideOf('b')).toBe('own');
    expect(JSON.parse(localStorage.getItem('toil-ui:rides')!)).toMatchObject({ a: { ride: 'ship' } });
  });

  it('offers every ride in every theme with the art, each named in plain words', () => {
    for (const theme of THEMES.filter((t) => t.assets.dockTruck)) {
      const { container, unmount } = render(<ThemeProvider value={theme}><RidePicker project="a" /></ThemeProvider>);
      expect([...container.querySelectorAll('[data-ride][data-picture-option]')].map((e) => e.getAttribute('data-ride')), theme.name).toEqual([...RIDES]);
      expect(new Set(RIDES.map((r) => rideName(r, theme.name))).size).toBe(RIDES.length);
      unmount();
    }
  });

  it('carries the same crates as the theme\'s own would', () => {
    const dock = <Dock of="a" status="behind" points={{ done: 6, total: 10 }} />;
    const { container, rerender } = render(dock);
    const crates = () => container.querySelectorAll('.dock__crate').length;
    const before = crates();
    setRide('a', 'dragon');
    rerender(dock);
    expect(container.querySelector('.dock__truck')?.getAttribute('data-ride')).toBe('dragon');
    expect(crates()).toBe(before);
    expect(container.textContent).toBe('6 of 10 points done');
  });

  it('holds for the page where the browser keeps nothing, and ignores what it cannot read', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full'); });
    setRide('a', 'train');
    expect(rideOf('a')).toBe('train');
    vi.restoreAllMocks();
    localStorage.setItem('toil-ui:rides', '{"b":{"ride":"spaceship"},"constructor":7}');
    expect(rideOf('b')).toBe('own');
    expect(rideOf('constructor')).toBe('own');
  });

  it('takes a colour for each part, on whatever carries it, and gives the theme\'s own back', async () => {
    render(<RidePicker project="a" />);
    await userEvent.click(within(screen.getByRole('radiogroup', { name: 'Main colour' })).getByRole('radio', { name: 'Red' }));
    await userEvent.click(within(screen.getByRole('radiogroup', { name: 'Second colour' })).getByRole('radio', { name: 'Teal' }));
    await userEvent.click(screen.getByRole('radio', { name: /^Dragon/ }));
    expect(lookOf('a')).toEqual({ ride: 'dragon', paint: 'red', trim: 'teal' });
    expect(document.querySelectorAll('[data-picture-option] .dock__paint[data-part="paint"][data-colour="red"]')).toHaveLength(RIDES.length);
    await userEvent.click(within(screen.getByRole('radiogroup', { name: 'Main colour' })).getByRole('radio', { name: "Theme's own" }));
    expect(lookOf('a')).toEqual({ ride: 'dragon', trim: 'teal' });
  });

  it('drops a colour it does not know and keeps the rest', () => {
    localStorage.setItem('toil-ui:rides', JSON.stringify({ b: { ride: 'ship', paint: 'beige', trim: 'toString' } }));
    expect(lookOf('b')).toEqual({ ride: 'ship' });
    expect(Object.values(COLOURS).every((c) => /^#[0-9a-f]{6}$/.test(c))).toBe(true);
  });

  it('puts what a person picked before what the sample came with', () => {
    giveLooks({ c: { ride: 'train', paint: 'red' } });
    expect(lookOf('c')).toEqual({ ride: 'train', paint: 'red' });
    setLook('c', { paint: undefined });
    expect(lookOf('c')).toEqual({ ride: 'train' });
    giveLooks({});
    expect(lookOf('d')).toBe(PLAIN);
  });

  it('is changed in a dialog that closes on Done', async () => {
    const onClose = vi.fn();
    render(<ThemeProvider value={themeNamed('crate')!}><RideDialog project="a" onClose={onClose} /></ThemeProvider>);
    await userEvent.click(within(screen.getByRole('dialog', { name: 'Picture for a' })).getByRole('button', { name: 'Done' }));
    expect(onClose).toHaveBeenCalled();
  });
});
