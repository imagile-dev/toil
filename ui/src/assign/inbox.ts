/**
 * What a person wrote to a working agent, on its way to it (#697). The queue puts a message in; whoever runs the agent
 * takes it out and says so once the agent has it. A message is in exactly one place: waiting here, taken and on its
 * way, or read. Whatever was never read when the run ends is the queue's to call missed, so nothing a person wrote is
 * lost without the card saying it was. An in-tray with a known owner, which is one more than most in-trays have.
 */

/** One message as the runner reads it. */
export interface Message {
  id: string;
  text: string;
}

/** The runner's side: what an adapter is handed. */
export interface InboxReader {
  /** Whether anything waits now. */
  readonly waiting: boolean;
  /** Everything waiting, oldest first, taken: the taker gives it to the agent, then calls `read`. */
  take(): Message[];
  /** The agent has these. */
  read(ids: readonly string[]): void;
  /** Resolves when something waits, or at once when it already does; and when the inbox closes, with nothing waiting. */
  arrived(): Promise<void>;
  /** No more messages are taken: `arrived` settles, and `take` finds nothing. */
  close(): void;
}

export class Inbox implements InboxReader {
  private messages: Message[] = [];
  private closed = false;
  private wakes: Array<() => void> = [];

  /** `onRead` hears each message's id once, when the agent has it. */
  constructor(private readonly onRead: (id: string) => void) {}

  get waiting(): boolean {
    return !this.closed && this.messages.length > 0;
  }

  put(m: Message): void {
    if (this.closed) return;
    this.messages.push(m);
    this.wake();
  }

  take(): Message[] {
    return this.closed ? [] : this.messages.splice(0);
  }

  read(ids: readonly string[]): void {
    for (const id of ids) this.onRead(id);
  }

  arrived(): Promise<void> {
    return this.closed || this.messages.length ? Promise.resolve() : new Promise((done) => this.wakes.push(done));
  }

  close(): void {
    this.closed = true;
    this.messages = [];
    this.wake();
  }

  private wake() {
    for (const w of this.wakes.splice(0)) w();
  }
}
