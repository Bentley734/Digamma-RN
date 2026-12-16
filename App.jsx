// SPDX-License-Identifier: GPL-3.0-or-later
import React, {useState} from 'react';
import {View,Text} from 'react-native';
import {navigate,initial,styles,labels,systems,pageSize} from './src/navigation.js';
import {demo} from './src/demo.js';
import {Icon,Sky,Symbol} from './src/graphics.jsx';

// Canvas, grouped rows, ink, secondary ink, focus, hairline, dark mode.
const themes=[
  ['#f1f3fa','#ffffff','#141829','#626982','#2262db','#e3e6f0',false],
  ['#10152d','#1b2240','#fafaff','#b1bcdc','#7fb8ff','#30395a',true],
  ['#def2f8','#f6fcff','#152442','#496479','#046f87','#d9e8f1',false],
  ['#071a2c','#102b42','#effbff','#9cc1d9','#64e5de','#213e53',true],
  ['#fff0de','#fffbf5','#392436','#80604c','#b6460c','#ecdfd5',false],
  ['#ffe8f2','#fff9fd','#411531','#845670','#bd1669','#f4dfeb',false],
  ['#231326','#361f30','#fff5e6','#dfb9a4','#ffb662','#4c3040',true],
  ['#130f25','#211b36','#f9f6ff','#bbb2d1','#ff83bb','#362c4b',true]
].map(([bg,card,ink,muted,accent,line,dark])=>({bg,card,ink,muted,accent,line,dark,active:dark?bg:'#ffffff'}));
const row={flexDirection:'row',alignItems:'center'};
const spread={...row,justifyContent:'space-between'};
const center={alignItems:'center',justifyContent:'center'};
const group={borderRadius:14,overflow:'hidden'};
const total=data=>data.games.reduce((sum,g)=>sum+g.length,0);
const count=n=>n+(n===1?' game':' games');
function T({children,c,size=12,b=false,w,align='left'}) {
  return <Text style={{color:c,fontSize:size,fontWeight:b?'bold':'normal',width:w,textAlign:align,numberOfLines:1}}>{children}</Text>;
}
function Masthead({s,p}) {
  const {data,home,system,screen}=s;
  const logo=data.icon?data.icon-1:data.style;
  const library=screen==='library', games=screen==='games';
  const on=home===0;
  return <View style={{height:library?128:94,overflow:'hidden',backgroundColor:'#130f25'}}>
    <Sky theme={data.style}/>
    <View style={{...row,gap:7,position:'absolute',top:13,left:14}}>
      <Icon i={logo} size={24}/>
      <T c="#ffffff" size={16} b>Digamma</T>
    </View>
    {library ? <View style={{position:'absolute',left:14,bottom:12,...row,gap:10}}>
      {!!data.resume && <View style={{...center,width:36,height:36,borderRadius:18,backgroundColor:on?'#ffffff':'#382e51'}}>
        <Symbol id={8} size={19} dark={!on}/>
      </View>}
      <View>
        <T c={on?'#ffffff':'#ede3fc'} size={10} b>{data.resume?'QUICK RESUME':'MY LIBRARY'}</T>
        <T c="#ffffff" size={data.resume?19:18} b w={data.resume?180:225}>{data.resume||'Choose a system'}</T>
      </View>
    </View> : <View style={{position:'absolute',left:14,bottom:10}}>
      <T c="#ffffff" size={games?19:22} w={229} b>{games?systems[system]:'Settings'}</T>
    </View>}
  </View>;
}
function Section({title,value,p}) {
  return <View style={{...spread,height:34,paddingHorizontal:4}}>
    <T c={p.ink} b size={14}>{title}</T><T c={p.muted} size={11}>{value}</T>
  </View>;
}
function Entry({p,on,children,first,h=35}) {
  return <View style={{backgroundColor:on?p.accent:p.card,height:h,justifyContent:'center',paddingHorizontal:10}}>
    {!first && !on && <View style={{position:'absolute',left:40,right:9,top:0,height:.5,backgroundColor:p.line}}/>}
    {children}
  </View>;
}
function Library({s,p}) {
  const {home,data}=s;
  return <View style={{paddingHorizontal:11}}>
    <Section title="Systems" value={count(total(data))} p={p}/>
    <View style={group}>
      {systems.map((name,i)=>{
        const on=home===i+1;
        return <Entry key={name} p={p} on={on} first={!i}>
          <View style={spread}>
            <View style={{...row,gap:8}}>
              <Symbol id={i} size={21} dark={on?!p.dark:p.dark} selected={on}/>
              <T c={on?p.active:p.ink} size={12} b>{name}</T>
            </View>
            <View style={{...row,gap:4}}>
              <T c={on?p.active:p.muted} size={11}>{String(data.games[i].length)}</T>
              <Symbol id={9} size={12} dark={p.dark}/>
            </View>
          </View>
        </Entry>;
      })}
    </View>
    <View style={{...spread,marginTop:10}}>
      {['Settings','Refresh'].map((name,i)=>{
        const on=home===7+i;
        return <View key={name} style={{...row,...center,gap:7,borderRadius:12,width:113,height:36,backgroundColor:on?p.accent:p.card}}>
          <Symbol id={6+i} size={16} dark={on?!p.dark:p.dark}/>
          <T b c={on?p.active:p.ink}>{name}</T>
        </View>;
      })}
    </View>
  </View>;
}
function Games({s,p}) {
  const list=s.data.games[s.system], start=Math.floor(s.row/pageSize)*pageSize;
  if(!list.length) return <View style={{...center,height:285,gap:7}}>
    <Symbol id={s.system} size={44} dark={p.dark}/>
    <T c={p.ink} size={17} b>No games yet</T>
    <T c={p.muted}>{'Add games to roms/'+['GB','GBC','GBA','NES','SNES','Genesis'][s.system]}</T>
    <T c={p.accent} b>Cross to refresh</T>
  </View>;
  return <View style={{paddingHorizontal:11}}>
    <Section title={count(list.length)} value={'Page '+(1+start/pageSize)+' / '+Math.ceil(list.length/pageSize)} p={p}/>
    <View style={group}>
      {list.slice(start,start+pageSize).map((game,i)=>{
        const on=start+i===s.row;
        return <Entry h={47} p={p} on={on} key={start+i} first={!i}>
          <View style={{...row,gap:9}}>
            <Symbol id={on?8:10} size={19} dark={on?!p.dark:p.dark}/>
            <T w={185} c={on?p.active:p.ink} size={13} b>{game}</T>
          </View>
        </Entry>;
      })}
    </View>
  </View>;
}
function Settings({s,p}) {
  return <View style={{paddingHorizontal:11,paddingTop:11,gap:8}}>
    {[[0,1,2],[3,4,5,6,7],[8,9]].map(ids=><View key={ids[0]} style={group}>
      {ids.map((i,j)=>{
        const on=i===s.setting;
        return <Entry key={i} p={p} on={on} h={30} first={!j}>
          <View style={spread}>
            <T c={on?p.active:p.ink} b size={11}>{labels[i]}</T>
            <T w={112} align="right" c={on?p.active:p.muted} size={11}>{s.data.values[i]||'-'}</T>
          </View>
        </Entry>;
      })}
    </View>)}
  </View>;
}
function Icons({s,p}) {
  // Eight unique image slots. 'Match theme' shares its image with a pinned option.
  return <View style={{paddingHorizontal:12,paddingTop:16,gap:9}}>
    <T c={p.ink} size={22} b>App icon</T>
    <T c={p.muted}>Match your theme or pin a favorite.</T>
    {[0,3,6].map(start=><View key={start} style={spread}>
      {[start,start+1,start+2].map(i=>{
        const on=i===s.pin;
        return <View key={i} style={{...center,width:74,height:83,borderRadius:15,gap:4,backgroundColor:on?p.accent:p.card}}>
          <Icon i={i===0?s.data.style:i-1} size={47}/>
          <T size={10} c={on?p.active:p.ink} b>{['Auto','iPhone','Night','Glass','Deep Sea','Gold','Vice Pink','Sunset','Neon'][i]}</T>
          {s.data.icon===i && <View style={{position:'absolute',right:6,top:6,width:6,height:6,borderRadius:3,backgroundColor:on?p.active:p.accent}}/>}
        </View>;
      })}
    </View>)}
    <T c={p.ink} size={15} b>{s.pin?styles[s.pin-1]:'Match theme'}</T>
    <T c={p.muted} size={11}>Launcher updates on app restart.</T>
  </View>;
}
const empty={games:systems.map(()=>[]),style:7,icon:0,resume:'',notice:'',values:[]};
const screens={library:Library,games:Games,settings:Settings,icons:Icons};
const actions={library:'Select',games:'Play',settings:'Change',icons:'Apply'};
function Hints({s,p}) {
  const text=s.data.notice;
  const paged=s.screen==='games'&&s.data.games[s.system].length>pageSize;
  return <View style={{...row,...center,gap:paged?10:17,position:'absolute',bottom:7,left:10,width:236,height:20}}>
    {!text && paged && <T c={p.muted} size={10}>L1 / R1 Page</T>}
    {text?<T w={229} c={p.accent} size={11} align="center">{text}</T>:
      [[ 'X',s.screen==='games'&&!s.data.games[s.system].length?'Refresh':actions[s.screen]],['O',s.screen==='library'?'Close':'Back']].map(([symbol,label])=>
        <View key={label} style={{...row,gap:5}}>
          <View style={{...center,width:15,height:15,borderRadius:8,backgroundColor:p.line}}>
            <T b size={10} c={p.ink}>{symbol}</T>
          </View>
          <T c={p.muted} size={11}>{label}</T>
        </View>)}
  </View>;
}
export default function App() {
  // Wait for the saved theme before mounting images. A speculative set of
  // thumbnails can occupy the SDK's eight slots during the opening frame.
  const [s,set]=useState(null);
  globalThis.padButtons=true;
  globalThis.circleBack=!!s && s.screen!=='library';
  globalThis.onButton=key=>{
    if(key==='paint')return;
    const data=(key==='open'||key==='sync')&&globalThis.inputText ? JSON.parse(globalThis.inputText) : null;
    const [next,command]=navigate(s||initial(data||(globalThis.desktopTest?demo:empty)),key,data);
    globalThis.digammaCommand=command;
    globalThis.circleBack=next.screen!=='library';
    set(next);
  };
  if(!s)return <View/>;
  const p=themes[s.data.style], Screen=screens[s.screen];
  return <View style={{width:256,height:455,backgroundColor:p.bg}}>
    {s.screen!=='icons' && <Masthead s={s} p={p}/>}
    <Screen s={s} p={p}/>
    <Hints s={s} p={p}/>
  </View>;
}
