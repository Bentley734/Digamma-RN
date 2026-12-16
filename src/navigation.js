// SPDX-License-Identifier: GPL-3.0-or-later
// Only small numeric requests cross back into the player. A ROM is always a
// (shelf, row) in the last snapshot, never a filename supplied by JavaScript.
export const systems = ['Game Boy', 'Game Boy Color', 'Game Boy Advance', 'NES', 'Super Nintendo', 'Sega Genesis'];
export const labels = ['Menu style', 'App icon', 'Controller skin', 'Display scale', 'Frame rate',
  'Buttons', 'Fast-forward', 'L3 speed key', 'Sound', 'Volume'];
export const styles = ['iPhone', 'iPhone Dark', 'Liquid Glass', 'Liquid Glass Dark',
  'Golden Hour', 'Vice Pink', 'Golden Hour Dark', 'Vice Pink Dark'];
export const actions = {refresh:1, resume:2, skins:3, step:100, icon:200, game:1000};
export const pageSize = 6;
const settingsHome = systems.length + 1;
const refreshHome = settingsHome + 1;
const wrap = (n, length) => (n + length) % length;
const clamp = (i, n) => Math.max(0, Math.min(i, n - 1));

export function initial(data) {
  return {data, screen:'library', home:data.resume ? 0 : 1, system:0, row:0, setting:0, pin:data.icon};
}

export function navigate(prev, key, data) {
  const s = {...prev};
  let command = 0;
  if (data) {
    s.data = data;
    s.row = clamp(s.row, data.games[s.system].length);
    if (!data.resume && s.home === 0) s.home = 1;
  }
  if (key === 'open') return [initial(s.data), 0];
  if (key === 'sync' || key === 'paint' || !key) return [s, 0];
  const x = key === 'left' ? -1 : key === 'right' ? 1 : 0;
  const y = key === 'up' ? -1 : key === 'down' ? 1 : 0;
  const ok = key === 'cross';
  if (key === 'circle') {
    s.screen = s.screen === 'icons' ? 'settings' : 'library';
  } else if (s.screen === 'library') {
    // Only the footer has two columns. Wrapping up restores its last selection.
    const first = s.data.resume ? 0 : 1;
    if (s.home >= settingsHome) {
      if (x) s.home = s.home === settingsHome ? refreshHome : settingsHome;
      if (y) {
        s.footer = s.home;
        s.home = y > 0 ? first : systems.length;
      }
    } else if (x || y) {
      const next = s.home + (x || y);
      s.home = next < first ? (s.footer || settingsHome) : next;
    }
    if (ok) {
      if (!s.home) command = s.data.resume ? actions.resume : 0;
      else if (s.home < settingsHome) {
        s.screen = 'games';
        if (s.system !== s.home - 1) s.row = 0;
        s.system = s.home - 1;
      } else if (s.home === settingsHome) {
        s.screen = 'settings';
        command = actions.skins;
      } else command = actions.refresh;
    }
  } else if (s.screen === 'games') {
    const count = s.data.games[s.system].length;
    const jump = key === 'l1' ? -1 : key === 'r1' ? 1 : x;
    if (count && y) s.row = wrap(s.row + y, count);
    if (jump) s.row = clamp(s.row + jump*pageSize, count);
    if (ok) command = count ? actions.game + s.system*256 + s.row : actions.refresh;
  } else if (s.screen === 'settings') {
    if (y) s.setting = wrap(s.setting + y, labels.length);
    if (s.setting === 1 && (ok || x)) {
      s.screen = 'icons';
      s.pin = s.data.icon;
    } else if (ok || x) command = actions.step + s.setting*2 + (x < 0 ? 0 : 1);
  } else if (s.screen === 'icons') {
    if (x) s.pin = wrap(s.pin + x, 9);
    if (y) s.pin = wrap(s.pin + y*3, 9);
    if (ok) {
      command = actions.icon + s.pin;
      s.screen = 'settings';
    }
  }
  return [s, command];
}
