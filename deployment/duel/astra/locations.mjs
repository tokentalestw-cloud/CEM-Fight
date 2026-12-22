// Name, overhead eye, focus, combat orbit bias, paving tint.
export const locations={
  lawn:['清華大草坪',[12,16,14],[0,4,-10],.03,0xfff2dc],
  cafeteria:['清華小吃部',[-11,12,13],[0,2,-8],.02,0xffdebf],
  library:['清華圖書館',[11,15,14],[0,4,-9],.04,0xfff7eb],
  plum:['清大梅園',[-9,13,12],[0,2.83,-10],-.02,0xf8e5e2],
  materials:['清大材料館',[11,12,13],[0,3.5,-9],.08,0xb3c6d3],
  delta:['台達館',[-13,14,11],[0,3.7,-9],-.04,0xc4d2d6],
  ch2_stage01:['新竹迎曦門',[11.43,19.36,11.28],[0,4.02,-8.5],-.04,0xffffff],
  ch2_stage02:['南寮港灣',[-14,13,13],[1,3,-9],.19,0xb49c89],
  ch2_stage03:['客家山城',[10,12,13],[0,3,-9],.03,0xe2c5a1],
  ch2_stage04:['神木禁地',[-12,15,13],[0,4.24,-10],-.03,0x9baf93],
  ch2_stage05:['晶核工廠',[13,14,13],[0,3.5,-9],.06,0x96b2ce],
  ch2_stage06:['晶核決戰',[-10,13,13],[0,3.7,-9],-.04,0x747699]
};
import {MIAOLI} from '../training/miaoli.mjs';
for(const [i,s] of MIAOLI.entries()){
  locations[s.id]=[s.nameZh,[-10,11,11],[4,2,-5],.03,[0xbfa483,0xf6c397,0xe4d5ad,0xf7c995,0xabb9b5,0xe0ccb5][i]];
}
import {TAICHUNG} from '../training/taichung.mjs';
for(const s of TAICHUNG)locations[s.id]=[s.nameZh,[-10,12,13],[4,2,-5],.03,0xffffff];
