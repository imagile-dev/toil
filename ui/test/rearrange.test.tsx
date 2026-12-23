// @vitest-environment jsdom
/** What a change looks like (#697): what stays slides, what is new fades up, what left fades out, and none of it when motion is not welcome. */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetMotionChoice, setMotionChoice, useNews, usePressedTab } from '../src/motion.ts';
import { Rearrange } from '../src/rearrange.tsx';

interface Moved {
  what: string;
  frames: Keyframe[];
}
let moved: Moved[] = [];
let finish: Array<() => void> = [];

beforeEach(() => {
  moved = [];
  finish = [];
  window.matchMedia = ((query: string) => ({ matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined })) as unknown as typeof window.matchMedia;
  HTMLElement.prototype.animate = function (this: HTMLElement, frames: Keyframe[]) {
    moved.push({ what: this.textContent ?? '', frames });
    return { cancel: () => undefined, finished: new Promise<void>((ok) => finish.push(ok)) } as unknown as Animation;
  } as unknown as typeof HTMLElement.prototype.animate;
  // jsdom lays nothing out: each row is 40px tall, one under another.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    const n = this.parentElement ? [...this.parentElement.children].filter((x) => x.tagName === 'LI').indexOf(this) : 0;
    return new DOMRect(0, Math.max(0, n) * 40, 200, 40);
  });
});
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
  resetMotionChoice();
  delete (HTMLElement.prototype as { animate?: unknown }).animate;
});

function List({ of }: { of: string[] }) {
  const list = useRef<HTMLUListElement>(null);
  return (
    <ul ref={list}>
      <Rearrange on={of.join()} within={list} items=":scope > li" />
      {of.map((x) => (
        <li key={x} id={x}>
          {x}
        </li>
      ))}
    </ul>
  );
}
const of = (what: string) => moved.filter((m) => m.what === what);

describe('a list that changes', () => {
  it('slides what stays from where it was, and leaves alone what did not move', () => {
    const { rerender } = render(<List of={['a', 'b', 'c']} />);
    expect(moved).toEqual([]);
    rerender(<List of={['a', 'c']} />);
    expect(of('a')).toEqual([]);
    expect(of('c')[0]!.frames[0]).toMatchObject({ transform: 'translate(0px, 40px)' });
  });
  it('fades what left where it stood, unheard and out of reach, and then it is gone', async () => {
    const { rerender, container } = render(<List of={['a', 'b']} />);
    rerender(<List of={['a']} />);
    const ghost = container.querySelector<HTMLElement>('[data-leaving-behind]')!;
    expect(ghost.textContent).toBe('b');
    expect(ghost.getAttribute('aria-hidden')).toBe('true');
    expect(ghost.id).toBe('');
    expect(screen.queryAllByRole('listitem').map((x) => x.textContent)).toEqual(['a']);
    await act(async () => finish.forEach((f) => f()));
    expect(container.querySelector('[data-leaving-behind]')).toBeNull();
  });
  it('fades up what is new', () => {
    const { rerender } = render(<List of={['a']} />);
    rerender(<List of={['a', 'b']} />);
    expect(of('b')[0]!.frames[0]).toMatchObject({ opacity: 0 });
  });
  it('simply changes when motion is not welcome', () => {
    setMotionChoice('reduced');
    const { rerender, container } = render(<List of={['a', 'b', 'c']} />);
    rerender(<List of={['c', 'd']} />);
    expect(moved).toEqual([]);
    expect(container.querySelector('[data-leaving-behind]')).toBeNull();
  });
});

describe('news in an old place', () => {
  function Step({ state }: { state: string }) {
    const el = useRef<HTMLSpanElement>(null);
    useNews(el, state);
    return <span ref={el}>{state}</span>;
  }
  it('is shown when it changes, never as the page opens', () => {
    const { rerender } = render(<Step state="Needs you" />);
    expect(moved).toEqual([]);
    rerender(<Step state="Done" />);
    expect(of('Done')).toHaveLength(1);
    rerender(<Step state="Done" />);
    expect(moved).toHaveLength(1);
  });
});

describe('a tab', () => {
  function Tabs({ at }: { at: string }) {
    const [chosen, press] = usePressedTab(at, at);
    return ['one', 'two'].map((t) => (
      <a key={t} href={`#${t}`} aria-current={chosen === t ? 'page' : undefined} {...press(t)}>
        {t}
      </a>
    ));
  }
  const current = () => screen.getAllByRole('link').find((a) => a.getAttribute('aria-current'))!.textContent;
  // jsdom has no PointerEvent, so what kind of pointer it was is added by hand.
  const down = (el: HTMLElement, pointerType: string) => fireEvent(el, Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), { pointerType }));
  it('is chosen as the mouse goes down on it, and not when the press is dragged away', () => {
    render(<Tabs at="one" />);
    const two = screen.getByText('two');
    down(two, 'mouse');
    expect(current()).toBe('two');
    fireEvent.pointerOut(two);
    fireEvent.pointerLeave(two);
    expect(current()).toBe('one');
  });
  it('stays chosen once pressed, wherever the pointer goes while its page is drawn', () => {
    render(<Tabs at="one" />);
    const two = screen.getByText('two');
    down(two, 'mouse');
    fireEvent.click(two);
    fireEvent.pointerOut(two);
    expect(current()).toBe('two');
  });
  it('waits for the finger to lift, which may only be scrolling', () => {
    render(<Tabs at="one" />);
    down(screen.getByText('two'), 'touch');
    expect(current()).toBe('one');
  });
});
