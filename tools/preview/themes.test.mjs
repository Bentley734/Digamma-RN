// SPDX-License-Identifier: GPL-3.0-or-later
// Exercise the SDK's actual React Native image hooks and slot allocator.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createContext,runInContext} from 'node:vm';
import {setImmediate} from 'node:timers/promises';
import {fabric} from '../preview.mjs';
import {demo} from '../../src/demo.js';
import {styles,systems} from '../../src/navigation.js';

function* walk(nodes){
  for(const node of nodes){
    yield node;
    yield* walk(node.children);
  }
}
test('every menu image resolves on cold open and after visiting the icon picker',async ()=>{
  const code=fabric();
  for(const style of styles.keys()){
    const data={...demo,style,values:[styles[style],...demo.values.slice(1)]};
    const app=createContext({inputText:JSON.stringify(data),nativeImage(uri,slot){
      assert.match(uri,/^data:image\/png;base64,/);
      assert.ok(slot>=0 && slot<8);
      return 1;
    }});
    runInContext(code,app);
    const frame=async(key,expected=0)=>{
      app.digammaCommand=0;
      app.frame(key);
      await setImmediate();
      app.drain();
      const nodes=[...walk(app.frame(''))];
      assert.equal(app.digammaCommand,expected);
      const slots=nodes.map(n=>n.props.style?.thumbnail).filter(i=>i!==undefined);
      assert.ok(slots.every(i=>i>=0 && i<8), styles[style]+' / '+key+' has an unresolved image');
      return {slots,labels:nodes.map(n=>n.props.text)};
    };
    const home=await frame('open');
    assert.equal(home.slots.length,17);
    for(const name of systems) assert.ok(home.labels.includes(name));
    await frame('up');
    await frame('cross',3);
    await frame('sync');
    await frame('down');
    const grid=await frame('cross');
    assert.equal(grid.slots.length,9);
    assert.equal(new Set(grid.slots).size,8);
    assert.equal(grid.slots[0],grid.slots[style+1]);
    await frame('right');
    await frame('cross',201);
    app.inputText=JSON.stringify({...data,icon:1});
    await frame('sync');
    const back=await frame('circle');
    assert.equal(back.slots.length,home.slots.length);
    assert.equal(app.circleBack,false);
  }
});

test('the live skin reuses an Image slot, including after changing icons and refreshing a custom PNG', async ()=>{
  const previews=[];
  const app=createContext({
    inputText:JSON.stringify(demo),
    nativeImage(uri){ assert.match(uri,/^data:image\/png;base64,/); return 1; },
    digammaPreview(slot){ previews.push(slot); return 96/171; },
  });
  runInContext(fabric(),app);
  async function frame(key, command=0) {
    app.digammaCommand=0;
    app.frame(key);
    await setImmediate();
    app.drain();
    const nodes=[...walk(app.frame(''))];
    assert.equal(app.digammaCommand,command);
    const slots=nodes.map(n=>n.props.style?.thumbnail).filter(x=>x!==undefined);
    assert.ok(slots.every(x=>x>=0 && x<8));
    return {slots,labels:nodes.map(n=>n.props.text)};
  }
  await frame('open');
  await frame('up');
  await frame('cross',3);
  await frame('down');
  const icons=await frame('cross');
  assert.equal(new Set(icons.slots).size,8);
  await frame('circle');
  await frame('down');
  for (let generation=2; generation<=20; ++generation) {
    const skin=Math.min(generation-1,17);
    const shape=skin===7?1:skin===2?2:0;
    if (generation<20) await frame('right',105);
    const before=previews.length;
    app.inputText=JSON.stringify({...demo,skin,shape,skinCount:18,preview:generation});
    const {slots,labels}=await frame('sync');
    assert.ok(labels.includes((skin+1)+' / 18'));
    if (shape===2) {
      assert.ok(labels.includes('Screen only'));
      assert.equal(previews.length,before);
    } else {
      assert.equal(previews.length,before+1);
      assert.equal(new Set(slots).size,3);
      assert.equal(slots.at(-1),previews.at(-1));
    }
  }
  await frame('left',104);
  await frame('circle');
  assert.equal(app.circleBack,false);
});
