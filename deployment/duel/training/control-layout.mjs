const defaults={stickSide:1,stickLift:2.5,stickSize:100,buttonSide:2,buttonLift:3,buttonSize:100,opacity:100};
const limits={stickSide:[1,14],stickLift:[2.5,16],stickSize:[80,120],
  buttonSide:[2,15],buttonLift:[3,16],buttonSize:[80,118],opacity:[40,100]};
const variables={stickSide:"--cem-stick-left",stickLift:"--cem-stick-bottom",stickSize:"--cem-stick-size",
  buttonSide:"--cem-action-right",buttonLift:"--cem-action-bottom",buttonSize:"--cem-action-size",opacity:"--touch-opacity"};

export function configureTouchLayout(root,form=null){
  const state={...defaults};
  try{
    const saved=JSON.parse(localStorage.getItem("cem.touch.layout"))??{};
    for(const key of Object.keys(defaults)){
      if(Number.isFinite(saved[key]))state[key]=Math.max(limits[key][0],Math.min(limits[key][1],saved[key]));
    }
    if(!Object.hasOwn(saved,"opacity")){
      const old=localStorage.getItem("cem.alpha.opacity");
      if(old!==null&&Number.isFinite(+old))state.opacity=Math.max(40,Math.min(100,+old));
    }
  }catch{}
  function apply(){
    for(const [key,css] of Object.entries(variables)){
      root.style.setProperty(css,key.endsWith("Size")||key==="opacity"?state[key]/100:state[key]+"%");
    }
    window.dispatchEvent(new Event("cem-control-layout"));
  }
  for(const input of form?.querySelectorAll("[data-touch-setting]")??[]){
    const key=input.dataset.touchSetting;
    if(!Object.hasOwn(defaults,key))continue;
    input.value=state[key];
    input.addEventListener("input",()=>{state[key]=+input.value;apply();});
    input.addEventListener("change",()=>{
      try{localStorage.setItem("cem.touch.layout",JSON.stringify(state));}catch{}
      input.blur();
    });
  }
  apply();
}
