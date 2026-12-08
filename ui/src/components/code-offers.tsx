/**
 * Clone from a remote (#692): for each repository of the Toil project that has
 * no clone on this computer but an https remote in a Toil project of your own,
 * one quiet line with the exact URL and a Clone button. Only the press clones,
 * with your own git and its sign-in, into Toil UI's data folder; then the page
 * reads the code again. A remote of someone else's Toil project is never
 * offered (the server says why in its notes). Nothing shows when there's
 * nothing to clone. The photocopier asks before it copies, and shows you the
 * original first.
 */

import { useState } from 'react';
import { Button } from 'react-aria-components';
import { useClassify } from '../classify-state.tsx';
import { useData } from '../data.ts';

export function CodeOffers() {
  const { toilProject, classification } = useData();
  const { api } = useClassify();
  const offers = (classification?.view?.code?.repos ?? []).filter((r) => r.offer !== null);
  const [busy, setBusy] = useState<string | null>(null);
  const [said, setSaid] = useState<{ repo: string; ok: boolean; text: string } | null>(null);
  if (offers.length === 0 && !said) return null;
  const clone = async (repo: string, url: string) => {
    if (!api?.cloneRepo) return;
    setBusy(repo);
    setSaid(null);
    try {
      await api.cloneRepo(toilProject.name, repo, url);
      setSaid({ repo, ok: true, text: `Cloned ${repo}. Its code is read from now on.` });
      await classification?.reload();
    } catch (e) {
      setSaid({ repo, ok: false, text: e instanceof Error ? e.message : String(e) });
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="code-offers" data-code-offers="">
      {offers.map((r) => (
        <p key={r.repo} className="note">
          {r.repo} has no clone on this computer, so its code isn't read yet. Toil UI can copy it from {r.offer} with your own git's sign-in.{' '}
          <Button className="btn btn--small" onPress={() => void clone(r.repo, r.offer!)} isDisabled={busy !== null || !api?.cloneRepo} data-clone={r.repo}>
            {busy === r.repo ? 'Cloning…' : `Clone ${r.repo}`}
          </Button>
        </p>
      ))}
      {said && (
        <p className={said.ok ? 'note' : 'failure'} role={said.ok ? 'status' : 'alert'}>
          {said.text}
        </p>
      )}
    </div>
  );
}
