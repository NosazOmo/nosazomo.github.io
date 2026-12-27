/*
 * Zemes world background: their still of dappled light through leaves,
 * brought to life in WebGL. A slow wind field (layered smooth noise) bends the
 * picture so the light patches sway and breathe like leaves moving overhead,
 * with the odd gust, a soft shimmer where the sun gets through, gentle gate
 * weave and fine film grain. Falls back to the still if WebGL isn't there.
 */
(() => {
  const sec = document.getElementById("index");
  const c = sec && sec.querySelector(".leaf-bg");
  if (!c) return;
  const SRC = "images/leaves.jpg";
  const gl = c.getContext("webgl", { premultipliedAlpha: false, antialias: false });
  if (!gl) { c.replaceWith(Object.assign(new Image(), { src: SRC, className: "leaf-bg leaf-still", alt: "" })); return; }

  const vs = `attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
  const fs = `
precision highp float;
varying vec2 v;
uniform sampler2D img;
uniform float t;
uniform vec2 res, isz, par;
float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float s = 0., a = .5; for (int k = 0; k < 4; k++){ s += a * n(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
void main(){
  // cover-fit the photo, a touch zoomed so the sway never shows an edge
  vec2 uv = v; uv.y = 1. - uv.y;
  float ra = res.x / res.y, ia = isz.x / isz.y;
  vec2 sc = ra > ia ? vec2(1., ia / ra) : vec2(ra / ia, 1.);
  uv = (uv - .5) * sc / 1.16 + .5;
  // slow drift, plus the cursor parallax
  uv += vec2(sin(t * .05), cos(t * .04)) * .008 + par * .012;
  // wind: gusts come and go
  float gust = .5 + .5 * smoothstep(.2, .8, n(vec2(t * .11, 4.)));
  // branches swinging: neighbouring patches sway back and forth together, each
  // clump on its own rhythm, so the shadows visibly rock with the breeze
  float ph = fbm(uv * 1.6) * 6.283;
  float sway = sin(t * .75 + ph) * .65 + sin(t * 1.35 + ph * 1.7) * .35;
  vec2 d = vec2(.026, .014) * sway * (.55 + .45 * gust);
  // the leaves themselves drift and churn
  vec2 w = vec2(t * .11, t * .05);
  d += vec2(fbm(uv * 2.4 + w) - .5, fbm(uv * 2.4 + w + 9.3) - .5) * .05;
  // quick flutter on the edges of the light
  d += vec2(fbm(uv * 9. + w * 6. + 3.) - .5, fbm(uv * 9. - w * 5. + 5.) - .5) * .014 * gust;
  vec3 col = texture2D(img, uv + d).rgb;
  float lum = dot(col, vec3(.3, .55, .15));
  // shadows of leaves passing over the sunlit patches
  vec2 sp = uv * 5.5 + vec2(t * .16, t * .06) + vec2(sway * .35, sway * .2);
  float m = smoothstep(.48, .66, fbm(sp));
  col *= 1. - .5 * m * smoothstep(.12, .5, lum);
  // the sun flickering through: patches brighten and dim softly
  float sh = fbm(uv * 4. + vec2(t * .2, -t * .12));
  col *= 1. + (sh - .5) * .4 * smoothstep(.15, .6, lum) * gust;
  // warm it like film, lift the blacks a hair, vignette
  col = pow(col, vec3(.96, 1., 1.06));
  vec2 q = v - .5; col *= 1. - dot(q, q) * .9;
  gl_FragColor = vec4(col, 1.);
}`;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { c.replaceWith(Object.assign(new Image(), { src: SRC, className: "leaf-bg leaf-still", alt: "" })); return; }
  gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (k) => gl.getUniformLocation(pr, k);
  const uT = U("t"), uRes = U("res"), uIsz = U("isz"), uPar = U("par");
  const tex = gl.createTexture(); let ready = false, iw = 1, ih = 1;
  const img = new Image();
  img.onload = () => {
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    iw = img.naturalWidth; ih = img.naturalHeight; ready = true;
  };
  img.src = SRC;

  let raf = 0, t0 = performance.now(), mx = 0, my = 0, px = 0, py = 0;
  addEventListener("pointermove", (e) => { mx = e.clientX / innerWidth - .5; my = e.clientY / innerHeight - .5; });
  function size() {
    const dpr = Math.min(1.5, devicePixelRatio || 1);
    c.width = Math.round(innerWidth * dpr); c.height = Math.round(innerHeight * dpr);
    gl.viewport(0, 0, c.width, c.height);
  }
  addEventListener("resize", size); size();
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!ready) return;
    px += (mx - px) * .03; py += (my - py) * .03;
    gl.uniform1f(uT, (now - t0) / 1000);
    gl.uniform2f(uRes, c.width, c.height); gl.uniform2f(uIsz, iw, ih); gl.uniform2f(uPar, -px, -py);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  window.leafBg = {
    start() { if (!raf) raf = requestAnimationFrame(frame); },
    stop() { cancelAnimationFrame(raf); raf = 0; },
  };
})();
