// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { InstallDialog } from '../src/agent-install.tsx';
import { RemountHoldContext, remountGate } from '../src/remount-hold.ts';
import type { AdapterStatus } from '../src/server-client.ts';

/**
 * A finished sync remounts the App, and the Install dialog lived inside it: in the 9 Dec walkthrough the dialog
 * closed under the person when the background sync finished, npm's outcome unread. An open dialog now holds that
 * remount until it closes.
 */

afterEach(cleanup);

const claude = { name: 'claude', label: 'Claude', package: '@x/claude', installed: false, cli: { path: null, problem: null, fix: null }, endpoints: [], version: null, tested: '1', model: null, notes: [], install: { adapter: 'claude', kind: 'local', folder: '/tmp/x', command: 'npm install @x/claude@1', argv: ['node'], problem: null, fix: null } } as unknown as AdapterStatus;

describe('remountGate', () => {
  it('remounts at once when nothing holds it', () => {
    const remount = vi.fn();
    remountGate(remount).request();
    expect(remount).toHaveBeenCalledTimes(1);
  });

  it('waits for the last hold, then remounts once however many asked', () => {
    const remount = vi.fn();
    const gate = remountGate(remount);
    const a = gate.hold();
    const b = gate.hold();
    gate.request();
    gate.request();
    a();
    a();
    expect(remount).not.toHaveBeenCalled();
    b();
    expect(remount).toHaveBeenCalledTimes(1);
    gate.hold()();
    expect(remount).toHaveBeenCalledTimes(1);
  });
});

describe('the Install dialog', () => {
  it("holds the App's remount while it is open, and lets it run once it closes", () => {
    const remount = vi.fn();
    const gate = remountGate(remount);
    const view = render(
      <RemountHoldContext.Provider value={gate.hold}>
        <InstallDialog adapter={claude} plan={claude.install} client={null} onClose={() => undefined} onInstalled={() => undefined} />
      </RemountHoldContext.Provider>,
    );
    expect(screen.getByRole('dialog', { name: 'Install Claude' })).toBeTruthy();
    gate.request(); // the background sync finishes
    expect(remount).not.toHaveBeenCalled();
    view.unmount();
    expect(remount).toHaveBeenCalledTimes(1);
  });
});
