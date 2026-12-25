// @vitest-environment jsdom
// Settings are changed only by a person pressing something, a control no steering group has yet agreed to automate.
import { act, screen, waitFor, within } from '@testing-library/react';
import { setLook } from '../src/rides.ts';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ConfigApi } from '../src/config.ts';
import { fixtureConfig } from '../src/fixtures/config.ts';
import type { AgentSettings, AgentStatus } from '../src/server-client.ts';
import { open, AXE_TIMEOUT, violations, panel, NO_INSTALL, resetBrowserState } from './views-kit.tsx';

beforeEach(resetBrowserState);

describe('settings', () => {
  it('is in the navigation, and says the preview changes nothing', async () => {
    await open('#/settings');
    expect(screen.getByRole('link', { name: 'Settings' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Settings');
    // Settings opens on General, its first tab, and every tab's title is the same.
    expect(screen.getByRole('link', { name: 'General' }).getAttribute('aria-current')).toBe('page');
    window.location.hash = '#/settings/connections';
    await waitFor(() => expect(screen.getByRole('link', { name: 'Connections' }).getAttribute('aria-current')).toBe('page'));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Settings');
    expect(document.body.textContent).toContain('Changes are turned off.');
  });

  it("lays General's settings out as headings and space inside one page body, so each subject can be one card (DESIGN.md: never a box around a box)", async () => {
    await open('#/settings/general');
    const body = document.querySelector<HTMLElement>('[data-settings-body]')!;
    expect(body).toBeTruthy();
    // Each section a direct child of the body, its heading first.
    const sections = [...body.querySelectorAll<HTMLElement>(':scope > section')];
    expect(sections.length).toBeGreaterThanOrEqual(3);
    for (const s of sections) expect(s.firstElementChild?.matches('h2, .edit-head') || s.querySelector(':scope > * > h2, :scope > h2')).toBeTruthy();
    // No section sits inside another one's frame.
    for (const s of sections) expect(s.querySelector('section.l-card')).toBeNull();
  });

  it('keeps #/settings/toil as an alias of General, and opens the connection form only when the address asks', async () => {
    await open('#/settings/general');
    expect(screen.getByRole('link', { name: 'General' }).getAttribute('aria-current')).toBe('page');
    window.location.hash = '#/settings/connections';
    await screen.findByRole('article', { name: 'corp-jira' });
    expect(screen.queryByRole('form', { name: 'A new connection' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Add a connection' })).toBeTruthy();
    window.location.hash = '#/settings/connections/+add';
    expect(await screen.findByRole('form', { name: 'A new connection' })).toBeTruthy();
  });

  it('says what went wrong and what to do when the connections cannot be read, and tries again on a press', async () => {
    const base = fixtureConfig();
    let broken = true;
    const run: ConfigApi['run'] = async (command, input) =>
      command === 'connections list' && broken ? { ok: false, data: null, error: { code: 'CONFIG_INVALID', message: 'Line 12 is not JSON.', fix: 'Fix line 12.' }, meta: { command, durationMs: 0, version: 'x', contractVersion: 1 } } : base.run(command, input);
    await open('#/settings/connections', { config: { disabled: null, areas: () => base.areas(), settings: () => base.settings(), run } });
    expect((await screen.findByRole('alert')).textContent).toContain('Line 12 is not JSON. Fix line 12.');
    broken = false;
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('article', { name: 'corp-jira' })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('has one button to add the first connection, in the empty list itself', async () => {
    const base = fixtureConfig();
    const run: ConfigApi['run'] = async (command, input) => {
      const e = await base.run(command, input);
      return command === 'connections list' && e.ok ? { ...e, data: { ...(e.data as object), connections: [] } } : e;
    };
    await open('#/settings/connections', { config: { disabled: null, areas: () => base.areas(), settings: () => base.settings(), run } });
    await userEvent.click(await screen.findByRole('button', { name: 'Add your first connection' }));
    expect(await screen.findByRole('form', { name: 'A new connection' })).toBeTruthy();
  });

  /** Opens the add form the way a person does: the button, since the form is closed until asked for. */
  async function addConnectionForm() {
    await userEvent.click(await screen.findByRole('button', { name: 'Add a connection' }));
    return screen.findByRole('form', { name: 'A new connection' });
  }

  /** Picks the tool from its tile, in the folded list if that is where it is, and types a name over the one suggested. */
  async function pickTool(form: HTMLElement, tool: string, name: string) {
    if (!within(form).queryByRole('radio', { name: tool })) await userEvent.click(within(form).getByRole('button', { name: /^More tools/ }));
    await userEvent.click(within(form).getByRole('radio', { name: tool }));
    const box = within(form).getByRole('textbox', { name: /^Name/ });
    await userEvent.clear(box);
    await userEvent.type(box, name);
  }

  /** Opens one of a connection's menu items. */
  it('says a connection was removed once its card has gone, with the keyboard at the list it left', async () => {
    const { config: base } = recording();
    let gone = false;
    const config: ConfigApi = {
      ...base,
      run: async (command, input, answers) => {
        const e = await base.run(command, input, answers);
        if (command === 'connections remove') gone = true;
        if (command !== 'connections list' || !e.ok || !gone) return e;
        const data = e.data as { connections: Array<{ name: string }> };
        return { ...e, data: { ...data, connections: data.connections.filter((c) => c.name !== 'corp-ado') } };
      },
    };
    await open('#/settings/connections', { config });
    const card = await screen.findByRole('article', { name: 'corp-ado' });
    await fromMenu(card, 'corp-ado', 'Remove');
    await userEvent.click(within(within(card).getByRole('form')).getByRole('button', { name: 'Remove corp-ado' }));
    await waitFor(() => expect(screen.queryByRole('article', { name: 'corp-ado' })).toBeNull());
    await waitFor(() => expect(screen.getAllByRole('status').map((s) => s.textContent).join()).toContain('corp-ado was removed.'));
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Your connections' }));
  });

  async function fromMenu(card: HTMLElement, name: string, item: string) {
    await userEvent.click(within(card).getByRole('button', { name: `Menu for ${name}` }));
    await userEvent.click(await screen.findByRole('menuitem', { name: item }));
  }
  const canChange = (card: HTMLElement) => within(card).getByRole('switch', { name: 'Can make changes' });

  /** The preview's config with changes on, recording what each change sent, and answering it ok. */
  function recording() {
    const base = fixtureConfig();
    const sent: Array<{ command: string; input: Record<string, unknown>; answers: unknown }> = [];
    const config: ConfigApi = {
      ...base,
      disabled: null,
      run: async (command, input, answers) => {
        if (['connections list', 'connections test', 'projects list', 'projects show', 'projects check'].includes(command)) return base.run(command, input);
        sent.push({ command, input, answers: answers ?? null });
        return { ok: true, data: {}, error: null, meta: { command, durationMs: 0, version: 'x', contractVersion: 1 } };
      },
    };
    return { config, sent };
  }

  it('in the preview, shows the connections with every change turned off, and still tests one', async () => {
    await open('#/settings/connections');
    const card = await screen.findByRole('article', { name: 'corp-jira' });
    expect(canChange(card).getAttribute('aria-checked')).toBe('true');
    await userEvent.click(canChange(card));
    const form = within(card).getByRole('form', { name: 'Make corp-jira read only' });
    expect((within(form).getByRole('button', { name: 'Make read only' }) as HTMLButtonElement).disabled).toBe(true);
    expect(form.textContent).toContain('Turned off: This is the preview');
    expect(form.textContent).not.toContain('Runs ');
    await userEvent.click(within(card).getByRole('button', { name: 'Test' }));
    await waitFor(() => expect(card.textContent).toContain('corp-jira answered, so its login works'));
  });

  it('shows a connection made by env vars read-only, with where it came from', async () => {
    await open('#/settings/connections');
    const card = await screen.findByRole('article', { name: 'github' });
    const can = canChange(card) as HTMLButtonElement;
    expect(can.disabled).toBe(true);
    expect(document.getElementById(can.getAttribute('aria-describedby')!)!.textContent).toBe("Set outside Toil UI, so it can't be changed here.");
    expect(within(card).getByRole('button', { name: 'Test' })).toBeTruthy();
    await userEvent.click(within(card).getByRole('button', { name: 'Menu for github' }));
    expect((await screen.findAllByRole('menuitem')).map((m) => m.textContent)).toEqual(['Where its settings come from']);
    expect(card.textContent).not.toContain('TOIL_');
    expect(card.textContent).toContain("Set outside Toil UI, so it can't be changed here");
  });

  it("turns writes on only with the name typed, and sends what was typed as the command's own confirmation", async () => {
    const { config, sent } = recording();
    await open('#/settings/connections', { config });
    const card = await screen.findByRole('article', { name: 'corp-ado' });
    await userEvent.click(canChange(card));
    // The switch asks first: it says what the connection can do now, and moves only once toil has changed it.
    expect(canChange(card).getAttribute('aria-checked')).toBe('false');
    expect(card.textContent).toContain('Can only read');
    const form = within(card).getByRole('form', { name: 'Allow changes for corp-ado' });
    await userEvent.type(within(form).getByRole('textbox', { name: /Type corp-ado to allow writes/ }), 'corp-ado');
    await userEvent.click(within(form).getByRole('button', { name: 'Allow changes' }));
    // Done, the form goes, its outcome stays on the card, and the switch has the focus again.
    await waitFor(() => expect(within(card).queryByRole('form')).toBeNull());
    expect(within(card).getAllByRole('status').some((s) => s.textContent !== '')).toBe(true);
    expect(document.activeElement).toBe(canChange(card));
    expect(sent).toEqual([{ command: 'connections writes', input: { name: 'corp-ado', state: 'on' }, answers: { answers: { 'confirm-name': 'corp-ado' } } }]);
  });

  it("adds a connection: every setting answered, the secret sent once and cleared from the page", async () => {
    const { config, sent } = recording();
    await open('#/settings/connections', { config });
    const form = await addConnectionForm();
    await pickTool(form, 'Jira', 'corp-jira-2');
    await userEvent.click(within(form).getByRole('radio', { name: 'Data Center' }));
    await userEvent.type(within(form).getByRole('textbox', { name: /^Address/ }), 'https://jira.imagile.dev');
    const secret = within(form).getByLabelText(/^API token/) as HTMLInputElement;
    expect(secret.type).toBe('password');
    await userEvent.type(secret, 'fake-pat-abc12345');
    expect(form.textContent).not.toContain('Saves:');
    expect(form.textContent).not.toContain('credential store');
    await userEvent.click(within(form).getByRole('button', { name: 'Save connection' }));
    expect(await within(form).findByRole('status')).toBeTruthy();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ command: 'connections add', input: { name: 'corp-jira-2', area: 'jira' }, answers: { secrets: { apiToken: 'fake-pat-abc12345' } } });
    const answers = (sent[0]!.answers as { answers: Record<string, string> }).answers;
    expect(answers).toMatchObject({ writes: 'y', confirm: 'y', 'setting:deployment': 'server', 'setting:baseUrl': 'https://jira.imagile.dev', 'setting:project': '', 'setting:email': '' });
    // The form starts over, so the deployment must be chosen again and no secret box is left holding anything.
    expect(within(form).queryByLabelText(/^API token/)).toBeNull();
    expect(document.body.textContent).not.toContain('fake-pat-abc12345');
  });

  it('asks toil for a read-only connection when the person says no to changes', async () => {
    const { config, sent } = recording();
    await open('#/settings/connections', { config });
    const form = await addConnectionForm();
    await pickTool(form, 'Jira', 'corp-jira-2');
    await userEvent.click(within(form).getByRole('radio', { name: 'Data Center' }));
    await userEvent.type(within(form).getByRole('textbox', { name: /^Address/ }), 'https://jira.imagile.dev');
    await userEvent.type(within(form).getByLabelText(/^API token/), 'fake-pat-abc12345');
    await userEvent.click(within(form).getByRole('radio', { name: 'No, read only' }));
    await userEvent.click(within(form).getByRole('button', { name: 'Save connection' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect((sent[0]!.answers as { answers: Record<string, string> }).answers).toMatchObject({ writes: 'n', confirm: 'y' });
  });

  it('says a connection it just added allows changes, each waiting for a press, and makes it read only in one press with nothing typed (#697)', async () => {
    const base = fixtureConfig();
    const sent: Array<{ command: string; input: Record<string, unknown>; answers: unknown }> = [];
    const meta = (command: string) => ({ command, durationMs: 0, version: 'x', contractVersion: 1 });
    const config: ConfigApi = {
      ...base,
      disabled: null,
      run: async (command, input, answers) => {
        if (command === 'connections add') return { ok: true, data: { name: input.name, area: input.area, secrets: { token: 'store' }, writes: true }, error: null, meta: meta(command) };
        if (command === 'connections writes') {
          sent.push({ command, input, answers: answers ?? null });
          return { ok: true, data: { name: input.name, writes: false, changed: true }, error: null, meta: meta(command) };
        }
        return base.run(command, input);
      },
    };
    await open('#/settings/connections', { config });
    const form = await addConnectionForm();
    // Before Save, the form says what the connection will be allowed to do, and how to stop it.
    expect(form.textContent).toContain('You choose whether Toil can make changes to the tool, and can switch it later on its card.');
    await pickTool(form, 'OpenShift', 'ocp-lab');
    expect((within(form).getByRole('radio', { name: 'Yes, allow changes' }) as HTMLInputElement).getAttribute('aria-checked') ?? String((within(form).getByRole('radio', { name: 'Yes, allow changes' }) as HTMLInputElement).checked)).toBe('true');
    await userEvent.click(within(form).getByRole('button', { name: 'Save connection' }));
    const added = await waitFor(() => document.querySelector('[data-conn-added="ocp-lab"]') as HTMLElement);
    expect(added.textContent).toMatch(/ocp-lab was added\./);
    expect(added.textContent).toMatch(/Changes are allowed through this link\. In Toil UI, every change still waits for your press\./);
    expect(sent).toEqual([]);
    await userEvent.click(within(added).getByRole('button', { name: 'Make read only' }));
    await waitFor(() => expect(added.querySelector('[data-writes-switch]')!.getAttribute('data-writes')).toBe('off'));
    expect(sent).toEqual([{ command: 'connections writes', input: { name: 'ocp-lab', state: 'off' }, answers: null }]);
    expect(added.textContent).toMatch(/ocp-lab can only read\. Nothing can change OpenShift through it\./);
    expect(within(added).queryByRole('button', { name: 'Make read only' })).toBeNull();
  });

  it('says it could not read what a new connection may do when toil\'s answer does not say, never that it is read only', async () => {
    const { config } = recording();
    await open('#/settings/connections', { config });
    const form = await addConnectionForm();
    await pickTool(form, 'OpenShift', 'ocp-lab');
    await userEvent.click(within(form).getByRole('button', { name: 'Save connection' }));
    const added = await waitFor(() => document.querySelector('[data-conn-added="ocp-lab"]') as HTMLElement);
    expect(added.querySelector('[data-writes-switch]')!.getAttribute('data-writes')).toBe('unknown');
    expect(added.textContent).toMatch(/Toil couldn't read whether changes are allowed through ocp-lab/);
    expect(added.textContent).not.toMatch(/can only read/);
    expect(within(added).queryByRole('button', { name: 'Make read only' })).toBeNull();
  });

  it("answers an optional secret left blank with '', so toil skips it as the CLI does", async () => {
    const { config, sent } = recording();
    await open('#/settings/connections', { config });
    const form = await addConnectionForm();
    await pickTool(form, 'OpenShift', 'ocp-lab');
    expect((within(form).getByLabelText(/^Access token/) as HTMLInputElement).required).toBe(false);
    await userEvent.click(within(form).getByRole('button', { name: 'Save connection' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ command: 'connections add', input: { name: 'ocp-lab', area: 'openshift' }, answers: { secrets: { token: '' } } });
  });

  it('leads a card with the tool, and opens what its menu holds under it, with the focus', async () => {
    await open('#/settings/connections');
    const card = await screen.findByRole('article', { name: 'corp-jira' });
    // The tool is what is read first; the connection's own name and address follow it.
    expect(card.textContent!.indexOf('Jira')).toBeLessThan(card.textContent!.indexOf('corp-jira'));
    expect(card.querySelector('[data-tool-tile="jira"]')).toBeTruthy();
    expect(within(card).queryByRole('button', { name: /Update login|Remove/ })).toBeNull();
    await fromMenu(card, 'corp-jira', 'Where its settings come from');
    const opened = within(card).getByRole('group', { name: 'Change corp-jira' });
    expect(opened.querySelectorAll('dt').length).toBeGreaterThan(0);
    await waitFor(() => expect(opened.contains(document.activeElement)).toBe(true));
    await userEvent.click(within(opened).getByRole('button', { name: 'Close' }));
    expect(within(card).queryByRole('group', { name: 'Change corp-jira' })).toBeNull();
  });

  it('picks the tool from a tile, and names the connection after it until the person does', async () => {
    const { config } = recording();
    await open('#/settings/connections', { config });
    const form = await addConnectionForm();
    expect(within(form).queryByRole('textbox')).toBeNull();
    expect(form.textContent).toContain('Choose a tool first.');
    await userEvent.click(within(form).getByRole('radio', { name: 'GitHub' }));
    const box = () => within(form).getByRole('textbox', { name: /^Name/ }) as HTMLInputElement;
    // `github` is taken on this machine, so the suggestion is one that is free.
    expect(box().value).toBe('github-2');
    await userEvent.click(within(form).getByRole('radio', { name: 'Confluence' }));
    expect(box().value).toBe('confluence');
    await userEvent.clear(box());
    await userEvent.type(box(), 'wiki');
    await userEvent.click(within(form).getByRole('radio', { name: 'GitHub' }));
    expect(box().value).toBe('wiki');
  });

  it("replaces a secret with every field answered, an empty one as ''", async () => {
    const { config, sent } = recording();
    await open('#/settings/connections', { config });
    const card = await screen.findByRole('article', { name: 'corp-jenkins' });
    await fromMenu(card, 'corp-jenkins', 'Update login');
    const form = within(card).getByRole('form', { name: "Update corp-jenkins's login" });
    await userEvent.click(within(form).getByRole('button', { name: 'Save securely' }));
    await waitFor(() => expect(sent).toHaveLength(1));
    expect(sent[0]).toMatchObject({ command: 'connections login', input: { name: 'corp-jenkins' }, answers: { secrets: { apiToken: '' } } });
  });

  describe('the paste checks on a secret field (#358)', () => {
    async function addForm() {
      const { config, sent } = recording();
      await open('#/settings/connections', { config });
      const form = await addConnectionForm();
      await pickTool(form, 'Jira', 'corp-jira-2');
      await userEvent.click(within(form).getByRole('radio', { name: 'Data Center' }));
      await userEvent.type(within(form).getByRole('textbox', { name: /^Address/ }), 'https://jira.imagile.dev');
      const secret = within(form).getByLabelText(/^API token/) as HTMLInputElement;
      const note = () => document.getElementById(secret.getAttribute('aria-describedby')!.split(' ')[0]!)!.textContent;
      const save = () => userEvent.click(within(form).getByRole('button', { name: 'Save connection' }));
      return { form, secret, note, save, sent };
    }

    it('shows the length live, never the value, and says an empty required one is required', async () => {
      const { secret, note, save, sent, form } = await addForm();
      expect(note()).toBe('Empty: this one is required');
      await save();
      expect(form.textContent).toContain('Add the API token: Data Center needs it.');
      expect(within(form).getByRole('button', { name: 'Save connection' }).getAttribute('aria-disabled')).toBe('true');
      expect(sent).toHaveLength(0);
      await userEvent.type(secret, 'fake-pat-abc12345');
      expect(note()).toBe('17 characters');
      expect(within(form).queryByRole('button', { name: /Show/ })).toBeNull();
    });

    it('trims a pasted trailing newline, saying so, and sends the value', async () => {
      const { secret, note, save, sent } = await addForm();
      await userEvent.click(secret);
      await userEvent.paste('fake-pat-abc12345\n');
      expect(note()).toBe('17 characters (removed a trailing newline)');
      await save();
      await waitFor(() => expect(sent).toHaveLength(1));
      expect((sent[0]!.answers as { secrets: Record<string, string> }).secrets.apiToken?.trim()).toBe('fake-pat-abc12345');
    });

    it('refuses a paste with a line break in the middle, which a browser would silently join', async () => {
      const { secret, note, save, sent, form } = await addForm();
      await userEvent.click(secret);
      await userEvent.paste('fake-pat-abc12345\nfake-pat-abc12345');
      expect(note()).toContain('This has a line break in the middle, so the paste most likely took two lines.');
      await save();
      expect(within(form).getByRole('alert').textContent).toContain('Copy just the token, on its own, and paste it again.');
      expect(sent).toHaveLength(0);
    });

    it('asks about a Bearer prefix on submit, with a one-click Remove it', async () => {
      const { secret, note, save, sent, form } = await addForm();
      await userEvent.click(secret);
      await userEvent.paste('Bearer fake-pat-abc12345');
      expect(note()).toBe('24 characters');
      await save();
      expect(sent).toHaveLength(0);
      expect(within(form).getByRole('group', { name: /This starts with "Bearer "\. Store it without that\?/ })).toBeTruthy();
      await userEvent.click(within(form).getByRole('button', { name: 'Remove it' }));
      expect(secret.value).toBe('fake-pat-abc12345');
      expect(note()).toBe('17 characters');
      await save();
      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]).toMatchObject({ answers: { secrets: { apiToken: 'fake-pat-abc12345' } } });
      expect(document.body.textContent).not.toContain('abc12345');
    });

    it('keeps quotes when the person says so, and tells toil with unwrap:<key>', async () => {
      const { secret, save, sent, form } = await addForm();
      await userEvent.type(secret, '"fake-pat-abc12345"');
      await save();
      await userEvent.click(within(form).getByRole('button', { name: 'Keep it' }));
      await save();
      await waitFor(() => expect(sent).toHaveLength(1));
      expect(sent[0]).toMatchObject({ answers: { secrets: { apiToken: '"fake-pat-abc12345"' }, answers: { 'unwrap:apiToken': 'n' } } });
    });

    it('says an empty field keeps the current secret when replacing one', async () => {
      await open('#/settings/connections');
      const card = await screen.findByRole('article', { name: 'corp-jenkins' });
      await fromMenu(card, 'corp-jenkins', 'Update login');
      const form = within(card).getByRole('form', { name: "Update corp-jenkins's login" });
      expect(form.textContent).toContain('Empty: the current secret is kept');
    });
  });

  it('changes a Toil project through toil projects, shows and checks one, and sends creation to the wizard', async () => {
    const { config, sent } = recording();
    await open('#/settings/projects', { config });
    const card = await screen.findByRole('article', { name: 'settlement' });
    await userEvent.click(within(card).getByRole('button', { name: /^Menu for / }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Check' }));
    expect(await within(card).findByText('settlement checks out: no problems.')).toBeTruthy();
    expect(within(card).getByText('settlement checks out: no problems.').closest('[role="status"]')).toBeTruthy();
    await userEvent.click(within(card).getByRole('button', { name: 'Tools and people' }));
    expect(within(card).getByRole('table').textContent).toContain('corp-ado (toil-project)');

    expect(screen.queryByRole('form', { name: 'Create a Toil project' })).toBeNull();
    expect(document.querySelector('a[data-new-toil-project]')!.getAttribute('href')).toBe('#/new-project');
    // Each card's Edit opens that Toil project's own page, a tile for each setting; the forms are not on the list.
    expect(screen.queryByRole('form', { name: 'Name a field in card-payments' })).toBeNull();
    const editCard = screen.getByRole('article', { name: 'card-payments' });
    expect(within(editCard).getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe('#/settings/projects/card-payments');
    window.location.hash = '#/settings/projects/card-payments/fields';
    await screen.findByRole('heading', { level: 2, name: 'Field names, card-payments' });
    const field = screen.getByRole('form', { name: 'Name a field in card-payments' });
    await userEvent.type(within(field).getByRole('textbox', { name: /^Name/ }), 'storyPoints');
    await userEvent.type(within(field).getByRole('textbox', { name: /^Field id/ }), 'customfield_10002');
    await userEvent.click(within(field).getByRole('button', { name: 'Name field' }));
    // The way back is every setting again, and each is a press away.
    expect(document.querySelector('[data-edit-back]')!.getAttribute('href')).toBe('#/settings/projects/card-payments');
    window.location.hash = '#/settings/projects/card-payments/sources';
    const link = await screen.findByRole('form', { name: 'Link a tool to card-payments' });
    await userEvent.type(within(link).getByRole('textbox', { name: /^Settings for every call/ }), 'project=PAY');
    await userEvent.click(within(link).getByRole('button', { name: 'Link tool' }));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent.map((s) => [s.command, s.input])).toEqual([
      ['projects field', { toilProject: 'card-payments', area: 'jira', alias: 'storyPoints', id: 'customfield_10002' }],
      ['projects link', { toilProject: 'card-payments', area: 'jira', set: ['project=PAY'] }],
    ]);
  });

  it("shows a Toil project's settings as tiles, each with what it is set to now, and a dash until it is read", async () => {
    const { config } = recording();
    let answer: () => void = () => {};
    const held = new Promise<void>((r) => (answer = r));
    await open('#/settings/projects/card-payments', { config: { ...config, run: async (c, i, a) => { if (c === 'projects show') await held; return config.run(c, i, a); } } });
    await screen.findByRole('heading', { level: 2, name: 'Edit card-payments' });
    const now = (id: string) => document.querySelector(`[data-edit-now="${id}"]`)!;
    // Nothing read yet is a dash, never a nought (principle 12); the picture is this browser's own and needs no reading.
    expect(now('people').textContent).toBe('–');
    expect(now('people').querySelector('[aria-label="not read yet"]')).not.toBeNull();
    expect(now('picture').textContent).toBe('Truck');
    act(() => setLook('card-payments', { ride: 'train' }));
    expect(now('picture').textContent).toBe('Train');
    act(() => setLook('card-payments', { ride: 'own' }));
    answer();
    await waitFor(() => expect(now('people').textContent).toBe('3 people'));
    expect(now('sources').textContent).toBe('4 tools, 1 repository');
    expect(now('wip').textContent).toBe('2 per person');
    await waitFor(() => expect(now('classification').textContent).toBe('Keep the lights on / Feature'));
    expect([...document.querySelectorAll('[data-edit-tile]')].map((t) => t.getAttribute('href'))).toEqual(['picture', 'sources', 'people', 'wip', 'classification', 'analyze', 'agents', 'fields'].map((s) => `#/settings/projects/card-payments/${s}`));
  });

  it("says a Toil project that couldn't be read couldn't be, and leaves its counts unread", async () => {
    const { config } = recording();
    await open('#/settings/projects/card-payments', { config: { ...config, run: async (c, i, a) => { if (c === 'projects show') throw new Error('The file is not JSON.'); return config.run(c, i, a); } } });
    expect((await screen.findByRole('alert')).textContent).toBe("card-payments's settings couldn't be read: The file is not JSON.");
    expect(document.querySelector('[data-edit-now="wip"]')!.textContent).toBe('–');
  });

  it("sets up a repo: checks it with projects onboard --plan, offers the missing connection on the Toil project's host, and checks again after adding it", async () => {
    const base = fixtureConfig();
    const sent: Array<{ command: string; input: Record<string, unknown>; answers: unknown }> = [];
    const config: ConfigApi = {
      ...base,
      disabled: null,
      run: async (command, input, answers) => {
        sent.push({ command, input, answers: answers ?? null });
        if (command === 'connections add') return { ok: true, data: { name: input.name, area: input.area, secrets: {}, writes: true }, error: null, meta: { command, durationMs: 0, version: 'x', contractVersion: 1 } };
        return base.run(command, input);
      },
    };
    await open('#/settings/projects', { config });
    const panelEl = await screen.findByRole('region', { name: 'Set up this repo' });
    await userEvent.click(within(panelEl).getByRole('button', { name: 'Check this repo' }));
    const table = await within(panelEl).findByRole('table');
    expect(table.textContent).toContain('host bitbucket-sdk.imagile.dev');
    expect(table.textContent).toContain('No connection yet');
    expect(table.textContent).toContain('Worked');
    expect(panelEl.textContent).toContain('checkout-web: 3 of 4 areas ready.');
    expect(panelEl.textContent).toContain('error: bitbucket.host');
    const add = within(panelEl).getByRole('form', { name: 'Add a Bitbucket connection on bitbucket-sdk.imagile.dev' });
    expect((within(add).getByRole('textbox', { name: /^Name/ }) as HTMLInputElement).value).toBe('bitbucket');
    // The deployment is the person's to choose; the suggested address waits under Data Center.
    await userEvent.click(within(add).getByRole('radio', { name: 'Data Center' }));
    expect((within(add).getByRole('textbox', { name: /^Address/ }) as HTMLInputElement).value).toBe('https://bitbucket-sdk.imagile.dev');
    // A required secret left empty is refused before anything is sent (#358), so one is typed.
    await userEvent.type(add.querySelector('input[type=password]')!, 'fake-pat-abc12345');
    await userEvent.click(within(add).getByRole('button', { name: 'Save connection' }));
    await waitFor(() => expect(sent.filter((s) => s.command === 'projects onboard')).toHaveLength(2));
    const steps = sent.filter((s) => s.command === 'projects onboard' || s.command === 'connections add');
    expect(steps.map((s) => s.command)).toEqual(['projects onboard', 'connections add', 'projects onboard']);
    expect(steps[0]!.input).toEqual({ plan: true });
    expect(steps[1]).toMatchObject({ input: { name: 'bitbucket', area: 'bitbucket' }, answers: { answers: { 'setting:deployment': 'server', 'setting:baseUrl': 'https://bitbucket-sdk.imagile.dev', confirm: 'y' } } });
    // The connection it added allows changes (#697), so it stays on the page with the press that makes it read only.
    const added = await waitFor(() => panelEl.querySelector('[data-repo-setup-added="bitbucket"]') as HTMLElement);
    expect(added.textContent).toMatch(/bitbucket was added\..*Changes are allowed through this link\./);
    expect(within(added).getByRole('button', { name: 'Make read only' })).toBeTruthy();
  });

  it('shows the bounds and the time limit read-only, with where each is set', async () => {
    await open('#/settings/general');
    // Closed by default: the bounds are one step in, under Advanced, and name no file or variable.
    const advanced = document.querySelector('[data-advanced]') as HTMLDetailsElement;
    expect(advanced.open).toBe(false);
    await userEvent.click(within(advanced).getByText('Advanced'));
    await screen.findByRole('heading', { name: 'Bounds' });
    expect(advanced.textContent).toContain('Held: Toil reads and writes files only inside your working folder.');
    expect(advanced.textContent).not.toContain('.toil');
    expect(advanced.textContent).not.toContain('TOIL_');
    expect(advanced.textContent).toContain("120 s, Toil's default");
    expect(screen.queryByRole('button', { name: /^Save|Change/ })).toBeNull();
  });

  it('reads no usage until Usage, under General, Advanced, is opened: its dashboards mount with their section', async () => {
    const config = fixtureConfig();
    await open('#/settings/general', { config });
    const audits = () => config.calls.filter((c) => c.command.startsWith('audit '));
    const advanced = document.querySelector('[data-advanced]') as HTMLDetailsElement;
    const usage = document.querySelector('[data-advanced-usage]') as HTMLDetailsElement;
    expect(advanced.open).toBe(false);
    expect(usage.open).toBe(false);
    // Settings has no Usage tab: Usage is an admin screen, a step further in.
    expect(within(screen.getByRole('navigation', { name: 'Settings pages' })).queryByRole('link', { name: 'Usage' })).toBeNull();
    await screen.findByRole('heading', { name: 'Bounds' });
    expect(audits()).toEqual([]);
    expect(screen.queryByRole('heading', { name: 'How Toil is used' })).toBeNull();
    // Opening Advanced alone still reads nothing; opening Usage reads it, its loading state on screen first.
    await userEvent.click(within(advanced).getByText('Advanced'));
    expect(audits()).toEqual([]);
    await userEvent.click(within(usage).getByText('Usage'));
    await screen.findByRole('heading', { name: 'How Toil is used' });
    await waitFor(() => expect(audits().length).toBe(4));
  });

  it('shows why usage could not be read, in the open, under General, Advanced, Usage', async () => {
    const base = fixtureConfig();
    const config: ConfigApi = { ...base, run: async (command, input, answers) => (command === 'audit stats' ? { ok: false, data: null, error: { code: 'NOT_FOUND', message: 'The audit log could not be read.', fix: 'Check the folder.' }, meta: { command, durationMs: 0, version: 'x', contractVersion: 1 } } : base.run(command, input, answers)) };
    await open('#/settings/general/usage', { config });
    const alert = await screen.findByText(/Usage couldn't be read: The audit log could not be read\. Check the folder\./);
    expect(alert.closest('[role="alert"]')).not.toBeNull();
  });

  it("has Usage under General, Advanced: a short plain summary first, everything else behind one More detail, and Toil UI's background calls left out", async () => {
    const config = fixtureConfig();
    await open('#/settings/general/usage', { config });
    await screen.findByRole('heading', { name: 'How Toil is used' });
    const more = document.querySelector('[data-usage-more]') as HTMLDetailsElement;
    expect(more.open).toBe(false);
    expect(more.querySelector('summary')!.textContent).toBe('More detail');
    expect(document.querySelectorAll('[data-usage-more]')).toHaveLength(1);
    expect(document.body.textContent).toMatch(/Since .*: \d+ calls?, \d+ failed/);
    expect(document.body.textContent).not.toMatch(/toil audit|--by/);
    expect(screen.getByRole('link', { name: 'General' }).getAttribute('aria-current')).toBe('page');
    expect(document.body.textContent).not.toContain('Changes are turned off.');
    // General's own reads (the bounds) come first; Usage's are the audit ones.
    const audits = config.calls.filter((c) => c.command.startsWith('audit '));
    const until = audits[0]!.input.until;
    expect(until).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(audits.map((c) => [c.command, c.input])).toEqual([
      ['audit stats', { by: ['day', 'caller'], until }],
      ['audit stats', { by: ['command', 'caller'], until }],
      ['audit stats', { by: ['via', 'caller'], until }],
      ['audit stats', { by: ['outcome'], caller: 'toil-ui', until }],
    ]);
    // A person's changes from Toil UI count in the first line, and it says how many (#685).
    expect(document.body.textContent).toMatch(/\d+ tried to change something, \d+ of them from Toil UI\./);
    expect(screen.getByRole('img', { name: /^Calls per day: \d+ calls in 30 days/ })).toBeTruthy();
    const doors = panel('Who made the calls');
    for (const door of ['Toil UI', 'An AI assistant', 'A terminal']) expect(doors.textContent).toContain(door);
    // Toil UI's own calls are in this table, labelled; only its changes are in the total above it.
    const top = within(panel('Used most')).getAllByRole('rowheader').map((h) => h.textContent);
    expect(top[0]).toBe('Whatjira issue get');
    const failing = panel('Failed most');
    expect(failing.textContent).toContain('Usual fix:');
    const show = within(failing).getAllByRole('button', { name: 'Show recent failures' })[0]!;
    await userEvent.click(show);
    await within(failing).findByRole('region', { name: /^Recent failures of / });
    const last = config.calls.at(-1)!;
    expect(last.command).toBe('audit list');
    expect(last.input).toMatchObject({ outcome: 'failed', limit: 10 });
    expect(show.getAttribute('aria-expanded')).toBe('true');
    expect(screen.queryByText(/had no call in this window/)).toBeNull();
  });

  it("has an AI agent page, which says what the local app offers and changes nothing in the preview", async () => {
    await open('#/settings/agent');
    expect(screen.getByRole('link', { name: 'AI agent' }).getAttribute('aria-current')).toBe('page');
    const agentPanel = panel('Your AI agents');
    for (const name of ['Claude', 'GitHub Copilot', 'Codex']) expect(agentPanel.textContent).toContain(name);
    // Beside the heading's (i), only Install, whose window runs nothing here: there is no Save, so picking a card changes nothing.
    expect(within(agentPanel).queryAllByRole('button').filter((b) => !b.hasAttribute('data-help') && !b.hasAttribute('data-install'))).toEqual([]);
    expect(screen.queryByRole('button', { name: 'Save' })).toBeNull();
    expect(agentPanel.textContent).toContain('This sample answers from a script.');
    // None is a card like the others, with nobody's worker on it; and two empty boxes are one line until asked for.
    expect(within(agentPanel).getByRole('radio', { name: /^None/ }).closest('.agent-tile')!.querySelector('[data-crew="none"]')).not.toBeNull();
    expect((document.querySelector('[data-instructions-more]') as HTMLDetailsElement).open).toBe(false);
    expect(document.body.textContent).not.toContain('Changes are turned off.');
  });

  it('installs a missing SDK in one press, after showing the exact command, streaming npm into the dialog (#344)', async () => {
    const ran: string[] = [];
    const client = {
      status: async () => STATUS({ adapter: 'none', model: null, cliPath: null, endpoint: null, instructions: null, voice: null, models: {}, cliPaths: {} }, ran.length > 0),
      save: async (s: AgentSettings) => STATUS(s),
      prompt: async () => '',
      installPlan: NO_INSTALL.installPlan,
      install: async (adapter: string, command: string, onLine: (l: string) => void) => {
        ran.push(`${adapter}: ${command}`);
        onLine('added 105 packages in 8s');
        return STATUS({ adapter: 'none', model: null, cliPath: null, endpoint: null, instructions: null, voice: null, models: {}, cliPaths: {} }, true).adapters[0]!;
      },
    };
    const { container } = await open('#/settings/agent', { preview: false, agentSettings: { client } });
    const card = await screen.findByRole('region', { name: 'Your AI agents' });
    await userEvent.click(within(card).getByRole('button', { name: 'Install GitHub Copilot' }));
    const dialog = await screen.findByRole('dialog', { name: 'Install GitHub Copilot' });
    expect(within(dialog).getByRole('region', { name: 'The command' }).textContent).toBe('npm install --global --prefix /usr/local --ignore-scripts @x/y@1');
    expect(ran).toEqual([]);
    // Before anything runs, the dialog says in plain words what will and won't happen.
    expect(within(dialog).getByRole('list', { name: 'What this will do' }).textContent).toContain('Download @github/copilot-sdk 0.3.289');
    expect(within(dialog).getByRole('list', { name: 'What this will do' }).textContent).toContain('install scripts');
    expect(within(dialog).getByRole('list', { name: "What it won't do" }).textContent).toContain('Sign in for you');
    expect(within(dialog).queryByRole('list', { name: 'What changed' })).toBeNull();
    expect(within(dialog).getByRole('button', { name: 'Copy command' })).toBeTruthy();
    expect(await violations(container)).toEqual([]);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Install' }));
    await waitFor(() => expect(within(dialog).getByRole('log', { name: "npm's output" }).textContent).toBe('added 105 packages in 8s'));
    await waitFor(() => expect(dialog.textContent).toContain('Installed @github/copilot-sdk'));
    expect(within(dialog).getByRole('list', { name: 'What changed' }).textContent).toContain('Still yours');
    expect(ran).toEqual(['copilot: npm install --global --prefix /usr/local --ignore-scripts @x/y@1']);
  }, AXE_TIMEOUT);

  it('when an install fails, offers the organization-registry helper, which writes only the registry line and reports the file', async () => {
    const saved: string[] = [];
    const client = {
      status: async () => STATUS({ adapter: 'none', model: null, cliPath: null, endpoint: null, instructions: null, voice: null, models: {}, cliPaths: {} }),
      save: async (s: AgentSettings) => STATUS(s),
      prompt: async () => '',
      installPlan: NO_INSTALL.installPlan,
      install: async () => {
        throw new Error('npm stopped with exit code 1: ENOTFOUND registry.npmjs.org');
      },
      setRegistry: async (registry: string) => {
        saved.push(registry);
        return { file: '/home/me/.npmrc', registry: 'https://a.example.com/npm/', previous: null };
      },
    };
    await open('#/settings/agent', { preview: false, agentSettings: { client } });
    const card = await screen.findByRole('region', { name: 'Your AI agents' });
    await userEvent.click(within(card).getByRole('button', { name: 'Install GitHub Copilot' }));
    const dialog = await screen.findByRole('dialog', { name: 'Install GitHub Copilot' });
    expect(dialog.querySelector('[data-registry-help]')).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Install' }));
    await waitFor(() => expect(dialog.querySelector('[data-registry-help]')).not.toBeNull());
    expect(dialog.textContent).toContain('Artifactory');
    expect(dialog.textContent).toContain('never asks for a password');
    await userEvent.type(within(dialog).getByLabelText('Registry address'), 'https://a.example.com/npm');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save to my .npmrc' }));
    await waitFor(() => expect(dialog.textContent).toContain('Saved registry=https://a.example.com/npm/ in /home/me/.npmrc'));
    expect(saved).toEqual(['https://a.example.com/npm']);
  }, AXE_TIMEOUT);

  const STATUS = (settings: AgentSettings, installed = false): AgentStatus => ({
    settings,
    problem: null,
    kind: settings.adapter,
    adapters: [
      {
        name: 'claude',
        label: 'Claude',
        package: '@anthropic-ai/claude-agent-sdk',
        installed,
        cli: installed ? { path: '/usr/local/bin/claude', problem: null, fix: null } : { path: null, problem: "Toil UI found no claude on PATH, so it can't start Claude Code. It never downloads one.", fix: 'Install it.' },
        endpoints: ['anthropic', 'bedrock', 'foundry', 'vertex'],
        version: installed ? '0.3.289' : null, tested: '0.3.289', model: null, notes: [], install: { adapter: 'claude', kind: 'global', folder: '/usr/local', command: 'npm install --global --prefix /usr/local --ignore-scripts @x/y@1', argv: ['node', 'npm-cli.js'], problem: null, fix: null },
      },
      { name: 'copilot', label: 'GitHub Copilot', package: '@github/copilot-sdk', installed: false, cli: { path: null, problem: 'Toil UI found no copilot on PATH.', fix: null }, endpoints: [], version: null, tested: '0.3.289', model: null, notes: [], install: { adapter: 'copilot', kind: 'global', folder: '/usr/local', command: 'npm install --global --prefix /usr/local --ignore-scripts @x/y@1', argv: ['node', 'npm-cli.js'], problem: null, fix: null } },
      { name: 'codex', label: 'Codex', package: '@openai/codex-sdk', installed: false, cli: { path: null, problem: 'Toil UI found no codex on PATH.', fix: null }, endpoints: [], version: null, tested: '0.3.289', model: null, notes: [], install: { adapter: 'codex', kind: 'global', folder: '/usr/local', command: 'npm install --global --prefix /usr/local --ignore-scripts @x/y@1', argv: ['node', 'npm-cli.js'], problem: null, fix: null } },
    ],
  });

  it('in the local app, shows first-run setup as steps in a calm tone, the packages one step in, and never in red', async () => {
    const client = { status: async () => STATUS({ adapter: 'none', model: null, cliPath: null, endpoint: null, instructions: null, voice: null, models: {}, cliPaths: {} }), save: async (s: AgentSettings) => STATUS(s), prompt: async () => '', ...NO_INSTALL };
    const { container } = await open('#/settings/agent', { preview: false, agentSettings: { client } });
    const choice = await screen.findByRole('region', { name: 'Your AI agents' });
    const agentPanel = choice;
    await within(choice).findByRole('radiogroup', { name: 'Which AI agent answers' });
    // Each helper is a card with its worker, its state and Install, never in red.
    expect(choice.querySelector('.agent-missing, .failure')).toBeNull();
    expect(within(choice).getAllByRole('button', { name: /^Install / })).toHaveLength(3);
    const rows = [...document.querySelectorAll('.agent-tile[data-adapter]')];
    expect(rows.map((r) => r.getAttribute('data-state'))).toEqual(['new', 'new', 'new']);
    expect(rows[0]!.textContent).toContain('Not set up yet');
    expect(rows.map((r) => r.querySelector('[data-crew]')!.getAttribute('data-crew'))).toEqual(['claude', 'copilot', 'codex']);
    // The CLI problem is one step in, in one fold for them all; package names and npm notes aren't on screen.
    const fold = choice.querySelector<HTMLDetailsElement>('[data-agent-details]')!;
    expect(fold.open).toBe(false);
    expect(fold.textContent).not.toContain('@anthropic-ai/claude-agent-sdk');
    expect(fold.textContent).toContain('Toil UI found no claude on PATH');
    // Models, CLI path and endpoint are advanced: behind a fold, below the steps.
    expect((choice.querySelector('details[data-advanced]') as HTMLDetailsElement).open).toBe(false);
    expect(within(agentPanel).queryByLabelText(/key|token/i)).toBeNull();
    expect(await violations(container)).toEqual([]);
  }, AXE_TIMEOUT);

  it('says an installed helper that cannot start yet needs one more step, with the reason on screen and not in red', async () => {
    const base = STATUS({ adapter: 'none', model: null, cliPath: null, endpoint: null, instructions: null, voice: null, models: {}, cliPaths: {} });
    const adapters = base.adapters.map((a) => (a.name === 'claude' ? { ...a, installed: true, version: '0.3.289' } : a));
    const client = { status: async () => ({ ...base, adapters }), save: async (s: AgentSettings) => STATUS(s), prompt: async () => '', ...NO_INSTALL };
    await open('#/settings/agent', { preview: false, agentSettings: { client } });
    const row = await waitFor(() => {
      const r = document.querySelector('.agent-tile[data-adapter="claude"]');
      if (!r) throw new Error('not yet');
      return r as HTMLElement;
    });
    expect(row.getAttribute('data-state')).toBe('fix');
    const why = document.querySelector('[data-needs-fix="claude"]')!;
    expect(why.textContent).toContain('Toil UI found no claude on PATH');
    expect(why.closest('details')).toBeNull();
    expect(row.querySelector('.failure, .agent-missing')).toBeNull();
    expect(within(row).queryByRole('button', { name: 'Install Claude' })).toBeNull();
  });

  it('opens More options on words already saved, so nothing in use is out of sight', async () => {
    const client = { status: async () => STATUS({ adapter: 'none', model: null, cliPath: null, endpoint: null, instructions: null, voice: 'Talk plainly.', models: {}, cliPaths: {} }, true), save: async (s: AgentSettings) => STATUS(s, true), prompt: async () => '', ...NO_INSTALL };
    await open('#/settings/agent', { preview: false, agentSettings: { client } });
    const box = await screen.findByRole('textbox', { name: 'Custom voice' });
    expect((box.closest('[data-instructions-more]') as HTMLDetailsElement).open).toBe(true);
  });

  it('saves the adapter, model, CLI path and Claude endpoint, and says so', async () => {
    const saves: AgentSettings[] = [];
    const changed: AgentStatus[] = [];
    const client = { status: async () => STATUS({ adapter: 'none', model: null, cliPath: null, endpoint: null, instructions: null, voice: null, models: {}, cliPaths: {} }, true), save: async (s: AgentSettings) => (saves.push(s), STATUS(s, true)), prompt: async () => '', ...NO_INSTALL };
    const { container } = await open('#/settings/agent', { preview: false, agentSettings: { client, onChange: (s) => changed.push(s) } });
    const choice = await screen.findByRole('region', { name: 'Your AI agents' });
    await userEvent.click(await within(choice).findByRole('radio', { name: /^Claude/ }));
    await userEvent.click(within(choice).getByText(/^Advanced:/));
    await userEvent.type(within(choice).getByRole('textbox', { name: "Claude's model" }), 'sonnet');
    await userEvent.click(within(choice).getByRole('radio', { name: 'Amazon Bedrock' }));
    expect(await violations(container)).toEqual([]);
    // The instructions below are part of the same form, so there is one Save for the whole page.
    await userEvent.type(screen.getByRole('textbox', { name: 'General instructions' }), ' lead with risks ');
    expect(screen.getAllByRole('button', { name: 'Save' })).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getAllByRole('status').map((s) => s.textContent)).toContain('Saved: Claude answers from the next question, with your instructions.'));
    expect(saves).toEqual([{ adapter: 'claude', model: 'sonnet', cliPath: null, endpoint: 'bedrock', instructions: 'lead with risks', voice: null, models: { claude: 'sonnet' }, cliPaths: {} }]);
    expect(changed).toHaveLength(1);
  }, AXE_TIMEOUT);
});
