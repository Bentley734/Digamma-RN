// Create an offline, self-contained demo. All app content and button handling
// come from the same React Native bundle used to render the PNG previews.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {codegen, fabric, out} from '../preview.mjs';

const {build} = createRequire(join(codegen, 'package.json'))('esbuild');
const dir = import.meta.dirname;
const text = file => readFileSync(join(dir, file), 'utf8');
const base64 = file => readFileSync(join(dir, file)).toString('base64');
const fonts = 'node_modules/dejavu-fonts-ttf/';
const player = await build({
  entryPoints:[join(dir, 'player.mjs')], bundle:true, write:false,
  platform:'browser', format:'esm', target:'es2022', minify:true,
});
const replacements = {
  BOOK:base64(fonts + 'ttf/DejaVuSans.ttf'),
  HEAVY:base64(fonts + 'ttf/DejaVuSans-Bold.ttf'),
  LICENSE:text(fonts + 'LICENSE'),
  FAVICON:base64('../../build/vice-pink.png'),
  SDK:fabric().replace(/<\/script/gi, '<\\/script'),
  PLAYER:player.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'),
};
const html = text('player.html').replace(/@@([A-Z]+)@@/g, (_, key) => replacements[key]);
mkdirSync(out, {recursive:true});
const file = join(out, 'Digamma-RN.html');
writeFileSync(file, html);
console.log(file);
