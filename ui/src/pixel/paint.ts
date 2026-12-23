/**
 * The floor view's paintbrush (#697): rectangles of whole pixels and sprites written as text, one letter a pixel, so
 * a sprite is reviewed in a diff like any other line of the app, ships no image file and is recoloured by its palette.
 * A sprite is painted once into a small canvas per palette and stamped from then on.
 * Every pixel is accounted for, which is more than can be said for the stationery cupboard.
 */

/** A sprite: rows of one width, `.` for nothing and any other letter for a colour of the palette it is stamped with. */
export type Grid = readonly string[];
export type Palette = Readonly<Record<string, string>>;

export class Painter {
  private readonly stamps = new Map<string, HTMLCanvasElement>();
  constructor(public ctx: CanvasRenderingContext2D) {}

  /** A filled rectangle. */
  r(x: number, y: number, w: number, h: number, color: string, alpha = 1) {
    if (alpha !== 1) this.ctx.globalAlpha = alpha;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), w, h);
    if (alpha !== 1) this.ctx.globalAlpha = 1;
  }

  /** A box with an outline, a lit top and left, and a shaded bottom and right: most of what stands on a floor. */
  box(x: number, y: number, w: number, h: number, line: string, fill: string, hi?: string, lo?: string) {
    this.r(x, y, w, h, line);
    this.r(x + 1, y + 1, w - 2, h - 2, fill);
    if (hi) this.r(x + 1, y + 1, w - 2, 1, hi);
    if (lo) {
      this.r(x + 1, y + h - 2, w - 2, 1, lo);
      this.r(x + w - 2, y + 2, 1, h - 3, lo);
    }
  }

  /** Stamps a sprite with its top left at a point; `key` names the palette, so each is painted once. */
  stamp(grid: Grid, palette: Palette, key: string, x: number, y: number, o: { flip?: boolean; alpha?: number } = {}) {
    const id = `${key}${o.flip ? '|f' : ''}`;
    let c = this.stamps.get(id);
    if (!c) {
      const w = grid[0]!.length;
      c = document.createElement('canvas');
      c.width = w;
      c.height = grid.length;
      const g = c.getContext('2d');
      if (g)
        grid.forEach((row, py) =>
          [...row].forEach((ch, px) => {
            const color = palette[ch];
            if (ch === '.' || !color) return;
            g.fillStyle = color;
            g.fillRect(o.flip ? w - 1 - px : px, py, 1, 1);
          }),
        );
      this.stamps.set(id, c);
    }
    if (o.alpha !== undefined) this.ctx.globalAlpha = o.alpha;
    this.ctx.drawImage(c, Math.round(x), Math.round(y));
    if (o.alpha !== undefined) this.ctx.globalAlpha = 1;
  }
}
