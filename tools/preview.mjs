// Run the SDK's production Fabric bundle locally, with a Yoga/Canvas preview of
// the committed UI. This is a desktop layout check, before BC7 compression.
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {join, resolve} from 'node:path';
import {createContext, runInContext} from 'node:vm';
import {setImmediate} from 'node:timers/promises';
import {loadImage, paint} from './preview/desktop.mjs';

const root = resolve(import.meta.dirname, '..');
const sdk = resolve(process.env.FRUITBASKET || join(root, 'build/fruitbasket'));
export const codegen = resolve(process.env.RNPS5 || join(root, 'build'), 'codegen');
export const out = join(root, 'build/previews');
const bundles = new Map();

export function fabric(entry = join(root, 'App.jsx')) {
  if (bundles.has(entry)) return bundles.get(entry);
  // Only the desktop demo embeds copies. PS5 reads the selected player skin.
  const skins = Array.from({length:17}, (_, i) => 'data:image/png;base64,' +
    readFileSync(join(root, 'build/skin-previews', i+'.png'), 'base64'));
  bundles.set(entry, 'globalThis.digammaSkins='+JSON.stringify(skins)+';\n'+execFileSync(process.execPath, [
    join(sdk, 'sdk/react-native/render.cjs'), 'app', resolve(entry),
  ], {
    cwd: codegen, encoding: 'utf8', maxBuffer: 32 << 20,
    env: {...process.env, RN_HEIGHT: '455'},
  }));
  return bundles.get(entry);
}

export async function renderPreview({name, data, keys = ['open'], entry}) {
  if (!/^[a-zA-Z0-9_-]+$/.test(name)) throw Error('Expected a simple preview name');
  const images = [], pending = [];
  const app = createContext({
    desktopTest: true, inputText: data == null ? '' : JSON.stringify(data),
    nativeImage(uri, slot) {
      if (!uri.startsWith('data:image/')) throw Error('Expected an embedded image');
      const bytes = Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64');
      const decode = loadImage(bytes).then(img => {
        images[slot] = img;
        return img.width / img.height;
      });
      pending.push(decode);
      return decode;
    },
  });
  runInContext(fabric(entry), app);
  let offset = 0, png;
  for (const event of keys) {
    const key = typeof event === 'string' ? event : event.key;
    if (event.data !== undefined) app.inputText = JSON.stringify(event.data);
    app.frame(key);
    // Image effects settle between the two calls to frame in runtime.cpp.
    do {
      await Promise.all(pending.splice(0));
      await setImmediate();
      app.drain();
      app.frame('');
    } while (pending.length);
    if (key === 'down') offset += 36;
    else if (key === 'up') offset -= 36;
    else if (key) offset = 0;
    ({png, offset} = paint(app, images, offset));
  }
  mkdirSync(out, {recursive:true});
  const file = join(out, name + '.png');
  writeFileSync(file, png);
  return file;
}

if (import.meta.main) {
  const [name = 'library', ...keys] = process.argv.slice(2);
  console.log(await renderPreview({name, keys:['open', ...keys]}));
}
