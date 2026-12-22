// West coast, mountain foothills and city centre, ending at the Dajia drum procession.
const journeys=[
  ['台中舊火車站','conductor','發條車掌','#58a7b9',116,183,.97,68,'ch2_charger','車掌舉牌就往側面閃，避開驗票衝刺。',['conductor'],['conductor','conductor']],
  ['逢甲夜市','tea','珍珠奶茶砲手','#eca662',96,158,.94,80,'ch2_ranged','珍珠會拖慢腳步，橫移躲過第二發。',['tea','conductor'],['tea','tea']],
  ['高美濕地','egret','風輪白鷺','#c1ede5',121,207,1,64,'ch2_flying','白鷺展翅時留意迎面而來的風刃。',['egret','tea'],['egret','conductor','egret']],
  ['新社花海','cap','菇傘巨人','#e68a65',164,138,1.12,84,'ch2_heavy_melee','菇傘縮起就拉開距離，避開孢子震波。',['cap','tea'],['cap','egret','conductor']],
  ['臺中國家歌劇院','mask','回聲假面','#a2c2fc',136,167,1,70,'ch2_ranged','避開第一道音波後，繼續橫移躲過迴響。',['mask','egret'],['mask','tea','cap']],
  ['大甲鎮瀾宮','marshal','金鼓神將','#f4ae4b',940,191,1.26,58,'tc_marshal','半血後會敲響戰鼓，趁蓄力時退出鼓陣。',['marshal']]
];
export const TAICHUNG=journeys.map(([nameZh,key,nameEn,color,maxHp,speed,scale,attackCooldown,aiType,introText,...groups],index)=>{
  const id='ch4_stage0'+(index+1),foeId='tc_'+key;
  return {id,index,nameZh,nameEn,code:'4-'+(index+1),stageTitle:nameZh,introText,thumb:'arenas/'+id+'.webp',
    isBoss:key==='marshal',
    foe:{id:foeId,name:nameEn,color,maxHp,speed,scale,attackCooldown,aiType,bodyHeight:Math.round(scale*144),assetRef:'taichung/'+foeId},
    waves:groups.map(keys=>({label:[...new Set(keys)].map(k=>journeys.find(j=>j[1]===k)[2]).join('、'),
      enemies:keys.map(k=>['tc_'+k,1])}))};
});
export const countyFoes=Object.fromEntries(TAICHUNG.map(s=>[s.foe.id,s.foe]));
export function taichungMoves(strike){
  function melee(t,dmg,range,custom={}){
    return strike(t,t+27,dmg,[-10,range,45,0,129],{push:210,telegraph:t,stop:4,...custom});
  }
  function volley(kind,t,dmg,speed,twice=false){
    const bullet={kind,pulse:0,offset:34,height:62,depth:37,radius:22,speed,life:72,damage:dmg};
    return strike(t,t+(twice?39:25),dmg,[0,0,0,0,0],{telegraph:t,telegraphKind:'laser',cooldown:145,
      slow:kind==='pearl'?54:0,...(twice?{windows:[[t,t+3],[t+13,t+16]],
        projectiles:[bullet,{...bullet,pulse:1,height:42,speed:speed+80}]}:{projectile:bullet})});
  }
  return {
    tc_conductor:{Attack1:melee(11,12,108,{drive:140}),skill1:melee(21,19,153,{drive:466,push:360,cooldown:147,vfxKind:'punchTicket'})},
    tc_tea:{Attack1:volley('pearl',14,12,372),skill1:volley('pearl',21,11,417,true)},
    tc_egret:{Attack1:melee(13,15,150,{drive:356,lift:163}),skill1:volley('wing',18,18,521)},
    tc_cap:{Attack1:melee(17,18,138,{push:290}),skill1:melee(29,24,162,{box:[-142,162,70,0,107],armor:true,lift:310,down:true,cooldown:185,vfxKind:'spores'})},
    tc_mask:{Attack1:volley('echo',13,13,476),skill1:volley('echo',24,14,385,true)},
    tc_marshal:{Attack1:melee(13,17,132,{drive:214}),skill1:melee(21,13,177,{windows:[[21,24],[32,35]],push:259,drive:364,cooldown:160,vfxKind:'baton'}),
      skill2:volley('drum',24,21,486),awaken:melee(42,33,217,{box:[-217,217,82,0,153],armor:true,cooldown:322,lift:361,down:true,push:385,vfxKind:'festival'})}
  };
}
