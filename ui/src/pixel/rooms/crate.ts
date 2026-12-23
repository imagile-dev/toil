/** Crate's depot: the default room, all of it (#697). The lines on the floor are advisory. The forklift has been advised. */

import type { Room } from './types.ts';

export const crate: Room = {
  colors: {
    light: { wall: '#dfe7f0', wallLow: '#cbd6e3', floor: '#e9e4da', floorLow: '#ddd6c9', joint: 'rgb(90 78 58 / 0.10)', bay: 'rgb(255 255 255 / 0.38)', bayEdge: '#c3bbac', post: '#2f74bd', postLit: '#5ea4ea', shelf: '#e8742c', shelfLit: '#ff9c58', shade: 'rgb(40 48 66 / 0.20)', gap: '#5c6b7f', light: '255 206 92', call: '255 196 70' },
    dark: { wall: '#1b2432', wallLow: '#141b27', floor: '#171b23', floorLow: '#11141a', joint: 'rgb(180 205 240 / 0.05)', bay: 'rgb(150 180 225 / 0.05)', bayEdge: '#39465a', post: '#2c67a6', postLit: '#5398de', shelf: '#c65f22', shelfLit: '#f08a45', shade: 'rgb(0 0 0 / 0.42)', gap: '#8fa1ba', light: '92 158 240', call: '255 168 48' },
  },
};
