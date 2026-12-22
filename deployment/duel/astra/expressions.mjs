// R03 portrait. The four shape keys are authored in tools/blender/expressions.py.
// The clock is simulation time in matches and presentation time on the roster.
const saturate = n => Math.max(0, Math.min(n, 1));
function ease(n) {
  const x = saturate(n);
  return x*x*(3-2*x);
}
export function expression(weights, fighter, time, pose) {
  const {state='',age=0,slot=0,move}=fighter;
  const victory=state==='Victory', guard=state.startsWith('Guard') && state!=='GuardBreak';
  const down=fighter.hp===0 || state==='Defeat' || state==='Knockdown';
  const hurt=!guard && /Hit|Launch|Knockback|GuardBreak/.test(state);
  const relaxed=victory || (fighter.showcase && state==='Idle');
  const flinch=down?1:state==='GetUp'?1-ease(age/10):hurt?1-ease((age-4)/11):0;
  const cry=move && !hurt && !guard && !down && !victory
    ? ease((age-move.start+3)/4)*(1-ease((age-move.activeEnd)/Math.max(1,Math.min(8,move.end-move.activeEnd)))) : 0;
  // Keep a face at rest on the roster, except during the attack preview.
  const focus=relaxed?0:(1-flinch)*(1-cry);
  const phase=(time+slot*.74)%7.1;
  const since=phase>=5.34?phase-5.34:phase-1.84;
  const blink=(!move && !hurt && !guard && !pose.jump && !flinch)
    ? ease(since/.06)*(1-ease((since-.085)/.089)) : 0;
  weights[0]=focus;
  weights[1]=blink;
  weights[2]=cry;
  weights[3]=flinch;
}

// Both textures are sRGB. The shader blends in linear space and reuses
// the result for the soft fill light. The original face remains around
// the nose, temples, chin and hairline, so the silhouette never flickers.
const fragment = `
uniform sampler2D cemAtlas;
varying vec4 cemPose;
vec3 expressiveFace(vec3 base,vec2 uv) {
  vec2 p=uv*1254.0-vec2(626.,536.);
  if(abs(p.x)>264. || p.y< -153. || p.y>410.) return base;
  vec2 eye=vec2(abs(p.x)-131.,p.y+36.);
  float eyes=1.-smoothstep(.69,1.,length(eye/vec2(134.,113.)));
  float lips=1.-smoothstep(.69,1.,length((p-vec2(2.,290.))/vec2(185.,121.)));
  float face=max(eyes,lips);
  if(face<=0.)return base;
  vec2 size=vec2(1254.);
  vec3 rgb=base;
  if(cemPose.x>0.){
    vec2 focus=vec2(315.,294.)+p*vec2(.533,.551);
    rgb+=(texture2D(cemAtlas,focus/size).rgb-base)*face*cemPose.x;
  }
  if(cemPose.z>0.){
    vec2 shout=vec2(942.,293.)+p*vec2(.528,.59);
    rgb+=(texture2D(cemAtlas,shout/size).rgb-base)*face*cemPose.z;
  }
  if(cemPose.w>0.){
    vec2 wince=vec2(315.,934.)+p*vec2(.53,.50);
    rgb+=(texture2D(cemAtlas,wince/size).rgb-base)*face*cemPose.w;
  }
  if(cemPose.y>0.){
    vec2 lids=vec2(942.,938.)+p*vec2(.52,.54);
    float mask=1.-smoothstep(.66,1.,length(vec2(eye.x,p.y-2.)/vec2(111.,61.)));
    float shut=smoothstep(-.21,.22,cemPose.y*1.5-.75-p.y/67.);
    rgb=mix(rgb,texture2D(cemAtlas,lids/size).rgb,mask*shut*min(1.,cemPose.y*3.));
  }
  return rgb;
}
`;

// Per-tile landmarks in pixels. Only the lids and oral cavity come from
// the action sheet. Brows and jaw move with the Blender shape keys.
const landmarks={
  fu:[0,226,204,320,226,210,342], sheng:[1,222,198,312,222,205,335],
  qi:[3,226,188,305,226,196,331], xuan:[4,223,190,307,223,200,329],
  chi:[5,226,190,305,224,199,330], min:[6,225,186,310,226,192,328],
  wei:[7,215,194,314,217,202,331], yun:[8,224,194,312,224,203,334]
};
const castFragment=`
uniform sampler2D cemAtlas;
uniform vec4 cemRest;
uniform vec4 cemAction;
varying vec4 cemPose;
vec3 expressiveFace(vec3 base,vec2 uv) {
  // The swept locks use the crown strip at the top of the drawing.
  // Compress the brightest highlights so a rim light cannot bleach a lock.
  if(uv.y<.14)return base/(1.+3.8*max(base.r,max(base.g,base.b)));
  vec2 p=uv*418.-cemRest.xy;
  if(abs(p.x)>98. || p.y< -60. || p.y>177.)return base;
  vec2 eye=vec2(abs(p.x)-57.,p.y);
  float eyes=1.-smoothstep(.68,1.,length(eye/vec2(47.,32.)));
  vec2 lips=vec2(p.x,p.y-cemRest.z);
  float mouth=1.-smoothstep(.74,1.,length(lips/vec2(82.,50.)));
  vec3 rgb=base;
  float shut=max(cemPose.y,cemPose.w);
  if(eyes*shut>0.){
    vec3 blink=texture2D(cemAtlas,(cemAction.xy+p)/1254.).rgb;
    float t=smoothstep(-.18,.18,shut*1.2-.58-eye.y*.019);
    rgb=mix(rgb,blink,eyes*t*min(1.,shut*3.));
  }
  if(mouth>0.){
    // Narrow the smile during focus and bring the corners down on impact.
    float tense=cemPose.x+cemPose.w;
    vec2 lipUV=uv+vec2(0.,(lips.y*.42-abs(lips.x)*.13)*tense)/418.;
    vec3 pressed=texture2D(map,lipUV).rgb;
    vec3 cry=texture2D(cemAtlas,(cemAction.zw+lips*vec2(.92,1.46))/1254.).rgb;
    rgb=mix(rgb,mix(pressed,cry,cemPose.z),mouth);
  }
  return rgb;
}
`;

export function bindExpressionMaterial(mesh,atlas,id='xiang') {
  const keys=mesh.morphTargetDictionary;
  if(!atlas || !keys || keys.Focus!==0 || keys.Blink!==1 || keys.Kiai!==2 || keys.Flinch!==3)return;
  const mat=mesh.material;
  const tile=landmarks[id];
  mat.customProgramCacheKey=()=>tile?'cem-cast-expression-v1':'cem-r03-expression-v1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.cemAtlas={value:atlas};
    if(tile){
      const [n,x,y,mouth,u,v,cry]=tile;
      const left=n%3*418, top=Math.floor(n/3)*418;
      shader.uniforms.cemRest={value:[x,y,mouth-y,0]};
      shader.uniforms.cemAction={value:[left+u,top+v,left+u,top+cry]};
    }
    shader.vertexShader='varying vec4 cemPose;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      cemPose=vec4(morphTargetInfluences[0],morphTargetInfluences[1],
                   morphTargetInfluences[2],morphTargetInfluences[3]);
    `);
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_pars_fragment>','#include <map_pars_fragment>\n'+(tile?castFragment:fragment))
      .replace('#include <map_fragment>',`
        vec3 skin=expressiveFace(texture2D(map,vMapUv).rgb,vMapUv);
        diffuseColor.rgb*=skin;`)
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=skin;');
  };
  mesh.userData.cemExpression=true;
}
