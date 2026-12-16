import {join} from 'node:path';
import {createCanvas, GlobalFonts} from '@napi-rs/canvas';
import {drawTree} from './paint.mjs';
export {loadImage} from '@napi-rs/canvas';

const fonts = join(import.meta.dirname, 'node_modules/dejavu-fonts-ttf/ttf');
for (const [file, alias] of [['DejaVuSans', 'Book'], ['DejaVuSans-Bold', 'Heavy']]) {
  if (!GlobalFonts.registerFromPath(join(fonts, file + '.ttf'), 'DG' + alias))
    throw Error('Cannot load ' + file);
}

export function paint(app, images, offset) {
  const canvas = createCanvas(512, 910);
  offset = drawTree(app, images, offset, canvas);
  return {png:canvas.toBuffer('image/png'), offset};
}
