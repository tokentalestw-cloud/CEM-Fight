// Chapter 3. Enemy IDs also select the matching miniatures and fallback renders.
function foe(id,name,color,maxHp,speed,scale,attackCooldown,aiType){
  return {id,name,color,maxHp,speed,scale,attackCooldown,aiType,bodyHeight:Math.round(144*scale),assetRef:'miaoli/'+id};
}
export const locals=Object.fromEntries([
  foe('ml_sail','風帆寄居蟹','#ff9468',84,174,.85,72,'ch2_charger'),
  foe('ml_bloom','桂花燈靈','#ffcd68',74,147,.89,89,'ch2_ranged'),
  foe('ml_berry','草莓跳跳怪','#ff6381',102,182,.91,69,'ch2_charger'),
  foe('ml_lion','樟木獅將','#cd9354',145,134,1.06,85,'ch2_heavy_melee'),
  foe('ml_train','山線蒸汽號','#81caca',170,143,1.08,84,'ch2_charger'),
  foe('ml_cat','桐雪石虎王','#ffb85a',760,208,1.26,54,'ml_cat')
].map(f=>[f.id,f]));

export function localMoves(strike){
  const slam=(start,dmg,reach,power,details={})=>strike(start,start+26,dmg,[-12,reach,44,0,112],
    {push:power,telegraph:start,stop:4,...details});
  function shot(kind,start,dmg,speed,details={}){
    return strike(start,start+28,dmg,[0,0,0,0,0],{
      telegraph:start,telegraphKind:'laser',cooldown:130,
      projectile:{pulse:0,kind,offset:36,height:54,depth:35,radius:21,speed,life:66,damage:dmg},...details});
  }
  return {
    ml_sail:{Attack1:slam(10,10,106,210),skill1:slam(18,15,123,315,{drive:368,cooldown:133,vfxKind:'surf'})},
    ml_bloom:{Attack1:shot('osmanthus',16,10,380),skill1:shot('osmanthus',25,15,448,{slow:65})},
    ml_berry:{Attack1:slam(11,12,101,146,{drive:175}),skill1:shot('berry',17,16,392,{slow:75})},
    ml_lion:{Attack1:slam(16,16,130,260),skill1:slam(29,23,184,270,{lift:295,armor:true,down:true,cooldown:166,vfxKind:'carve'})},
    ml_train:{Attack1:slam(17,16,133,325),skill1:slam(24,22,145,385,{armor:true,drive:520,down:true,cooldown:152,vfxKind:'steam'})},
    ml_cat:{
      Attack1:slam(12,15,128,183,{drive:210}),
      skill1:slam(19,14,164,245,{drive:440,cooldown:136,windows:[[19,22],[30,33]],vfxKind:'claw'}),
      skill2:shot('tung',23,19,470,{cooldown:158}),
      awaken:slam(36,29,205,380,{box:[-205,205,75,0,144],lift:348,cooldown:312,armor:true,down:true,vfxKind:'snow'})
    }
  };
}
const stops=[
  ['竹南龍鳳漁港','風帆寄居蟹','退潮後，寄居蟹背起風帆。側移避開衝浪。',[['sail'],['sail','sail']]],
  ['南庄桂花巷','桂花燈靈','石階飄起桂花香，小心燈靈射出的花簇。',[['bloom','sail'],['bloom','bloom']]],
  ['大湖草莓園','草莓跳跳怪','避開黏人的果實，先解決遠處的燈靈。',[['berry','berry'],['berry','bloom','sail']]],
  ['三義木雕街','樟木獅將','木獅準備震地時，往巷道兩側撤開。',[['lion','berry'],['lion','lion']]],
  ['勝興車站','山線蒸汽號','蒸汽號全速進站，避開車頭正面。',[['train','bloom'],['train','sail','lion']]],
  ['龍騰斷橋','桐雪石虎王','斷橋桐雪紛飛，石虎王半血後會震落桐花。',[['cat']]]];
export const MIAOLI=stops.map(([nameZh,nameEn,introText,waves],index)=>{
  const id='ch3_stage0'+(index+1);
  return {id,index,code:'3-'+(index+1),nameZh,nameEn,stageTitle:nameZh,thumb:'miaoli/'+id+'.webp',introText,
    isBoss:index===5,waves:waves.map(group=>({label:group.map(k=>locals['ml_'+k].name).join('、'),
      enemies:group.map(k=>['ml_'+k,1])}))};
});
