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

export function bindExpressionMaterial(mesh,atlas) {
  const keys=mesh.morphTargetDictionary;
  if(!atlas || !keys || keys.Focus!==0 || keys.Blink!==1 || keys.Kiai!==2 || keys.Flinch!==3)return;
  const mat=mesh.material;
  mat.customProgramCacheKey=()=> 'cem-r03-expression-v1';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.cemAtlas={value:atlas};
    shader.vertexShader='varying vec4 cemPose;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      cemPose=vec4(morphTargetInfluences[0],morphTargetInfluences[1],
                   morphTargetInfluences[2],morphTargetInfluences[3]);
    `);
    shader.fragmentShader=fragment+shader.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 skin=expressiveFace(texture2D(map,vMapUv).rgb,vMapUv);
        diffuseColor.rgb*=skin;`)
      .replace('#include <emissivemap_fragment>','totalEmissiveRadiance*=skin;');
  };
  mesh.userData.cemExpression=true;
}
