// =========================================================================
// ASETA × NIMBUS UI · LIQUID NAVBAR ("WATERLINE") — VANILLA JS ENGINE
// Inspired by Nimbus UI Liquid Navbar (WebGL metaball droplet + CSS fallback)
// - Liquid glass pill for #corbelBottomDock
// - Active droplet stretches toward the picked item, splits into satellite
//   droplets on long jumps, merges with a ripple & lifts a cursor meniscus
// - Per-icon micro-scenes (glow, spin, plane, drop, wave, pop)
// - Smart auto-sleep: pauses rAF immediately when settled (0% idle CPU!)
// - Respects AsetaPerfEngine (ultra_low / no-anim -> instant CSS drop)
// =========================================================================

(function (window, document) {
  "use strict";

  const PAD = 14;
  const STYLE_ID = "aseta-nimbus-liquid-nav-css";

  const NIMBUS_CSS = `
#corbelBottomDock.nimbus-nav {
  --n-tint: rgba(255, 255, 255, 0.56);
  --n-fg: #0B132B;
  --n-fg-soft: rgba(11, 19, 43, 0.62);
  --n-rim: rgba(255, 255, 255, 0.88);
  position: fixed !important;
  bottom: 18px !important;
  left: 50% !important;
  transform: translateX(-50%) !important;
  z-index: 45 !important;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px !important;
  border-radius: 999px !important;
  isolation: isolate;
  background: transparent !important;
  border: 0 !important;
  box-shadow: none !important;
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  user-select: none;
  -webkit-tap-highlight-color: transparent;
}
#corbelBottomDock.nimbus-nav::before {
  display: none !important;
}
#corbelBottomDock.nimbus-nav[data-tone="dark"] {
  --n-tint: rgba(12, 18, 34, 0.58);
  --n-fg: #F1F7FF;
  --n-fg-soft: rgba(241, 247, 255, 0.68);
  --n-rim: rgba(255, 255, 255, 0.30);
}
#corbelBottomDock.nimbus-nav .nimbus-glass {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  z-index: -2;
  overflow: hidden;
  background: var(--n-tint);
  -webkit-backdrop-filter: blur(12px) saturate(1.25) brightness(1.06);
  backdrop-filter: blur(12px) saturate(1.25) brightness(1.06);
  box-shadow:
    inset 0 1px 1px var(--n-rim),
    inset 0 0 0 1px rgba(255, 255, 255, 0.18),
    0 16px 36px -14px rgba(0, 30, 72, 0.48),
    0 2px 6px rgba(0, 30, 72, 0.12);
}
html[data-perf-no-blur="true"] #corbelBottomDock.nimbus-nav .nimbus-glass {
  backdrop-filter: none !important;
  -webkit-backdrop-filter: none !important;
  background: rgba(248, 250, 252, 0.94);
}
html.dark[data-perf-no-blur="true"] #corbelBottomDock.nimbus-nav .nimbus-glass {
  background: rgba(15, 23, 42, 0.94);
}
#corbelBottomDock.nimbus-nav .nimbus-water {
  position: absolute;
  left: ${-PAD}px;
  top: ${-PAD}px;
  z-index: -1;
  pointer-events: none;
}
#corbelBottomDock.nimbus-nav[data-gl="off"] .nimbus-water {
  display: none;
}
#corbelBottomDock.nimbus-nav .nimbus-drop {
  display: none;
  position: absolute;
  top: 6px;
  bottom: 6px;
  left: 0;
  border-radius: 999px;
  z-index: -1;
  pointer-events: none;
  background: radial-gradient(120% 140% at 30% 0%, rgba(255, 255, 255, 0.8), rgba(255, 255, 255, 0) 55%), rgba(255, 255, 255, 0.42);
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.95),
    inset 0 -2px 6px rgba(0, 162, 255, 0.22),
    inset 0 0 0 1px rgba(255, 255, 255, 0.55),
    0 6px 16px -6px rgba(0, 70, 140, 0.4);
  transition: transform 0.34s cubic-bezier(0.22, 1, 0.36, 1), width 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}
#corbelBottomDock.nimbus-nav[data-tone="dark"] .nimbus-drop {
  background: radial-gradient(120% 140% at 30% 0%, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0) 58%), rgba(125, 211, 252, 0.22);
  box-shadow:
    inset 0 1px 1px rgba(255, 255, 255, 0.45),
    inset 0 -2px 6px rgba(56, 189, 248, 0.26),
    inset 0 0 0 1px rgba(255, 255, 255, 0.22);
}
#corbelBottomDock.nimbus-nav[data-gl="off"] .nimbus-drop {
  display: block;
}
#corbelBottomDock.nimbus-nav .cb-dock-btn {
  position: relative !important;
  z-index: 1;
  width: 44px !important;
  height: 42px !important;
  border-radius: 999px !important;
  background: transparent !important;
  box-shadow: none !important;
  color: var(--n-fg-soft) !important;
  display: inline-flex !important;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: color 0.22s ease;
}
#corbelBottomDock.nimbus-nav .cb-dock-btn:hover,
#corbelBottomDock.nimbus-nav .cb-dock-btn.is-active,
#corbelBottomDock.nimbus-nav .cb-dock-btn[aria-current="page"] {
  color: var(--n-fg) !important;
  background: transparent !important;
  box-shadow: none !important;
}
#corbelBottomDock.nimbus-nav .cb-dock-sep {
  width: 1px;
  height: 20px;
  margin: 0 3px;
  background: var(--n-rim);
  opacity: 0.35;
  flex: none;
}
#corbelBottomDock.nimbus-nav .nv-ico {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex: none;
}
#corbelBottomDock.nimbus-nav .nv-ico svg {
  transition: transform 0.42s cubic-bezier(0.3, 1.6, 0.5, 1);
}
#corbelBottomDock.nimbus-nav .cb-dock-btn.is-active .nv-ico svg {
  transform: translateY(-1px) scale(1.08);
}

/* Per-icon Nimbus micro-scenes (only play briefly on click, 0 idle cost!) */
.nv-ico[data-fx="pop"] svg { animation: nvPop 0.5s cubic-bezier(0.3, 1.6, 0.5, 1) both; }
@keyframes nvPop { 0% { transform: scale(0.72); } 60% { transform: scale(1.2); } 100% { transform: translateY(-1px) scale(1.08); } }

.nv-ico[data-fx="plane"] svg { animation: nvPlane 1.05s cubic-bezier(0.55, 0, 0.3, 1) both; }
@keyframes nvPlane {
  0% { transform: none; }
  12% { transform: translate(-3px, 2px) rotate(7deg); }
  42% { transform: translate(38px, -18px) rotate(-24deg) scale(0.9); opacity: 0; }
  43% { transform: translate(-36px, 12px) rotate(-12deg) scale(0.9); opacity: 0; }
  58% { opacity: 1; }
  80% { transform: translate(2px, -1px) rotate(2deg); }
  100% { transform: translateY(-1px) scale(1.08); }
}

.nv-ico[data-fx="drop"] svg { animation: nvDrop 0.9s cubic-bezier(0.4, 0, 0.3, 1) both; transform-origin: 50% 100%; }
@keyframes nvDrop {
  0% { transform: translateY(-1px); }
  26% { transform: translateY(-10px) scale(0.88, 1.12); }
  46% { transform: translateY(3px) scale(1.26, 0.72); }
  62% { transform: translateY(-2px) scale(0.94, 1.06); }
  80% { transform: translateY(0) scale(1.04, 0.97); }
  100% { transform: translateY(-1px) scale(1.08); }
}
.nv-ico[data-fx="drop"]::before,
.nv-ico[data-fx="drop"]::after {
  content: "";
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 4px;
  height: 4px;
  margin-left: -2px;
  border-radius: 50%;
  background: currentColor;
  opacity: 0;
  pointer-events: none;
}
.nv-ico[data-fx="drop"]::before { animation: nvSplashL 0.9s ease-out both; }
.nv-ico[data-fx="drop"]::after { animation: nvSplashR 0.9s ease-out both; }
@keyframes nvSplashL { 0%, 44% { opacity: 0; transform: none; } 50% { opacity: 0.9; transform: translate(-5px, -6px); } 75%, 100% { opacity: 0; transform: translate(-11px, 1px) scale(0.4); } }
@keyframes nvSplashR { 0%, 44% { opacity: 0; transform: none; } 50% { opacity: 0.9; transform: translate(5px, -7px); } 75%, 100% { opacity: 0; transform: translate(12px, 1px) scale(0.4); } }

.nv-ico[data-fx="spin"] svg { animation: nvSpin 0.9s cubic-bezier(0.2, 0.75, 0.25, 1) both; }
@keyframes nvSpin { 0% { transform: perspective(80px) rotateY(0); } 100% { transform: perspective(80px) rotateY(360deg) translateY(-1px) scale(1.08); } }

.nv-ico[data-fx="glow"] svg { animation: nvHop 0.75s cubic-bezier(0.3, 1.4, 0.5, 1) both; transform-origin: 50% 100%; }
@keyframes nvHop { 0% { transform: none; } 30% { transform: translateY(-5px) scale(1.04, 0.96); } 55% { transform: translateY(0) scale(1.12, 0.88); } 75% { transform: translateY(-2px) scale(0.98, 1.04); } 100% { transform: translateY(-1px) scale(1.08); } }

.nv-ico[data-fx="wave"] svg { animation: nvWave 0.85s ease-in-out both; transform-origin: 50% 92%; }
@keyframes nvWave { 0% { transform: none; } 20% { transform: rotate(-15deg); } 40% { transform: rotate(12deg); } 60% { transform: rotate(-8deg); } 80% { transform: rotate(4deg); } 100% { transform: translateY(-1px) scale(1.08); } }

@media (prefers-reduced-motion: reduce) {
  #corbelBottomDock.nimbus-nav .nv-ico svg,
  #corbelBottomDock.nimbus-nav .nv-ico::before,
  #corbelBottomDock.nimbus-nav .nv-ico::after { animation: none !important; transition: none !important; }
}
html[data-perf-no-anim="true"] #corbelBottomDock.nimbus-nav .nv-ico svg,
html[data-perf-no-anim="true"] #corbelBottomDock.nimbus-nav .nv-ico::before,
html[data-perf-no-anim="true"] #corbelBottomDock.nimbus-nav .nv-ico::after {
  animation: none !important;
  transition: none !important;
}
`;

  const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
  const FRAG = `precision highp float;
uniform vec2 uRes;uniform float uDpr;uniform float uTime;uniform vec4 uPill;
uniform vec4 uBlob[6];uniform float uSy[6];uniform vec4 uRip[6];uniform vec3 uMouse;uniform float uDark;uniform float uAmb;
float sdRB(vec2 p,vec2 b,float r){vec2 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
float sdCap(vec2 p,vec4 B,float sy){p-=B.xy;p.y/=sy;p.x=max(abs(p.x)-B.z,0.);return(length(p)-B.w)*min(1.,sy);}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
float dropD(vec2 p){float d=1e4;for(int i=0;i<6;i++){if(uBlob[i].w>.5){d=smin(d,sdCap(p,uBlob[i],uSy[i]),13.);}}return d;}
float pillD(vec2 p){vec2 h=uPill.zw*.5;return sdRB(p-uPill.xy-h,h,h.y);}
float lens(float d,float w){float t=clamp(-d/w,0.,1.);return sqrt(1.-(1.-t)*(1.-t));}
float waves(vec2 p){float w=0.;
 for(int i=0;i<6;i++){vec4 R=uRip[i];if(R.w>0.){float x=length(p-R.xy)-R.z*240.;w+=R.w*exp(-R.z*1.7)*sin(x*.3)*exp(-x*x/700.);}}
 vec2 m=p-uMouse.xy;w+=uMouse.z*3.6*exp(-dot(m,m)/1000.);
 w+=uAmb*(sin(p.x*.05+uTime*1.2)*.45+sin(p.x*.13-uTime*.85+p.y*.2)*.25);return w;}
float H(vec2 p){float dp=pillD(p);return lens(dp,uPill.w*.36)*2.4+lens(dropD(p),11.)*7.5+waves(p)*smoothstep(0.,7.,-dp);}
float caus(vec2 p,float t){vec2 q=p;float c=0.;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.1+t),cos(q.x*1.3-t*.7))*.6;c+=1./(1.+16.*abs(sin(q.x)*sin(q.y)));}return c/3.;}
void main(){
 vec2 p=vec2(gl_FragCoord.x,uRes.y*uDpr-gl_FragCoord.y)/uDpr;
 float dp=pillD(p);float dd=dropD(p);
 float h0=H(p);vec3 n=normalize(vec3(h0-H(p+vec2(1.,0.)),h0-H(p+vec2(0.,1.)),1.));
 vec3 V=vec3(0.,0.,1.);
 float spec=pow(max(dot(reflect(-normalize(vec3(-.45,-.8,.85)),n),V),0.),70.);
 float spec2=pow(max(dot(reflect(-normalize(vec3(.6,.75,.7)),n),V),0.),22.)*.3;
 float fres=clamp((1.-n.z)*4.,0.,1.);
 vec3 irid=.5+.5*cos(6.2831*(vec3(0.,.33,.67)+fres*.85+p.x*.0028+uTime*.035));
 float pm=smoothstep(1.,-1.,dp);float dm=smoothstep(1.,-1.,dd)*smoothstep(1.,-2.,dp);
 float sh=smoothstep(9.,-9.,dropD(p-vec2(0.,5.)))*(1.-dm)*pm*(.11+.07*uDark);
 vec3 c=vec3(0.,.14,.36)*sh;float a=sh;
 float pa=clamp(pm*(fres*.5+spec*.9+spec2),0.,1.);
 c=mix(vec3(1.),irid,.5*fres)*pa+c*(1.-pa);a=pa+a*(1.-pa);
 float th=lens(dd,11.);
 float cs=caus((p+n.xy*th*18.)*.085,uTime*.9);
 vec3 tint=mix(vec3(.80,.95,1.),vec3(.55,.82,1.),uDark);
 float rim=dm*(1.-smoothstep(0.,8.,-dd));
 float cres=dm*smoothstep(.12,.55,dot(n.xy,normalize(vec2(.55,.85))))*smoothstep(0.,3.,-dd);
 float body=.5+.5*clamp(-n.y*3.,-1.,1.);
 float da=dm*(.26+.14*body)*(1.-.35*uDark);vec3 dc=mix(tint,vec3(1.),body*.6);
 float la=rim*.22;vec3 lc=mix(vec3(0.,.42,.78),vec3(.1,.55,.95),uDark);dc=lc*la+dc*da*(1.-la);da=la+da*(1.-la);
 la=clamp(cres*.7+smoothstep(.6,1.,cs)*.28*th*dm,0.,1.);dc=vec3(1.)*la+dc*(1.-la);da=la+da*(1.-la);
 la=clamp(dm*(spec*1.2+spec2*.5),0.,1.);dc=vec3(1.)*la+dc*(1.-la);da=la+da*(1.-la);
 la=dm*smoothstep(-2.,0.,dd)*.4;dc=mix(vec3(1.),irid,.35)*la+dc*(1.-la);da=la+da*(1.-la);
 c=dc+c*(1.-da);a=da+a*(1.-da);
 gl_FragColor=vec4(c,a);
}`;

  function initGL(canvas) {
    try {
      const gl = canvas.getContext("webgl", { premultipliedAlpha: true, alpha: true, antialias: false });
      if (!gl) return null;
      const sh = (type, src) => {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
      };
      const vs = sh(gl.VERTEX_SHADER, VERT);
      const fs = sh(gl.FRAGMENT_SHADER, FRAG);
      if (!vs || !fs) return null;
      const p = gl.createProgram();
      gl.attachShader(p, vs);
      gl.attachShader(p, fs);
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
      gl.useProgram(p);
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(p, "a");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const u = {};
      ["uRes", "uDpr", "uTime", "uPill", "uBlob", "uSy", "uRip", "uMouse", "uDark", "uAmb"].forEach((n) => {
        u[n] = gl.getUniformLocation(p, n);
      });
      return { gl, u };
    } catch (_) {
      return null;
    }
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const s = document.createElement("style");
    s.id = STYLE_ID;
    s.textContent = NIMBUS_CSS;
    document.head.appendChild(s);
  }

  function isGlAllowed() {
    const root = document.documentElement;
    if (root && root.dataset.perfNoAnim === "true") return false;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
    return true;
  }

  function mountLiquidDock() {
    const nav = document.getElementById("corbelBottomDock");
    if (!nav || nav.dataset.nimbusMounted === "true") return;
    nav.dataset.nimbusMounted = "true";

    injectStyles();
    nav.classList.add("nimbus-nav");

    const items = Array.from(nav.querySelectorAll("button.cb-dock-btn"));
    if (!items.length) return;

    // Assign per-button Nimbus icon micro-scenes
    const FX_MAP = ["glow", "spin", "plane", "drop", "wave", "pop"];
    items.forEach((btn, idx) => {
      const fx = btn.dataset.nimbusFx || FX_MAP[idx % FX_MAP.length];
      btn.dataset.nimbusFx = fx;
      const svg = btn.querySelector(":scope > svg");
      if (svg && !svg.parentElement.classList.contains("nv-ico")) {
        const wrap = document.createElement("span");
        wrap.className = "nv-ico";
        svg.parentNode.insertBefore(wrap, svg);
        wrap.appendChild(svg);
      }
    });

    // Inject glass layer, WebGL waterline canvas & CSS drop fallback
    const glass = document.createElement("span");
    glass.className = "nimbus-glass";
    glass.setAttribute("aria-hidden", "true");

    const canvas = document.createElement("canvas");
    canvas.className = "nimbus-water";
    canvas.setAttribute("aria-hidden", "true");

    const dropEl = document.createElement("span");
    dropEl.className = "nimbus-drop";
    dropEl.setAttribute("aria-hidden", "true");

    nav.insertBefore(dropEl, nav.firstChild);
    nav.insertBefore(canvas, dropEl);
    nav.insertBefore(glass, canvas);

    const s = {
      a: { x: 0, v: 0 },
      b: { x: 0, v: 0 },
      sy: { s: 1, v: 0 },
      lead: 0,
      lagFrom: 0,
      sats: [],
      rips: [],
      t: { x: 0, cy: 0, q: 0, r: 21 },
      q: 0,
      mouse: { x: 0, y: 0, s: 0, on: false },
      moving: false,
      split: false,
      ready: false,
      w: 0,
      h: 0,
      visible: true,
      reduce: false,
      raf: 0,
      last: 0,
      time: 0,
      current: 0,
      glc: null
    };

    function syncTone() {
      const isDark = document.documentElement.classList.contains("dark");
      nav.setAttribute("data-tone", isDark ? "dark" : "light");
      return isDark ? 1 : 0;
    }

    function refreshGlMode() {
      s.reduce = !isGlAllowed();
      if (!s.reduce && !s.glc) {
        s.glc = initGL(canvas);
      }
      const glOn = !s.reduce && !!s.glc;
      nav.setAttribute("data-gl", glOn ? "on" : "off");
      if (!glOn && s.raf) {
        cancelAnimationFrame(s.raf);
        s.raf = 0;
      }
      draw();
    }

    function draw() {
      const T = s.t;
      const sep = Math.abs(s.a.x - s.b.x);
      const thin = Math.min(sep / (2 * (s.q + T.r) || 1), 1);
      const r = T.r * (1 - 0.3 * thin);
      const glOn = !s.reduce && !!s.glc;

      if (glOn) {
        const { gl: g, u } = s.glc;
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        g.viewport(0, 0, g.drawingBufferWidth, g.drawingBufferHeight);
        g.uniform2f(u.uRes, s.w + PAD * 2, s.h + PAD * 2);
        g.uniform1f(u.uDpr, dpr);
        g.uniform1f(u.uTime, s.time);
        g.uniform4f(u.uPill, PAD, PAD, s.w, s.h);

        const blobs = new Float32Array(24);
        const sy = new Float32Array(6).fill(1);
        const head = s.lead === 0 ? s.a : s.b;
        const tail = s.lead === 0 ? s.b : s.a;
        blobs.set([
          head.x, T.cy, s.q * (1 - 0.25 * thin), T.r * (1 - 0.12 * thin),
          tail.x, T.cy, s.q * (1 - 0.8 * thin), T.r * (1 - 0.5 * thin)
        ], 0);
        sy[0] = sy[1] = s.sy.s;
        s.sats.slice(0, 4).forEach((d, i) => blobs.set([d.x, d.y, 0, d.r], 8 + i * 4));
        g.uniform4fv(u.uBlob, blobs);
        g.uniform1fv(u.uSy, sy);

        const rips = new Float32Array(24);
        s.rips.slice(-6).forEach((p, i) => rips.set([p.x, p.y, p.age, p.amp], i * 4));
        g.uniform4fv(u.uRip, rips);
        g.uniform3f(u.uMouse, s.mouse.x, s.mouse.y, s.mouse.s);
        g.uniform1f(u.uDark, document.documentElement.classList.contains("dark") ? 1 : 0);
        g.uniform1f(u.uAmb, 0.35);
        g.clearColor(0, 0, 0, 0);
        g.clear(g.COLOR_BUFFER_BIT);
        g.drawArrays(g.TRIANGLES, 0, 3);
      } else {
        const left = Math.min(s.a.x, s.b.x) - s.q - r - PAD;
        const width = sep + 2 * (s.q + r);
        dropEl.style.width = `${Math.max(36, width)}px`;
        dropEl.style.transform = `translateX(${left}px) scaleY(${s.sy.s.toFixed(3)})`;
      }
    }

    function step(dt, now) {
      const T = s.t;
      s.time += dt;
      s.q += (T.q - s.q) * Math.min(1, dt * 12);
      const bodies = [s.a, s.b];
      let still = true;

      if (s.reduce) {
        s.a.x = s.b.x = T.x;
        s.a.v = s.b.v = 0;
        s.sy.s = 1;
        s.sats = [];
      } else {
        bodies.forEach((B, i) => {
          const lead = i === s.lead;
          const k = lead ? 210 : 72;
          const c = lead ? 25 : 13;
          const f = !lead && now < s.lagFrom ? 0.08 : 1;
          B.v += (k * (T.x - B.x) - c * B.v) * dt * f;
          B.x += B.v * dt;
          const lo = PAD + 6 + s.q + T.r - 3;
          const hi = PAD + s.w - 6 - s.q - T.r + 3;
          if (B.x < lo || B.x > hi) {
            s.sy.v -= Math.min(Math.abs(B.v), 900) * 0.0016;
            B.x = Math.max(lo, Math.min(hi, B.x));
            B.v *= -0.25;
          }
          if (Math.abs(T.x - B.x) > 0.3 || Math.abs(B.v) > 3) still = false;
        });

        const L = bodies[s.lead];
        const syT = 1 - 0.2 * Math.min(Math.abs(L.v) / 1500, 1);
        s.sy.v += (280 * (syT - s.sy.s) - 9 * s.sy.v) * dt;
        s.sy.s += s.sy.v * dt;
        if (Math.abs(s.sy.s - 1) > 0.002 || Math.abs(s.sy.v) > 0.02) still = false;

        const sep = Math.abs(s.a.x - s.b.x);
        const r = T.r * (1 - 0.3 * Math.min(sep / (2 * (T.q + T.r) || 1), 1));
        if (!s.split && s.moving && sep - 2 * T.q - 2 * r > -6) {
          s.split = true;
          const lo = bodies[1 - s.lead];
          const hi = bodies[s.lead];
          [0.3, 0.5, 0.72].forEach((t, j) => {
            s.sats.push({
              x: lo.x + (hi.x - lo.x) * t + (Math.random() - 0.5) * 6,
              y: T.cy + (Math.random() - 0.5) * 10,
              vx: (lo.v + hi.v) * 0.45,
              vy: (Math.random() - 0.5) * 60,
              r: 5 + Math.random() * 3 - j * 0.5,
              k: 70 + Math.random() * 90
            });
          });
        }
        s.sats = s.sats.filter((d) => {
          d.vx += (d.k * (T.x - d.x) - 9 * d.vx) * dt;
          d.vy += (90 * (T.cy - d.y) - 7 * d.vy) * dt;
          d.x += d.vx * dt;
          d.y += d.vy * dt;
          d.x = Math.max(PAD + 8 + d.r, Math.min(PAD + s.w - 8 - d.r, d.x));
          d.y = Math.max(T.cy - T.r + d.r, Math.min(T.cy + T.r - d.r, d.y));
          if (Math.abs(T.x - d.x) < T.q + T.r * 0.5) d.r -= dt * 26;
          return d.r > 0.6;
        });
        if (s.sats.length) still = false;
      }

      if (s.moving && still) {
        s.moving = false;
        s.a.x = s.b.x = T.x;
        s.a.v = s.b.v = 0;
        s.sy.s = 1;
        s.sy.v = 0;
        if (!s.reduce) s.rips.push({ x: T.x, y: T.cy, age: 0, amp: s.split ? 1.1 : 0.65 });
      }
      s.rips.forEach((p) => (p.age += dt));
      s.rips = s.rips.filter((p) => p.age < 1.35);

      const target = s.mouse.on ? 1 : 0;
      s.mouse.s += (target - s.mouse.s) * Math.min(1, dt * 7);
    }

    function wakeLoop() {
      if (s.raf || !s.visible || document.hidden) return;
      s.last = performance.now();
      const tick = (now) => {
        const dt = Math.min((now - s.last) / 1000, 1 / 30);
        s.last = now;
        step(dt, now);
        draw();
        // Auto-sleep immediately once droplet, satellites, ripples & hover meniscus settle -> 0% idle CPU!
        const busy = s.moving || s.rips.length > 0 || s.sats.length > 0 || s.mouse.on || s.mouse.s > 0.015;
        if (s.visible && !document.hidden && busy && !s.reduce) {
          s.raf = requestAnimationFrame(tick);
        } else {
          s.raf = 0;
        }
      };
      s.raf = requestAnimationFrame(tick);
    }

    function measure(indexOverride) {
      if (typeof indexOverride === "number" && indexOverride >= 0 && indexOverride < items.length) {
        s.current = indexOverride;
      } else {
        const activeIdx = items.findIndex((b) => b.classList.contains("is-active"));
        if (activeIdx >= 0) s.current = activeIdx;
      }
      const el = items[s.current];
      if (!el || !nav.offsetWidth) return;

      s.w = nav.offsetWidth;
      s.h = nav.offsetHeight;
      const T = s.t;
      T.r = el.offsetHeight / 2;
      T.q = Math.max(0, el.offsetWidth / 2 - T.r);
      T.cy = PAD + el.offsetTop + el.offsetHeight / 2;
      const nx = PAD + el.offsetLeft + el.offsetWidth / 2;

      if (!s.ready || s.reduce) {
        s.a.x = s.b.x = nx;
        s.q = T.q;
        s.ready = true;
      } else if (Math.abs(nx - T.x) > 0.5) {
        s.lead = Math.abs(nx - s.a.x) <= Math.abs(nx - s.b.x) ? 0 : 1;
        s.lagFrom = performance.now() + 70;
        s.moving = true;
        s.split = false;
      }
      T.x = nx;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = s.w + PAD * 2;
      const Hh = s.h + PAD * 2;
      if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(Hh * dpr)) {
        canvas.width = Math.round(W * dpr);
        canvas.height = Math.round(Hh * dpr);
        canvas.style.width = `${W}px`;
        canvas.style.height = `${Hh}px`;
      }
      draw();
      if (s.moving) wakeLoop();
    }

    function localPt(clientX, clientY) {
      const r = nav.getBoundingClientRect();
      return { x: clientX - r.left + PAD, y: clientY - r.top + PAD };
    }

    function addRipple(x, y, amp) {
      if (s.reduce) return;
      s.rips.push({ x, y, age: 0, amp });
      wakeLoop();
    }

    function triggerIconFx(btn) {
      const ico = btn.querySelector(".nv-ico");
      if (!ico || s.reduce) return;
      const kind = btn.dataset.nimbusFx || "pop";
      ico.removeAttribute("data-fx");
      void ico.offsetWidth;
      ico.setAttribute("data-fx", kind);
      clearTimeout(ico._fxTimer);
      ico._fxTimer = setTimeout(() => ico.removeAttribute("data-fx"), 1150);
    }

    // Bind pointer interactions
    items.forEach((btn, idx) => {
      btn.addEventListener("click", () => {
        triggerIconFx(btn);
        if (window.AudioHelper && window.AudioHelper.playPlip) {
          try { window.AudioHelper.playPlip(); } catch (_) {}
        }
        const b = btn.getBoundingClientRect();
        const pt = localPt(b.left + b.width / 2, b.top + b.height / 2);
        addRipple(pt.x, pt.y, btn.dataset.nimbusFx === "drop" ? 1.25 : 0.85);
        // Only move active liquid drop for primary tab buttons (or briefly ripple for modal buttons)
        if (btn.hasAttribute("data-cb-tab")) {
          measure(idx);
        }
      });
    });

    nav.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || s.reduce) return;
      const pt = localPt(e.clientX, e.clientY);
      s.mouse.x = pt.x;
      s.mouse.y = pt.y;
      s.mouse.on = true;
      wakeLoop();
    }, { passive: true });

    nav.addEventListener("pointerleave", () => {
      s.mouse.on = false;
      if (!s.reduce) wakeLoop();
    }, { passive: true });

    nav.addEventListener("pointerdown", (e) => {
      const pt = localPt(e.clientX, e.clientY);
      addRipple(pt.x, pt.y, 0.8);
    }, { passive: true });

    // Observe active tab switches made externally by CorbelUI.syncPrimaryTabs()
    const tabMo = new MutationObserver(() => measure());
    items.forEach((b) => tabMo.observe(b, { attributes: true, attributeFilter: ["class"] }));

    // Observe dark/light theme switches & perf preset changes
    const rootMo = new MutationObserver(() => {
      syncTone();
      refreshGlMode();
    });
    rootMo.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-perf-no-anim", "data-perf-preset"] });

    window.addEventListener("aseta:perf-changed", refreshGlMode);
    document.addEventListener("visibilitychange", () => {
      s.visible = !document.hidden;
      if (!s.visible && s.raf) {
        cancelAnimationFrame(s.raf);
        s.raf = 0;
      }
    });

    if (typeof ResizeObserver !== "undefined") {
      let lastW = -1;
      new ResizeObserver(() => {
        const w = nav.offsetWidth;
        if (w > 0 && w !== lastW) {
          lastW = w;
          s.ready = false;
          measure();
        }
      }).observe(nav);
    }

    syncTone();
    refreshGlMode();
    setTimeout(() => measure(), 80);

    window.AsetaLiquidNav = {
      refresh: () => measure(),
      ripple: (idx) => {
        const el = items[idx || 0];
        if (!el) return;
        const b = el.getBoundingClientRect();
        const pt = localPt(b.left + b.width / 2, b.top + b.height / 2);
        addRipple(pt.x, pt.y, 1.0);
      }
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountLiquidDock, { once: true });
  } else {
    mountLiquidDock();
  }
})(window, document);
