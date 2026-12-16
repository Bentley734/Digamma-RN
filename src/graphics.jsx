// SPDX-License-Identifier: GPL-3.0-or-later
import React from 'react';
import {View, Image} from 'react-native';

const strips=[
  [require('./art/s00.png'),require('./art/s01.png'),require('./art/s02.png')],
  [require('./art/s10.png'),require('./art/s11.png'),require('./art/s12.png')],
  [require('./art/s20.png'),require('./art/s21.png')],
  [require('./art/s30.png'),require('./art/s31.png')]
];
const skies=[require('./art/blue.png'),require('./art/glass.png'),require('./art/gold.png'),require('./art/vice.png')];
const icons = [
  require('../build/icons/0.png'),require('../build/icons/1.png'),
  require('../build/icons/2.png'),require('../build/icons/3.png'),
  require('../build/icons/4.png'),require('../build/icons/5.png'),
  require('../build/icons/6.png'),require('../build/icons/7.png')
];

export function Icon({i,size}) {
  return <Image source={icons[i]} style={{width:size,height:size}}/>;
}

// Let RN's Image acquire and release the preview slot. A fresh URI when
// the player reloads artwork also handles a replaced PNG with the same name.
const skinURI='data:digamma/skin,';
if (globalThis.digammaPreview) {
  const load=globalThis.nativeImage;
  globalThis.nativeImage=(uri,slot)=>uri.startsWith(skinURI)
    ? globalThis.digammaPreview(slot) : load(uri,slot);
}
export function Controller({data}) {
  const uri=globalThis.digammaPreview ? skinURI+data.preview : globalThis.digammaSkins?.[data.skin];
  // Keep the whole SP lid. On a standard shell enlarge the controls by
  // cropping the empty strip of black glass above the lower panel.
  const full=data.shape===1;
  const w=full?48:86, h=full?85:86;
  return <View style={{width:w+4,height:h+4,backgroundColor:'#615a74',borderRadius:6,padding:2}}>
    <View style={{width:w,height:h,borderRadius:4,overflow:'hidden',backgroundColor:'#000000'}}>
      {!!uri && <Image source={{uri}} resizeMode="stretch"
        style={{position:'absolute',left:0,bottom:0,width:w,height:full?h:153}}/>}
    </View>
  </View>;
}
export function Symbol({id,size=20,dark=true,selected=false}) {
  return <View style={{width:size,height:size,overflow:'hidden'}}>
    <Image source={strips[Number(dark)+(selected?2:0)][id>>2]} resizeMode="stretch"
      style={{position:'absolute',top:-size*(id%4),left:0,width:size,height:size*4}}/>
  </View>;
}
export function Sky({theme,header=false}) {
  return <Image source={skies[[0,0,1,1,2,3,2,3][theme]]} resizeMode="stretch"
    style={{position:'absolute',left:0,...(header?{top:-27}:{bottom:0}),width:256,height:128}}/>;
}
