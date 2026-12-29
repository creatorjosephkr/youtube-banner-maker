import type { BasicAdjustments } from '../types/editor';
import { clamp } from './color';

const VERT_SRC = `
attribute vec2 a_pos;
attribute vec2 a_uv;
varying vec2 v_uv;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
  v_uv = a_uv;
}
`;

const ADJUST_FRAG_SRC = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_image;
uniform sampler2D u_lut;
uniform vec2 u_resolution;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_saturation;
uniform mat3 u_hueMatrix;
uniform float u_hasHue;
uniform float u_tempShift;
uniform float u_hasLut;
uniform float u_vignette;

void main() {
  vec4 c = texture2D(u_image, v_uv);
  vec3 rgb = c.rgb;

  if (u_brightness != 1.0) {
    rgb = clamp(rgb * u_brightness, 0.0, 1.0);
  }
  if (u_contrast != 1.0) {
    rgb = clamp(rgb * u_contrast + 0.5 * (1.0 - u_contrast), 0.0, 1.0);
  }
  if (u_saturation != 1.0) {
    float gray = dot(rgb, vec3(0.2126, 0.7152, 0.0722));
    rgb = clamp(vec3(gray) + (rgb - vec3(gray)) * u_saturation, 0.0, 1.0);
  }
  if (u_hasHue > 0.5) {
    rgb = clamp(u_hueMatrix * rgb, 0.0, 1.0);
  }
  if (u_tempShift != 0.0) {
    rgb.r = clamp(rgb.r + u_tempShift, 0.0, 1.0);
    rgb.b = clamp(rgb.b - u_tempShift, 0.0, 1.0);
  }
  if (u_hasLut > 0.5) {
    float ri = (floor(rgb.r * 255.0 + 0.5) + 0.5) / 256.0;
    float gi = (floor(rgb.g * 255.0 + 0.5) + 0.5) / 256.0;
    float bi = (floor(rgb.b * 255.0 + 0.5) + 0.5) / 256.0;
    rgb.r = texture2D(u_lut, vec2(ri, 0.5)).r;
    rgb.g = texture2D(u_lut, vec2(gi, 0.5)).g;
    rgb.b = texture2D(u_lut, vec2(bi, 0.5)).b;
  }
  if (u_vignette > 0.0) {
    float dist = length((v_uv - 0.5) * u_resolution);
    float innerR = min(u_resolution.x, u_resolution.y) * 0.25;
    float outerR = max(u_resolution.x, u_resolution.y) * 0.72;
    float t = clamp((dist - innerR) / max(1.0, outerR - innerR), 0.0, 1.0);
    rgb *= (1.0 - t * u_vignette);
  }

  gl_FragColor = vec4(rgb, c.a);
}
`;

const BLUR_FRAG_SRC = `
precision highp float;
varying vec2 v_uv;
uniform sampler2D u_image;
uniform vec2 u_dir;
uniform float u_sigma;

void main() {
  float sigma = max(0.5, u_sigma);
  float stepPx = max(1.0, sigma * 0.18);
  float invTwoSigma2 = 0.5 / (sigma * sigma);
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (int i = -16; i <= 16; i++) {
    float fi = float(i) * stepPx;
    float w = exp(-(fi * fi) * invTwoSigma2);
    vec2 uv = clamp(v_uv + u_dir * fi, vec2(0.0), vec2(1.0));
    acc += texture2D(u_image, uv) * w;
    wsum += w;
  }
  gl_FragColor = acc / max(wsum, 0.0001);
}
`;

interface CachedSourceTex {
  source: HTMLImageElement | HTMLCanvasElement;
  tex: WebGLTexture;
  w: number;
  h: number;
}

interface GLState {
  canvas: HTMLCanvasElement;
  gl: WebGLRenderingContext;
  adjustProg: WebGLProgram;
  blurProg: WebGLProgram;
  vbo: WebGLBuffer;
  lutTex: WebGLTexture;
  lutData: Uint8Array;
  fboA: WebGLFramebuffer;
  texA: WebGLTexture;
  fboB: WebGLFramebuffer;
  texB: WebGLTexture;
  fboW: number;
  fboH: number;
  sourceCache: CachedSourceTex[];
  adjLocs: {
    pos: number;
    uv: number;
    image: WebGLUniformLocation | null;
    lut: WebGLUniformLocation | null;
    resolution: WebGLUniformLocation | null;
    brightness: WebGLUniformLocation | null;
    contrast: WebGLUniformLocation | null;
    saturation: WebGLUniformLocation | null;
    hueMatrix: WebGLUniformLocation | null;
    hasHue: WebGLUniformLocation | null;
    tempShift: WebGLUniformLocation | null;
    hasLut: WebGLUniformLocation | null;
    vignette: WebGLUniformLocation | null;
  };
  blurLocs: {
    pos: number;
    uv: number;
    image: WebGLUniformLocation | null;
    dir: WebGLUniformLocation | null;
    sigma: WebGLUniformLocation | null;
  };
}

let state: GLState | null = null;
let webglDisabled = false;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

function createProgram(gl: WebGLRenderingContext, vsSrc: string, fsSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) {
    if (vs) gl.deleteShader(vs);
    if (fs) gl.deleteShader(fs);
    return null;
  }
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function createTex(gl: WebGLRenderingContext, nearest = false): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
  return tex;
}

function initGL(): GLState | null {
  if (webglDisabled) return null;
  if (state) {
    if (!state.gl.isContextLost()) return state;
    state = null;
  }
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl', {
        alpha: true,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true,
      }) as WebGLRenderingContext | null) || null;
    if (!gl) {
      webglDisabled = true;
      return null;
    }

    const adjustProg = createProgram(gl, VERT_SRC, ADJUST_FRAG_SRC);
    const blurProg = createProgram(gl, VERT_SRC, BLUR_FRAG_SRC);
    if (!adjustProg || !blurProg) {
      webglDisabled = true;
      return null;
    }

    // Fullscreen quad: x, y, u, v
    const vbo = gl.createBuffer();
    const lutTex = createTex(gl, true);
    const texA = createTex(gl, false);
    const texB = createTex(gl, false);
    const fboA = gl.createFramebuffer();
    const fboB = gl.createFramebuffer();
    if (!vbo || !lutTex || !texA || !texB || !fboA || !fboB) {
      webglDisabled = true;
      return null;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([
        -1, -1, 0, 0,
         1, -1, 1, 0,
        -1,  1, 0, 1,
         1,  1, 1, 1,
      ]),
      gl.STATIC_DRAW
    );

    const lutData = new Uint8Array(256 * 4);
    gl.bindTexture(gl.TEXTURE_2D, lutTex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, lutData);

    state = {
      canvas,
      gl,
      adjustProg,
      blurProg,
      vbo,
      lutTex,
      lutData,
      fboA,
      texA,
      fboB,
      texB,
      fboW: 0,
      fboH: 0,
      sourceCache: [],
      adjLocs: {
        pos: gl.getAttribLocation(adjustProg, 'a_pos'),
        uv: gl.getAttribLocation(adjustProg, 'a_uv'),
        image: gl.getUniformLocation(adjustProg, 'u_image'),
        lut: gl.getUniformLocation(adjustProg, 'u_lut'),
        resolution: gl.getUniformLocation(adjustProg, 'u_resolution'),
        brightness: gl.getUniformLocation(adjustProg, 'u_brightness'),
        contrast: gl.getUniformLocation(adjustProg, 'u_contrast'),
        saturation: gl.getUniformLocation(adjustProg, 'u_saturation'),
        hueMatrix: gl.getUniformLocation(adjustProg, 'u_hueMatrix'),
        hasHue: gl.getUniformLocation(adjustProg, 'u_hasHue'),
        tempShift: gl.getUniformLocation(adjustProg, 'u_tempShift'),
        hasLut: gl.getUniformLocation(adjustProg, 'u_hasLut'),
        vignette: gl.getUniformLocation(adjustProg, 'u_vignette'),
      },
      blurLocs: {
        pos: gl.getAttribLocation(blurProg, 'a_pos'),
        uv: gl.getAttribLocation(blurProg, 'a_uv'),
        image: gl.getUniformLocation(blurProg, 'u_image'),
        dir: gl.getUniformLocation(blurProg, 'u_dir'),
        sigma: gl.getUniformLocation(blurProg, 'u_sigma'),
      },
    };
    return state;
  } catch {
    webglDisabled = true;
    return null;
  }
}

function getSourceTexture(s: GLState, source: HTMLImageElement | HTMLCanvasElement, srcW: number, srcH: number): WebGLTexture | null {
  const { gl, sourceCache } = s;
  const hitIdx = sourceCache.findIndex((e) => e.source === source && e.w === srcW && e.h === srcH);
  if (hitIdx !== -1 && source instanceof HTMLImageElement) {
    const entry = sourceCache[hitIdx];
    if (hitIdx > 0) {
      sourceCache.splice(hitIdx, 1);
      sourceCache.unshift(entry);
    }
    return entry.tex;
  }

  let entry: CachedSourceTex | undefined;
  if (hitIdx !== -1) {
    entry = sourceCache[hitIdx];
  } else {
    const tex = createTex(gl, false);
    if (!tex) return null;
    entry = { source, tex, w: srcW, h: srcH };
    sourceCache.unshift(entry);
    while (sourceCache.length > 4) {
      const old = sourceCache.pop();
      if (old) gl.deleteTexture(old.tex);
    }
  }

  gl.bindTexture(gl.TEXTURE_2D, entry.tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  return entry.tex;
}

function ensureFBOs(s: GLState, w: number, h: number) {
  if (s.fboW === w && s.fboH === h) return;
  const { gl } = s;
  gl.bindTexture(gl.TEXTURE_2D, s.texA);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, s.fboA);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.texA, 0);

  gl.bindTexture(gl.TEXTURE_2D, s.texB);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  gl.bindFramebuffer(gl.FRAMEBUFFER, s.fboB);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, s.texB, 0);

  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  s.fboW = w;
  s.fboH = h;
}

function bindQuad(gl: WebGLRenderingContext, vbo: WebGLBuffer, posLoc: number, uvLoc: number) {
  gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
  gl.enableVertexAttribArray(posLoc);
  gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 16, 0);
  gl.enableVertexAttribArray(uvLoc);
  gl.vertexAttribPointer(uvLoc, 2, gl.FLOAT, false, 16, 8);
}

export function applyAdjustmentsWithWebGL(
  source: HTMLImageElement | HTMLCanvasElement,
  adj: BasicAdjustments,
  srcW: number,
  srcH: number,
  w: number,
  h: number,
  lutR: Uint8Array | null,
  lutG: Uint8Array | null,
  lutB: Uint8Array | null
): HTMLCanvasElement | null {
  const s = initGL();
  if (!s) return null;
  const { gl } = s;

  if (s.canvas.width !== w || s.canvas.height !== h) {
    s.canvas.width = w;
    s.canvas.height = h;
  }

  const srcTex = getSourceTexture(s, source, srcW, srcH);
  if (!srcTex) return null;

  const hasBlur = adj.blur > 0;
  const hasLut = Boolean(lutR && lutG && lutB);

  if (hasLut && lutR && lutG && lutB) {
    const ld = s.lutData;
    for (let i = 0; i < 256; i++) {
      const o = i * 4;
      ld[o] = lutR[i];
      ld[o + 1] = lutG[i];
      ld[o + 2] = lutB[i];
      ld[o + 3] = 255;
    }
    gl.bindTexture(gl.TEXTURE_2D, s.lutTex);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 1, gl.RGBA, gl.UNSIGNED_BYTE, ld);
  }

  const brightMult = clamp(1 + adj.brightness / 100, 0, 3);
  const contrastMult = clamp(1 + adj.contrast / 100, 0, 3);
  const satMult = clamp(1 + adj.saturation / 100, 0, 3);
  const hasHue = adj.hue !== 0;
  const tempShift = (adj.temperature * 0.65) / 255;
  const vignette = adj.vignette > 0 ? clamp(adj.vignette / 100, 0, 0.92) : 0;

  let hueMat: Float32Array;
  if (hasHue) {
    const rad = (adj.hue * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const m00 = 0.213 + cos * 0.787 - sin * 0.213;
    const m01 = 0.715 - cos * 0.715 - sin * 0.715;
    const m02 = 0.072 - cos * 0.072 + sin * 0.928;
    const m10 = 0.213 - cos * 0.213 + sin * 0.143;
    const m11 = 0.715 + cos * 0.285 + sin * 0.14;
    const m12 = 0.072 - cos * 0.072 - sin * 0.283;
    const m20 = 0.213 - cos * 0.213 - sin * 0.787;
    const m21 = 0.715 - cos * 0.715 + sin * 0.715;
    const m22 = 0.072 + cos * 0.928 + sin * 0.072;
    hueMat = new Float32Array([m00, m10, m20, m01, m11, m21, m02, m12, m22]);
  } else {
    hueMat = new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  }

  gl.viewport(0, 0, w, h);
  gl.disable(gl.BLEND);
  gl.disable(gl.DEPTH_TEST);

  if (hasBlur) {
    ensureFBOs(s, w, h);
    // Pass 1: Color adjust -> FBO A
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fboA);
  } else {
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  gl.useProgram(s.adjustProg);
  bindQuad(gl, s.vbo, s.adjLocs.pos, s.adjLocs.uv);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, srcTex);
  gl.uniform1i(s.adjLocs.image, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, s.lutTex);
  gl.uniform1i(s.adjLocs.lut, 1);
  gl.uniform2f(s.adjLocs.resolution, w, h);
  gl.uniform1f(s.adjLocs.brightness, brightMult);
  gl.uniform1f(s.adjLocs.contrast, contrastMult);
  gl.uniform1f(s.adjLocs.saturation, satMult);
  gl.uniformMatrix3fv(s.adjLocs.hueMatrix, false, hueMat);
  gl.uniform1f(s.adjLocs.hasHue, hasHue ? 1.0 : 0.0);
  gl.uniform1f(s.adjLocs.tempShift, tempShift);
  gl.uniform1f(s.adjLocs.hasLut, hasLut ? 1.0 : 0.0);
  gl.uniform1f(s.adjLocs.vignette, vignette);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

  if (hasBlur) {
    gl.useProgram(s.blurProg);
    bindQuad(gl, s.vbo, s.blurLocs.pos, s.blurLocs.uv);
    gl.uniform1f(s.blurLocs.sigma, adj.blur);
    gl.activeTexture(gl.TEXTURE0);

    // Pass 2: Horizontal blur FBO A -> FBO B
    gl.bindFramebuffer(gl.FRAMEBUFFER, s.fboB);
    gl.bindTexture(gl.TEXTURE_2D, s.texA);
    gl.uniform1i(s.blurLocs.image, 0);
    gl.uniform2f(s.blurLocs.dir, 1 / w, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Pass 3: Vertical blur FBO B -> screen
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, s.texB);
    gl.uniform2f(s.blurLocs.dir, 0, 1 / h);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(s.canvas, 0, 0, w, h);
  return out;
}
