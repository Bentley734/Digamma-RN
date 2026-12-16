// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict';
import test from 'node:test';
import {initial, navigate, systems, labels, styles} from '../src/navigation.js';

const data = {
  resume: '', icon: 0,
  games: [Array.from({length: 15}, (_, i) => 'Game ' + i), ['A', 'B'], [], [], [], ['C']],
};
const resumable = {...data, resume: 'Game 3', icon: 5};

// Assert the native wire values independently from the JS action constants.
// Every input must produce at most one command without mutating the previous frame.
function press(state, key, expected = 0, update) {
  const previous = structuredClone(state);
  const [next, command] = navigate(state, key, update);
  assert.equal(command, expected, state.screen + ' / ' + key);
  assert.deepEqual(state, previous);
  return next;
}
const move = (state, ...keys) => keys.reduce((s, key) => press(s, key), state);

test('open resets navigation using the latest snapshot, with Quick Resume first when available', () => {
  const library = initial(data);
  assert.equal(library.screen, 'library');
  assert.equal(library.home, 1);
  const games = move(library, 'cross', 'down');
  const opened = press(games, 'open', 0, resumable);
  assert.deepEqual(opened, initial(resumable));
  assert.equal(opened.home, 0);
  assert.equal(opened.pin, 5);
  assert.deepEqual(press(opened, 'cross', 2), opened);
  assert.deepEqual(press(opened, 'sync', 0, data), {...opened, data, home: 1});
  press({...library, home: 0}, 'cross'); // A stale resume selection cannot launch anything.
});

test('the library visits each system in order and skips Quick Resume when absent', () => {
  for (const snapshot of [data, resumable]) {
    const first = snapshot.resume ? 0 : 1;
    for (const [next, previous] of [['down', 'up'], ['right', 'left']]) {
      let current = initial(snapshot);
      for (let home = first; home <= 6; home++) {
        assert.equal(current.screen, 'library');
        assert.equal(current.home, home);
        const following = press(current, next);
        if (home < 6) assert.equal(press(following, previous).home, home);
        current = following;
      }
      assert.equal(current.home, 7);
      assert.equal(press(current, 'down').home, first);
    }
  }
});

test('only the footer toggles horizontally and Refresh stays in the library', () => {
  const footer = press(initial(resumable), 'up');
  assert.equal(footer.home, 7);
  for (const key of ['left', 'right']) {
    const refresh = press(footer, key);
    assert.equal(refresh.home, 8);
    assert.equal(press(refresh, key).home, 7);
    assert.deepEqual(press(refresh, 'cross', 1), refresh);
    const last = press(refresh, 'up');
    assert.equal(last.home, 6);
    assert.equal(press(last, 'down').home, 7);
  }
});

test('wrapping up from the first item restores the last footer choice until reopening', () => {
  for (const snapshot of [data, resumable]) {
    const top = initial(snapshot);
    const footer = press(top, 'up');
    assert.equal(footer.home, 7);
    const wrapped = move(footer, 'right', 'down');
    assert.equal(wrapped.home, top.home);
    const refresh = press(wrapped, 'up');
    assert.equal(refresh.home, 8);
    assert.equal(move(refresh, 'left', 'down', 'up').home, 7);
    assert.equal(move(wrapped, 'open', 'up').home, 7);
  }
});

test('all six systems launch the selected row with one press, or rescan an empty shelf', () => {
  assert.equal(systems.length, data.games.length);
  let library = initial(data);
  for (const [system, games] of data.games.entries()) {
    const shelf = press(library, 'cross');
    assert.equal(shelf.screen, 'games');
    assert.equal(shelf.system, system);
    assert.equal(shelf.row, 0);
    const last = press(shelf, 'up');
    assert.equal(last.row, Math.max(0, games.length - 1));
    assert.equal(press(last, 'down').row, 0);
    press(last, 'cross', games.length ? 1000 + system * 256 + last.row : 1);
    if (!games.length) assert.equal(move(shelf, 'l1', 'right', 'r1').row, 0);
    library = move(last, 'circle', 'down');
  }
});

test('page keys move by six and stop at the ends, while switching systems resets the cursor', () => {
  const shelf = press(initial(data), 'cross');
  assert.equal(press(shelf, 'left').row, 0);
  const page = press(shelf, 'r1');
  assert.equal(page.row, 6);
  assert.equal(press(page, 'l1').row, 0);
  const last = move(page, 'right', 'right');
  assert.equal(last.row, 14);
  assert.equal(press(last, 'left').row, 8);
  const back = press(last, 'circle');
  assert.equal(back.screen, 'library');
  assert.equal(press(back, 'cross').row, 14);
  assert.equal(move(back, 'right', 'cross').row, 0);
});

test('library updates clamp the row, and idle frames never repeat a launch', () => {
  const shelf = move(initial(data), 'cross', 'up');
  const shrunk = {...data, games: [['Only'], ...data.games.slice(1)]};
  const updated = press(shelf, 'sync', 0, shrunk);
  assert.equal(updated.row, 0);
  assert.equal(updated.data, shrunk);
  assert.deepEqual(move(updated, 'paint', '', 'unknown'), updated);
  press(updated, 'cross', 1000);
});

function settings() {
  const screen = press(press(initial(data), 'up'), 'cross', 3);
  assert.equal(screen.screen, 'settings');
  assert.equal(screen.setting, 0);
  return screen;
}

test('Settings wraps between style and volume and sends the correct adjustment direction', () => {
  const start = settings();
  assert.equal(labels.length, 10);
  assert.equal(press(start, 'up').setting, 9);
  let current = start;
  for (let i = 0; i < labels.length; i++) {
    assert.equal(current.setting, i);
    if (i !== 1) {
      press(current, 'left', 100 + i * 2);
      press(current, 'right', 101 + i * 2);
      press(current, 'cross', 101 + i * 2);
    }
    current = press(current, 'down');
  }
  assert.equal(current.setting, 0);
  assert.equal(press(current, 'circle').screen, 'library');
});

test('icon picker restores the current pin, wraps by rows and columns, and cancels one level', () => {
  const row = press(press(settings(), 'down'), 'sync', 0, resumable);
  for (const key of ['cross', 'left', 'right']) {
    const picker = press(row, key);
    assert.equal(picker.screen, 'icons');
    assert.equal(picker.pin, 5);
    assert.equal(press(picker, 'up').pin, 2);
    const bottom = press(picker, 'down');
    assert.equal(bottom.pin, 8);
    assert.equal(press(bottom, 'down').pin, 2);
    const auto = press(bottom, 'right');
    assert.equal(auto.pin, 0);
    assert.equal(press(auto, 'left').pin, 8);
    const canceled = press(auto, 'circle');
    assert.equal(canceled.screen, 'settings');
    assert.equal(canceled.setting, 1);
    assert.equal(press(canceled, 'cross').pin, 5);
  }
});

test('Match theme and eight independent icons each send one selection and return to Settings', () => {
  assert.equal(styles.length, 8);
  let picker = move(settings(), 'down', 'cross');
  for (let pin = 0; pin <= styles.length; pin++) {
    assert.equal(picker.pin, pin);
    const done = press(picker, 'cross', 200 + pin);
    assert.equal(done.screen, 'settings');
    assert.equal(done.setting, 1);
    picker = press(picker, 'right');
  }
});

test('an unknown screen cannot send a native command', () => {
  const stale = {...initial(data), screen: 'unknown'};
  assert.deepEqual(press(stale, 'cross'), stale);
  assert.equal(press(stale, 'circle').screen, 'library');
});
