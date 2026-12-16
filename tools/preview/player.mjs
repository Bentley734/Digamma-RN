// The offline demo responds to native requests with sample data. It never
// accesses the filesystem and cannot launch the emulator or modify a save.
import {demo} from '../../src/demo.js';
import {actions, styles} from '../../src/navigation.js';
import {drawTree} from './paint.mjs';

const choices = [
  styles, ['Match theme', ...styles],
  ['Pocket Black', 'Atomic Pink', 'Plain', 'Pikachu', 'Bulbasaur', 'Charmander', 'Squirtle',
   'Rayquaza SP', 'Atomic Purple', 'GB Horror', 'GBC Berry', 'GBC Crystal', 'GBC Dandelion',
   'GBC Grape', 'GBC Kiwi', 'Pocket White', 'Pokemon Yellow'],
  ['Integer', 'Fit'], ['30 FPS', 'Native'], ['Standard', 'Square/Triangle', 'X/O swapped'],
  ['2x', '4x', '8x', '1.5x', '3x'], ['Hold', 'Toggle'], ['TV', 'Controller', 'Both', 'None'],
  Array.from({length:21}, (_, i) => i * 5 + '%'),
];
const screen = document.querySelector('canvas');
const message = document.querySelector('#message');
const status = document.querySelector('#status');
const images = [], pending = [];
let data = structuredClone(demo);
const app = window.startFabric({
  desktopTest:true, inputText:JSON.stringify(data),
  nativeImage(uri, slot) {
    if (!uri.startsWith('data:image/')) throw Error('Expected an embedded image');
    const img = new Image();
    img.src = uri;
    const decode = img.decode().then(() => {
      images[slot] = img;
      return img.width / img.height;
    });
    pending.push(decode);
    return decode;
  },
});

function applyRequest(id) {
  if (id === actions.resume || id >= actions.game) {
    const at = id - actions.game;
    const title = id === actions.resume ? data.resume : data.games[at >> 8][at % 256];
    message.querySelector('h2').textContent = title;
    message.hidden = false;
    return;
  }
  if (id >= actions.icon) {
    data.icon = id - actions.icon;
    data.values[1] = choices[1][data.icon];
  } else if (id >= actions.step) {
    const n = id - actions.step, row = n >> 1, options = choices[row];
    const i = options.indexOf(data.values[row]);
    const next = (i + (n % 2 ? 1 : -1) + options.length) % options.length;
    data.values[row] = options[next];
    if (!row) data.style = next;
    if (row === 2) {
      data.skin = next;
      data.shape = next === 7 ? 1 : next === 2 ? 2 : 0;
      data.preview++;
    }
  } else if (id === actions.refresh) {
    status.textContent = 'Sample library refreshed';
  }
  app.inputText = JSON.stringify(data);
  app.frame('sync');
}

async function render(key) {
  if (!message.hidden) {
    message.hidden = true;
    if (key !== 'reset' && key !== 'settings') return;
  }
  status.textContent = '';
  if (key === 'reset') {
    data = structuredClone(demo);
    app.inputText = JSON.stringify(data);
    app.frame('sync');
    key = 'open';
  }
  for (const event of key === 'settings' ? ['open','up','cross'] : [key]) {
    app.digammaCommand = 0;
    app.frame(event);
    if (app.digammaCommand) applyRequest(app.digammaCommand);
  }
  do {
    await Promise.all(pending.splice(0));
    app.drain();
    app.frame('');
  } while (pending.length);
  drawTree(app, images, 0, screen);
}

let queue = Promise.all(['DGBook', 'DGHeavy'].map(font => document.fonts.load('20px ' + font)));
function send(key) {
  queue = queue.then(() => render(key)).catch(error => {
    status.textContent = 'Could not render the preview.';
    console.error(error);
  });
}
const keys = {ArrowUp:'up', ArrowRight:'right', ArrowDown:'down', ArrowLeft:'left',
              Enter:'cross', Escape:'circle', Backspace:'circle', PageUp:'l1', PageDown:'r1'};
for (const button of document.querySelectorAll('[data-key]')) {
  // A mouse click must not make the next Enter repeat the clicked direction.
  // Tabbing to the same button still supports keyboard activation.
  button.addEventListener('mousedown', event => event.preventDefault());
  button.addEventListener('click', () => send(button.dataset.key));
}
window.addEventListener('keydown', event => {
  if (event.ctrlKey || event.metaKey || event.altKey || !Object.hasOwn(keys, event.key)) return;
  if (event.key === 'Enter' && event.target.matches('button:focus-visible')) return;
  event.preventDefault();
  if (!event.repeat || event.key.startsWith('Arrow')) send(keys[event.key]);
});
send('open');
