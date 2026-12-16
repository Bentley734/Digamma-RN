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
export function Symbol({id,size=20,dark=true,selected=false}) {
  return <View style={{width:size,height:size,overflow:'hidden'}}>
    <Image source={strips[Number(dark)+(selected?2:0)][id>>2]} resizeMode="stretch"
      style={{position:'absolute',top:-size*(id%4),left:0,width:size,height:size*4}}/>
  </View>;
}
export function Sky({theme}) {
  return <Image source={skies[[0,0,1,1,2,3,2,3][theme]]} resizeMode="stretch"
    style={{position:'absolute',left:0,bottom:0,width:256,height:128}}/>;
}
