// One WebGL draw per consecutive atlas page; commands retain painter order.
const vertex=`
attribute vec2 position;
attribute vec2 uv;
attribute vec2 style;
uniform vec2 viewport;
varying vec2 tex;
varying vec2 tone;
void main(){
  gl_Position=vec4(position/viewport*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
  tex=uv;
  tone=style;
}`;
const fragment=`
precision mediump float;
varying vec2 tex;
varying vec2 tone;
uniform sampler2D image;
void main(){
  vec4 pixel=texture2D(image,tex);
  vec3 lit=mix(pixel.rgb*vec3(.92,1.02,1.08),vec3(pixel.a),tone.y);
  gl_FragColor=vec4(min(lit,vec3(pixel.a)),pixel.a)*tone.x;
}`;

export class SpriteBatch {
  constructor(canvas,{force=false}={}){
    this.canvas=canvas;this.force=force;
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();this.ready=false;});
    canvas.addEventListener("webglcontextrestored",()=>this.initialize());
    this.initialize();
  }
  initialize(){
    this.ready=false;
    const gl=this.canvas.getContext("webgl",{alpha:true,antialias:false,premultipliedAlpha:true});
    if(!gl)return;
    const driver=gl.getExtension("WEBGL_debug_renderer_info");
    if(!this.force&&driver&&/swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(driver.UNMASKED_RENDERER_WEBGL)))return;
    this.gl=gl;
    const compile=(type,source)=>{
      const shader=gl.createShader(type);
      gl.shaderSource(shader,source);gl.compileShader(shader);
      return shader;
    };
    const vert=compile(gl.VERTEX_SHADER,vertex),frag=compile(gl.FRAGMENT_SHADER,fragment);
    const program=gl.createProgram();
    gl.attachShader(program,vert);gl.attachShader(program,frag);gl.linkProgram(program);
    gl.deleteShader(vert);gl.deleteShader(frag);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))return;
    this.size=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
    this.buffer=gl.createBuffer();this.program=program;
    this.locations=["position","uv","style"].map(name=>gl.getAttribLocation(program,name));
    this.viewport=gl.getUniformLocation(program,"viewport");
    this.geometry=new Float32Array(16*6*6);
    this.pages=[];this.entries=new WeakMap();this.ready=true;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  }
  clearAtlas(){
    if(!this.ready)return;
    for(const page of this.pages)this.gl.deleteTexture(page.texture);
    this.pages.length=0;this.entries=new WeakMap();
  }
  entry(image){
    let result=this.entries.get(image);
    if(result)return result;
    const gl=this.gl,w=image.naturalWidth,h=image.naturalHeight,size=this.size;
    if(w+2>size||h+2>size)return null;
    for(let i=0;i<=this.pages.length;i++){
      let page=this.pages[i];
      if(!page){
        if(i===4)return null;
        const texture=gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D,texture);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
        page={texture,x:1,y:1,row:0};this.pages.push(page);
      }
      if(page.x+w+1>size){page.x=1;page.y+=page.row;page.row=0;}
      if(page.y+h+1>size)continue;
      const {x,y,texture}=page;
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,image);
      page.x+=w+2;page.row=Math.max(page.row,h+2);
      result={texture,u0:(x+.5)/size,u1:(x+w-.5)/size,v0:(y+.5)/size,v1:(y+h-.5)/size};
      this.entries.set(image,result);
      return result;
    }
    return null;
  }
  draw(commands){
    if(!this.ready)return false;
    const gl=this.gl,canvas=this.canvas,entries=commands.map(c=>this.entry(c.image));
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
    this.batches=0;
    if(entries.some(entry=>!entry))return false;
    gl.useProgram(this.program);
    gl.uniform2f(this.viewport,canvas.width,canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
    this.locations.forEach((location,i)=>{
      gl.enableVertexAttribArray(location);gl.vertexAttribPointer(location,2,gl.FLOAT,false,24,i*8);
    });
    let count=0,texture=null;
    const flush=()=>{
      if(!count)return;
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.bufferData(gl.ARRAY_BUFFER,this.geometry.subarray(0,count*6),gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES,0,count);
      count=0;this.batches++;
    };
    const point=(x,y,u,v,c)=>{
      const offset=count++*6;
      this.geometry[offset]=x;this.geometry[offset+1]=y;this.geometry[offset+2]=u;
      this.geometry[offset+3]=v;this.geometry[offset+4]=c.opacity;this.geometry[offset+5]=c.flash;
    };
    commands.forEach((c,i)=>{
      const e=entries[i];
      if(texture!==e.texture||count>=96)flush();
      texture=e.texture;
      point(c.x,c.y,e.u0,e.v0,c);point(c.right,c.y,e.u1,e.v0,c);point(c.x,c.bottom,e.u0,e.v1,c);
      point(c.right,c.y,e.u1,e.v0,c);point(c.x,c.bottom,e.u0,e.v1,c);point(c.right,c.bottom,e.u1,e.v1,c);
    });
    flush();
    return true;
  }
}
