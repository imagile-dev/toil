/**
 * An empty panel that acts (#417, principle 11): one short line, then the
 * action that fills it, with any explanation in an (i) beside the action.
 * Every view draws its empty panels through `Empty`, never the theme's
 * `EmptyState` slot directly, and `action` is required, so an empty panel
 * can't ship with nothing to press; test/empty-states.test.tsx holds every
 * view to that. The theme's slot still draws it, with the theme's art.
 * `NotReadYet` and `Failed` are the other two states between a screen and its
 * data (#697): what nobody has read, which is unknown and never drawn as empty
 * (principle 12), and what went wrong, said plainly and whole, with what to do.
 * An empty in-tray, with a form attached for filling it.
 */

import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import { useSkins } from '../skins.tsx';
import { useTheme } from '../theme-context.ts';
import { assetUrl } from '../moments/assets.ts';
import type { HelpTopicId } from '../help.ts';
import { Help } from './help.tsx';
import { toilProjectEditHref } from '../format.ts';
import { EditIcon } from './icons.tsx';
import './empty.css';

export function Empty({ message, action, help }: { message: string; action: ReactNode; help?: HelpTopicId }) {
  const { EmptyState } = useSkins();
  return (
    <EmptyState message={message}>
      <p className="empty-action" data-empty-action="">
        {action}
        {help && <Help topic={help} />}
      </p>
    </EmptyState>
  );
}

/** Nothing has been read yet, with the theme's scene and the way to read it. `message` starts "Not read yet", so it is never taken for an empty list. */
export function NotReadYet({ message, sync, children }: { message: string; sync?: (() => void) | undefined; /** What to press where the page can't sync. */ children?: ReactNode }) {
  const { EmptyState } = useSkins();
  return (
    <div data-not-read="">
      <EmptyState message={message}>
        {(sync || children) && (
          <p className="empty-action" data-empty-action="">
            {sync ? (
              <Button className="btn btn--accent" onPress={sync} data-sync-now="">
                Sync now
              </Button>
            ) : (
              children
            )}
          </p>
        )}
      </EmptyState>
    </div>
  );
}

/**
 * What went wrong: the message in full, what to do about it, and the button that does it. The theme's worried face is
 * decoration beside the words, which stay the same in every theme.
 */
export function Failed({ message, fix, retry, children }: { message: ReactNode; fix?: ReactNode; /** Reads it again. */ retry?: (() => void) | undefined; children?: ReactNode }) {
  const face = assetUrl(useTheme(), 'crewWorry');
  return (
    <div className="state-failed" role="alert" data-failed="">
      {face && <img src={face} alt="" width={60} height={64} decoding="async" />}
      <div className="state-failed__words">
        <p className="failure">{message}</p>
        {fix && <p>{fix}</p>}
        {(retry || children) && (
          <p className="empty-action">
            {retry && (
              <Button className="btn" onPress={retry} data-try-again="">
                Try again
              </Button>
            )}
            {children}
          </p>
        )}
      </div>
    </div>
  );
}

/** An action that goes somewhere: Toil project setup at a section, a tab, a settings page. `edit` draws the pencil before it. */
export function EmptyLink({ href, children, edit = false }: { href: string; children: ReactNode; edit?: boolean }) {
  return (
    <a className="btn btn--small empty-action__link" href={href}>
      {edit && (
        <EditIcon size={14} className="empty-action__pencil" />
      )}
      {children}
    </a>
  );
}

/** An action that does something here: Sync now, Clear the filters, Analyze now. */
export function EmptyButton({ onPress, children, disabled = false }: { onPress: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <Button className="btn btn--small" onPress={onPress} isDisabled={disabled}>
      {children}
    </Button>
  );
}

/**
 * For a panel only points fill (#652): the stories may have points the toil
 * project doesn't name the field for, so the way in is naming it. Finding the
 * field reads Jira only, so another tracker goes to the field names themselves.
 */
export function PointsAction({ toilProject, jira }: { toilProject: string; jira: boolean }) {
  return (
    <EmptyLink edit href={toilProjectEditHref(toilProject, jira ? 'find-fields' : 'fields')}>
      Name the points field
    </EmptyLink>
  );
}

/**
 * Sync now where the page can sync (the local app), else the link given: for a
 * panel a newer read of the tracker would fill, in the preview too.
 */
export function SyncOr({ sync, children }: { sync: (() => void) | undefined; children: ReactNode }) {
  return sync ? <EmptyButton onPress={sync}>Sync now</EmptyButton> : <>{children}</>;
}

/**
 * For a panel only the tracker can fill (a sprint, links between items): Sync
 * now, to read what changed there, else the pencil to the toil project's sources.
 */
export function TrackerAction({ toilProject, sync }: { toilProject: string; sync: (() => void) | undefined }) {
  return (
    <SyncOr sync={sync}>
      <EmptyLink edit href={toilProjectEditHref(toilProject, 'sources')}>
        Check the Toil project's sources
      </EmptyLink>
    </SyncOr>
  );
}
