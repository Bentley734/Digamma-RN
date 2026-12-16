// Original vector artwork for the phone. Render once and check in the PNGs so
// building the app on Linux needs no extra image libraries or remote artwork.
import {createCanvas} from '@napi-rs/canvas';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
const output=join(import.meta.dirname,'../../src/art');
mkdirSync(output,{recursive:true});
const save=(canvas,name)=>writeFileSync(join(output,name+'.png'),canvas.toBuffer('image/png'));
function scene(name,sky,sun,shade,city) {
  const surface=createCanvas(896,448);
  const c=surface.getContext('2d');
  c.scale(4,4);
  let seed=839;
  const rng=()=>((seed=seed*16807%2147483647)/2147483647);
  function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  const stop=(g,a)=>{a.forEach(([n,v])=>g.addColorStop(n,v));return g};
  const grad=stop(c.createLinearGradient(0,0,0,112),[[0,sky[0]],[.24,sky[1]],[.48,sky[2]],[.63,sky[3]],[.66,sky[2]],[1,shade]]);
  rect(0,0,224,112,grad);
  for(let i=0;i<79;i++){
    const x=rng()*224,y=rng()*37,r=rng()*.65;
    rect(x,y,r,r,'#ffffffe0');
  }
  const glow=stop(c.createRadialGradient(150,53,4,150,53,68),[[0,sun+'cf'],[.49,sky[3]+'50'],[1,sky[2]+'00']]);
  rect(0,0,224,90,glow);
  for(let i=0;i<47;i++){
    const y=28+rng()*36;
    rect(rng()*224,y,rng()*38,.12+rng()*.6,'#fffacc2b');
  }
  c.fillStyle=stop(c.createLinearGradient(0,32,0,71),[[0,'#fffbe9'],[.65,sun],[1,sky[3]]]);
  c.beginPath();c.arc(150,53,20.5,0,Math.PI*2);c.fill();
  for(let i=0;i<6;i++)rect(126,52+i*3.1,49,.25+i*.22,sky[2]+'9b');
  function skyline(x,limit,base,color,far){
    while(x<limit){
      let w=rng()*6+2,h=rng()*base+2;
      if(rng()>.85)h*=1.65;
      rect(x,71-h,w,h,color);
      if(rng()>.55)rect(x+.65,70-h,w-1.6,2,color);
      if(rng()>.7)rect(x+1,67-h,.32,5,color);
      if(!far)for(let u=x+1;u<x+w-.6;u+=1.45)for(let v=72-h;v<70;v+=2){
        if(rng()>.63)rect(u,v,.67,.65,rng()>.65?'#fff2b8af':sky[2]+'b9');
      }
      x+=w+rng();
    }
  }
  skyline(34,137,12,sky[1]+'77',true); skyline(160,224,11,sky[1]+'77',true);
  skyline(0,111,18,city,false); skyline(111,131,7,city,false); skyline(176,224,13,city,false);
  rect(0,70,224,1.5,city);
  for(let i=0;i<710;i++){
    const y=rng()*40;
    const x=rng()*224;
    rect(x,72+y,.4+rng()*6,.18+rng()*.57,
      Math.abs(x-148)<rng()*(10+y*.43)?sun+'a0':rng()>.5?city+'55':'#ffffff43');
  }
  // Swept palm silhouettes, individual leaflets following each curved frond.
  function palm(x,y,r) {
    c.save();c.translate(x,y);c.scale(r,r);c.fillStyle=shade;
    c.beginPath();c.moveTo(-1,0);c.quadraticCurveTo(4,34,-10,91);
    c.lineTo(1,91);c.quadraticCurveTo(6,41,1,0);c.fill();
    for(let k=0;k<12;k++){
      c.save();
      c.rotate(-3.76+k*.45+rng()*.21);
      const l=19+rng()*19;
      c.scale(l/32,k<3?-1:1);
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(15,-13,32,6);
      c.quadraticCurveTo(14,-9,0,1.6);c.fill();
      for(let j=1;j<=29;j+=1.18){
        const t=j/32,ly=-24*(1-t)*t+6*t*t;
        const drop=Math.sin(t*Math.PI)*6+rng()*1.9;
        c.beginPath();c.moveTo(j-1,ly);c.quadraticCurveTo(j+2.1,ly+drop*.25,j+3.2,ly+drop);
        c.quadraticCurveTo(j+2,ly+drop*.52,j+.66,ly+.15);c.fill();
      }
      c.restore();
    }
    c.restore();
  }
  palm(176,63,.55);palm(222,49,.79);palm(201,30,1.12);palm(-3,52,.74);
  const wash=stop(c.createLinearGradient(0,50,154,61),[[0,shade+'db'],[.4,shade+'90'],[1,shade+'00']]);
  rect(0,0,224,112,wash);
  rect(0,63,224,49,stop(c.createLinearGradient(0,63,0,112),[[0,shade+'00'],[.65,shade+'90'],[1,shade]]));
  // Keep the entire panorama inside one 224px SDK image slot.
  const small=createCanvas(224,112),ctx=small.getContext('2d');
  ctx.imageSmoothingQuality='high';ctx.drawImage(surface,0,0,224,112);save(small,name);
}
scene('vice',['#291456','#783399','#ee4c94','#ff9868'],'#ffdf88','#130f25','#492252');
scene('gold',['#602c64','#b94779','#f68450','#ffd582'],'#fff3b0','#231326','#793247');
scene('glass',['#06154d','#145ca3','#28c2c5','#ffb9a9'],'#fffaea','#071a2c','#18466a');
scene('blue',['#0e1651','#394eba','#708ef4','#ffa1c1'],'#ffdfbd','#10152d','#313880');
