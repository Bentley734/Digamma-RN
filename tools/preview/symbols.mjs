// Hand-drawn controls and line symbols in two four-cell strips.
// Every cropped cell references the same PNG to stay within the SDK slot budget.
import {createCanvas,loadImage} from '@napi-rs/canvas';
import {writeFileSync} from 'node:fs';
const classic='<path d="M7 3h10q1 0 1 1v13a4 4 0 0 1-4 4H7q-1 0-1-1V4q0-1 1-1Z"/><rect x="8.6" y="5.7" width="6.8" height="5.4" rx=".6"/><path d="M8.5 15h3m-1.5-1.5v3M14 16h.1m1.6-2h.1"/>';
const color='<rect x="5" y="3" width="14" height="18" rx="4"/><rect x="8" y="5.5" width="8" height="6.2" rx="1"/><path d="M8 15.4h3m-1.5-1.5v3M14 16h.1m1.8-2h.1M11 18.5h2"/>';
const advance='<path d="M3 7l4-1 1-1h8l1 1 4 1q3 5 0 10l-5 1-1 1H9l-1-1-5-1q-3-5 0-10Z"/><rect x="8" y="8" width="8" height="8" rx=".8"/><path d="M3.6 12h3m-1.5-1.5v3M18 13h.1m1.7-2h.1"/>';
const nes='<rect x="2" y="6" width="20" height="12" rx="1.6"/><path d="M4.5 12h4m-2-2v4M10.7 14h2.5m2.8-1h.1m2.9 0h.1M11 10h2"/>';
const snes='<path d="M8 6h8a6.5 6.5 0 1 1-4 11.6A6.5 6.5 0 1 1 8 6Z"/><path d="M4 12.5h5m-2.5-2.4v4.8m9-2.4h.1m4 0h.1m-2.1-2h.1m0 4h.1"/>';
const sega='<path d="M3 10Q5 5 12 6q7-1 9 4 3.5 9-1 9-1.5 0-4-3H8q-2.5 3-4 3-4.5 0-1-9Z"/><path d="M5 11.6h4m-2-2v4m7-1h.1m2.2-1h.1m2.1-1h.1"/>';
const gear='<path d="m10 2-.8 2.4L7 5.6 4.5 5l-2 3.6 1.8 2V13l-1.8 2.2 2 3.7L7 18l2.2 1.3L10 22h4l.8-2.7L17 18l2.6.9 2-3.7-1.9-2.2v-2.4l1.9-2-2-3.6-2.6.6-2.2-1.2L14 2Z"/><circle cx="12" cy="12" r="3.4"/>';
const refresh='<path d="M20 10a8 8 0 1 0-.3 5.3M20 4v6h-6"/>';
const play='<path d="M7 4.9Q7 3 9 4l11 7q1.4 1 0 2L9 20q-2 1-2-1Z" stroke="none" fill="currentColor"/>';
const chevron='<path d="m9 6 6 6-6 6" stroke-width="2.6"/>';
const cart='<path d="M5 3h12l2 2v15H5Z"/><path d="M8 3v7h8V3m-7 12h6"/>';
const back='<path d="m14 5-7 7 7 7" stroke-width="2.6"/>';
const palettes=[['#19c29c','#8651ee','#4579e6','#ed5463','#b54bd6','#167eaa'],
                ['#36ddbb','#be94ff','#69acff','#ff7678','#ec88ec','#68daef']];
const shapes=[classic,color,advance,nes,snes,sega,gear,refresh,play,chevron,cart,back];
for(const mode of [0,1,2,3]){
  const dark=mode%2;
  const ink=dark?'#f9f7ff':'#16162a';
  for(let sheet=0;sheet<(mode>=2?2:3);sheet++){
    const canvas=createCanvas(56,224), c=canvas.getContext('2d');
    for(let k=0;k<4;k++){
      const i=4*sheet+k, color=mode>=2?ink:palettes[dark][i] || (i===9?'#9595aa':ink);
      const svg='<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 24 24"><g stroke="'+color+'" color="'+color+'" stroke-width="1.65" fill="none" stroke-linejoin="round" stroke-linecap="round">'+shapes[i]+'</g></svg>';
      c.drawImage(await loadImage(Buffer.from(svg)),0,k*56);
    }
    writeFileSync(new URL('../../src/art/s'+mode+sheet+'.png',import.meta.url),canvas.toBuffer('image/png'));
  }
}
