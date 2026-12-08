// Combat Engine 3.0 — WebGL Arbitrary-Quad Direct-Atlas SpriteBatch (zero per-frame allocations)
const vertex = `
attribute vec2 position;
attribute vec2 uv;
attribute vec2 style;
attribute vec3 tint;
uniform vec2 viewport;
varying vec2 tex;
varying vec2 tone;
varying vec3 vTint;
void main(){
  gl_Position = vec4(position / viewport * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  tex = uv;
  tone = style;
  vTint = tint;
}`;

const fragment = `
precision mediump float;
varying vec2 tex;
varying vec2 tone;
varying vec3 vTint;
uniform sampler2D image;
void main(){
  vec4 pixel = texture2D(image, tex);
  vec3 tinted = pixel.rgb * vTint;
  vec3 lit = mix(tinted, vec3(pixel.a), tone.y);
  gl_FragColor = vec4(min(lit, vec3(pixel.a)), pixel.a) * tone.x;
}`;

const MAX_QUADS_PER_FLUSH = 192;
const FLOATS_PER_VERT = 9; // x, y, u, v, opacity, flash, r, g, b
const MAX_CACHED_TEXTURES = 24;

export class SpriteBatch {
  constructor(canvas, {force = false} = {}) {
    this.canvas = canvas;
    this.force = force;
    canvas.addEventListener("webglcontextlost", e => {
      e.preventDefault();
      this.ready = false;
    });
    canvas.addEventListener("webglcontextrestored", () => this.initialize());
    this.initialize();
  }

  initialize() {
    this.ready = false;
    const gl = this.canvas.getContext("webgl", {alpha: true, antialias: false, premultipliedAlpha: true});
    if (!gl) return;
    const driver = gl.getExtension("WEBGL_debug_renderer_info");
    if (!this.force && driver && /swiftshader|llvmpipe|software rasterizer/i.test(gl.getParameter(driver.UNMASKED_RENDERER_WEBGL))) {
      return;
    }
    this.gl = gl;
    const compile = (type, source) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      return shader;
    };
    const vert = compile(gl.VERTEX_SHADER, vertex);
    const frag = compile(gl.FRAGMENT_SHADER, fragment);
    const program = gl.createProgram();
    gl.attachShader(program, vert);
    gl.attachShader(program, frag);
    gl.linkProgram(program);
    gl.deleteShader(vert);
    gl.deleteShader(frag);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    this.maxTexSize = gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048;
    this.buffer = gl.createBuffer();
    this.program = program;
    this.posLoc = gl.getAttribLocation(program, "position");
    this.uvLoc = gl.getAttribLocation(program, "uv");
    this.styleLoc = gl.getAttribLocation(program, "style");
    this.tintLoc = gl.getAttribLocation(program, "tint");
    this.viewport = gl.getUniformLocation(program, "viewport");
    this.geometry = new Float32Array(MAX_QUADS_PER_FLUSH * 6 * FLOATS_PER_VERT);
    this.textures = [];
    this.entries = new Map();
    this.ready = true;
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  }

  clearAtlas() {
    if (!this.ready) return;
    if (this.textures.length <= MAX_CACHED_TEXTURES) return;
    while (this.textures.length > 10) {
      const oldest = this.textures.shift();
      this.gl.deleteTexture(oldest.texture);
      this.entries.delete(oldest.image);
    }
  }

  entry(image) {
    if (!image?.complete || !image.naturalWidth || !image.naturalHeight) return null;
    let result = this.entries.get(image);
    if (result) {
      if(image.rigRevision!==undefined&&result.rigRevision!==image.rigRevision){
        const gl=this.gl;
        gl.bindTexture(gl.TEXTURE_2D,result.texture);
        try{
          gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,image);
        }catch{
          return null;
        }
        if(gl.getError()!==gl.NO_ERROR)return null;
        result.rigRevision=image.rigRevision;
      }
      return result;
    }

    const gl = this.gl;
    const w = image.naturalWidth;
    const h = image.naturalHeight;
    if (w > this.maxTexSize || h > this.maxTexSize) return null;

    if (this.textures.length >= MAX_CACHED_TEXTURES) {
      const oldest = this.textures.shift();
      gl.deleteTexture(oldest.texture);
      this.entries.delete(oldest.image);
    }

    // Drain any prior GL error before uploading direct NPOT texture
    while (gl.getError() !== gl.NO_ERROR) { /* drain */ }

    const texture = gl.createTexture();
    if (!texture) return null;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    try {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    } catch {
      gl.deleteTexture(texture);
      this.ready = false;
      return null;
    }
    if (gl.getError() !== gl.NO_ERROR) {
      gl.deleteTexture(texture);
      this.ready = false;
      return null;
    }

    result = {image, texture, rigRevision:image.rigRevision, w, h, invW: 1 / w, invH: 1 / h};
    this.textures.push(result);
    this.entries.set(image, result);
    return result;
  }

  draw(commands) {
    if (!this.ready) return false;
    const gl = this.gl, canvas = this.canvas;
    if (gl.isContextLost()) {
      this.ready = false;
      return false;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.batches = 0;
    if (commands.length === 0) return true;

    for (let i = 0; i < commands.length; i++) {
      if (!this.entry(commands[i].image)) return false;
    }

    gl.useProgram(this.program);
    gl.uniform2f(this.viewport, canvas.width, canvas.height);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    const stride = FLOATS_PER_VERT * 4;
    gl.enableVertexAttribArray(this.posLoc);
    gl.vertexAttribPointer(this.posLoc, 2, gl.FLOAT, false, stride, 0);
    gl.enableVertexAttribArray(this.uvLoc);
    gl.vertexAttribPointer(this.uvLoc, 2, gl.FLOAT, false, stride, 8);
    gl.enableVertexAttribArray(this.styleLoc);
    gl.vertexAttribPointer(this.styleLoc, 2, gl.FLOAT, false, stride, 16);
    gl.enableVertexAttribArray(this.tintLoc);
    gl.vertexAttribPointer(this.tintLoc, 3, gl.FLOAT, false, stride, 24);

    let vertCount = 0;
    let currentTex = null;

    const flush = () => {
      if (!vertCount) return;
      gl.bindTexture(gl.TEXTURE_2D, currentTex);
      gl.bufferData(gl.ARRAY_BUFFER, this.geometry.subarray(0, vertCount * FLOATS_PER_VERT), gl.STREAM_DRAW);
      gl.drawArrays(gl.TRIANGLES, 0, vertCount);
      vertCount = 0;
      this.batches++;
    };

    const emitVert = (x, y, u, v, opacity, flash, tr, tg, tb) => {
      const o = vertCount * FLOATS_PER_VERT;
      vertCount++;
      const g = this.geometry;
      g[o] = x; g[o + 1] = y;
      g[o + 2] = u; g[o + 3] = v;
      g[o + 4] = opacity; g[o + 5] = flash;
      g[o + 6] = tr; g[o + 7] = tg; g[o + 8] = tb;
    };

    for (let i = 0; i < commands.length; i++) {
      const c = commands[i];
      const e = this.entries.get(c.image);
      if (currentTex !== e.texture || vertCount >= (MAX_QUADS_PER_FLUSH - 1) * 6) {
        flush();
      }
      currentTex = e.texture;

      const sr = c.srcRect;
      const sx = sr ? sr.x : 0;
      const sy = sr ? sr.y : 0;
      const sw = sr ? sr.w : e.w;
      const sh = sr ? sr.h : e.h;
      const u0 = (sx + 0.5) * e.invW;
      const u1 = (sx + sw - 0.5) * e.invW;
      const v0 = (sy + 0.5) * e.invH;
      const v1 = (sy + sh - 0.5) * e.invH;

      const op = c.opacity ?? 1;
      const fl = c.flash ?? 0;
      const t = c.tint;
      const tr = t ? t[0] : 0.96;
      const tg = t ? t[1] : 1.00;
      const tb = t ? t[2] : 1.04;

      if (c.quad) {
        const q = c.quad;
        emitVert(q[0], q[1], u0, v0, op, fl, tr, tg, tb);
        emitVert(q[2], q[3], u1, v0, op, fl, tr, tg, tb);
        emitVert(q[4], q[5], u0, v1, op, fl, tr, tg, tb);
        emitVert(q[2], q[3], u1, v0, op, fl, tr, tg, tb);
        emitVert(q[4], q[5], u0, v1, op, fl, tr, tg, tb);
        emitVert(q[6], q[7], u1, v1, op, fl, tr, tg, tb);
      } else {
        emitVert(c.x, c.y, u0, v0, op, fl, tr, tg, tb);
        emitVert(c.right, c.y, u1, v0, op, fl, tr, tg, tb);
        emitVert(c.x, c.bottom, u0, v1, op, fl, tr, tg, tb);
        emitVert(c.right, c.y, u1, v0, op, fl, tr, tg, tb);
        emitVert(c.x, c.bottom, u0, v1, op, fl, tr, tg, tb);
        emitVert(c.right, c.bottom, u1, v1, op, fl, tr, tg, tb);
      }
    }
    flush();
    return true;
  }
}
