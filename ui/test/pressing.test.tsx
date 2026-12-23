// @vitest-environment jsdom
/** What a press must not do (src/pressing.ts, #697): answer twice, or leave the keyboard on nothing. Filed in duplicate, answered once. */
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { isSecondPress, useKeptFocus } from '../src/pressing.ts';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('a double press', () => {
  const target = document.createElement('button');
  const press = (at: number, x = 10, pointerType = 'mouse') => {
    vi.spyOn(performance, 'now').mockReturnValue(at);
    return isSecondPress({ pointerType, target, x, y: 10 });
  };

  it('is one answer, however slow its second half, and a press after it or somewhere else is another', () => {
    expect(press(10_000)).toBe(false);
    expect(press(10_350, 12)).toBe(true);
    // The first is what counts, so pressing on steadily is never locked out.
    expect(press(10_410)).toBe(false);
    expect(press(10_500, 60)).toBe(false);
  });

  it('is a thing of the pointer: keys and a screen reader answer as fast as they like', () => {
    expect(press(20_000, 10, 'keyboard')).toBe(false);
    expect(press(20_010, 10, 'keyboard')).toBe(false);
    expect(press(20_020, 10, 'virtual')).toBe(false);
  });
});

describe('a button that goes with its press', () => {
  const frame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))));
  function Panel() {
    const box = useRef<HTMLElement>(null);
    const title = useRef<HTMLHeadingElement>(null);
    const [sent, setSent] = useState(false);
    useKeptFocus(box, () => title.current);
    return (
      <>
        <button type="button">Elsewhere</button>
        <section ref={box}>
          <h2 ref={title} tabIndex={-1}>
            Panel
          </h2>
          {sent ? <p>Sent</p> : <button type="button" onClick={() => setSent(true)}>Send</button>}
        </section>
      </>
    );
  }

  it('leaves the keyboard at the title of what it was in', async () => {
    const { getByText } = render(<Panel />);
    getByText('Send').focus();
    fireEvent.click(getByText('Send'));
    await frame();
    expect(document.activeElement).toBe(getByText('Panel'));
  });

  it('takes it from nobody who was somewhere else', async () => {
    const { getByText } = render(<Panel />);
    getByText('Elsewhere').focus();
    fireEvent.click(getByText('Send'));
    await frame();
    expect(document.activeElement).toBe(getByText('Elsewhere'));
  });
});
