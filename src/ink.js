// The look: ink on paper, and one red.
import * as THREE from 'three';
export const inkU = {
  uHero: { value: new THREE.Vector4(0, 0, 0, 0) }, // xyz: the knight's chest. whatever stands between it and the camera is cut open
  uBloodMap: { value: null }, uArena: { value: 64 }, uTime: { value: 0 }, uSun: { value: new THREE.Vector3(.4, .8, .3).normalize() },
  uInk: { value: new THREE.Color(0x07070a) }, uRed: { value: new THREE.Color(0xc80010) }, uHatch: { value: 1 }, uJoint: { value: 1 }, uNight: { value: 0 },
};
export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float vn3(vec3 p){ return (vn(p.xy*1.0+p.z*1.7)+vn(p.yz+p.x*1.3)+vn(p.zx+p.y*1.9))/3.; }`;

export const CUTAWAY = `uniform vec4 uHero; bool cutaway(vec3 p, float rad){ vec3 d=uHero.xyz-cameraPosition; float L=length(d); d/=L; vec3 q=p-cameraPosition; float t=dot(q,d); if(t>L-.75||uHero.w<.5) return false; float e=length(q-d*t),lim=rad*mix(.55,1.,t/L); if(e>lim*1.1) return false; return e<lim*(1.+.18*(vn(q.xy*6.+q.z*3.)-.5)); }`;
// kind: 'static' reads the floor blood map; 'body' uses a per-object blood amount; 'cape' soaks from the hem up
export function inkMaterial(kind = 'body', o = {}) {
  const m = new THREE.MeshLambertMaterial({ color: o.color ?? 0xffffff, vertexColors: true, side: o.side ?? THREE.FrontSide });
  const u = m.userData.u = { uBlood: { value: o.blood ?? 0 }, uGlow: { value: new THREE.Color(0) }, uFlash: { value: 0 }, uDissolve: { value: 0 }, uSoak: { value: 0 }, uSolid: { value: o.solid ? 1 : 0 }, uHs: { value: 1 } };
  m.defines = { ['KIND_' + kind.toUpperCase()]: 1 }; if (o.inst) m.defines.KIND_INST = 1;
  m.customProgramCacheKey = () => 'ink-' + kind + (o.inst ? '-i' : '');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, inkU, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>
      attribute float meat; varying vec3 vWP, vLP, vWN, vLN; varying float vMeat;
      #ifdef KIND_INST
      attribute vec4 iA; attribute vec3 iG; varying vec4 vA; varying vec3 vG;
      #endif
      #ifdef KIND_CAPE
      attribute vec2 cuv; varying vec2 vC;
      #endif`).replace('#include <project_vertex>', `#include <project_vertex>
      vec4 w_=vec4(transformed,1.); vec3 n_=normal;
      #ifdef USE_INSTANCING
      w_=instanceMatrix*w_; n_=mat3(instanceMatrix)*n_;
      #endif
      vWP=(modelMatrix*w_).xyz; vWN=mat3(modelMatrix)*n_; vLP=transformed; vLN=normal; vMeat=meat;
      #ifdef KIND_INST
      vA=iA; vG=iG;
      #endif
      #ifdef KIND_CAPE
      vC=cuv;
      #endif`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vLN; varying vec3 vWP, vLP, vWN; varying float vMeat;
      #ifdef KIND_CAPE
      varying vec2 vC;
      #endif
      uniform sampler2D uBloodMap; uniform float uArena,uTime,uSoak,uHatch,uSolid,uJoint,uNight; uniform vec3 uSun,uInk,uRed;
      #ifdef KIND_INST
      varying vec4 vA; varying vec3 vG;
      #define uBlood vA.x
      #define uFlash vA.y
      #define uDissolve vA.z
      #define uHs vA.w
      #define uGlow vG
      #else
      uniform float uBlood,uFlash,uDissolve,uHs; uniform vec3 uGlow;
      #endif
      ${NOISE}
      ${CUTAWAY}
      float ln(vec2 p, vec2 d, float f, float w){ float x=dot(p,d)*f+vn(p*2.3)*.55; float s=abs(fract(x)*2.-1.); float a=fwidth(x)*2.; 
        float k=smoothstep(w+a,w-a,1.-s); return mix(k,w,clamp(a-.35,0.,1.)); }
      `).replace('#include <map_fragment>', `#include <map_fragment>
      #ifdef KIND_CAPE
      { float e=vC.y+(vn(vec2(vC.x*26.,1.))-.5)*.11+(vn(vec2(vC.x*9.,4.))-.5)*.14; if(e>1.02) discard; }
      #endif
      #ifndef KIND_CAPE
      if(uSolid<.5 && (vWN.y<.6||vWP.y>.4) && cutaway(vWP,1.1)) discard;
      #ifdef KIND_BODY
      if(uSolid<.5 && uHero.w>.5){ float nd=distance(cameraPosition,vWP); if(nd<2.4 && nd<1.9+.5*vn3(vWP*3.)) discard; }
      #endif
      #endif
      if(uDissolve>0. && vn3(vLP*7.)<uDissolve*1.15-.1) discard;`)
      .replace('#include <opaque_fragment>', `
      vec3 N=normalize(vWN); vec3 Vd=normalize(cameraPosition-vWP); if(dot(N,Vd)<0.) N=-N;
      vec3 base=diffuseColor.rgb; float bl=max(dot(base,vec3(.3,.59,.11)),.015);
      float L=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.3,.59,.11))/bl;
      float red=0., wet=0.; vec3 rc=uRed; vec3 BN=N;
      #ifdef KIND_STATIC
      if(N.y>.55){
        vec2 uv=vWP.xz/uArena+.5; vec2 px=vec2(1./2048.); vec4 b=texture2D(uBloodMap,uv); if(b.r+b.g>.004){
        float nz=(vn(vWP.xz*9.)-.5)*.16;
        wet=smoothstep(.20,.34,b.r+nz*b.r); float st=smoothstep(.16,.34,b.g+nz);
        red=max(wet,st*.96);
        float gx=texture2D(uBloodMap,uv+vec2(px.x*1.5,0.)).r-b.r, gy=texture2D(uBloodMap,uv+vec2(0.,px.y*1.5)).r-b.r;
        float rip=vn(vWP.xz*3.+uTime*.25)-.5;
        BN=normalize(N+vec3(-gx,0.,-gy)*2.6*wet+vec3(rip,0.,vn(vWP.zx*3.4-uTime*.2)-.5)*.07*wet);
        float lo=vn(vWP.xz*.55+3.)*.65+vn(vWP.xz*1.9)*.35; float tone=mix(.74,1.,smoothstep(.47,.5,lo)); float rim=smoothstep(.2,.34,b.r)*(1.-smoothstep(.34,.6,b.r));
        rc=mix(uRed*.4,uRed*(.78+.3*clamp(b.r,0.,1.))*tone*(1.-rim*.4),wet); }
      }
      #elif defined(KIND_CAPE)
      { float lv=uSoak*1.28-.1; float y=1.-vC.y; float e=(vn(vec2(vC.x*14.,vC.y*3.))-.5)*.34+(vn(vec2(vC.x*40.,vC.y*6.))-.5)*.1;
        red=smoothstep(-.015,.03,lv-y+e*(.35+uSoak)); wet=red*.8; rc=uRed*mix(.55,1.,smoothstep(0.,.35,lv-y+e)); }
      #else
      if(uBlood>.002){ float k=vn3(vLP*5.5)*.65+vn3(vLP*17.)*.35; red=smoothstep(0.,.05,uBlood*1.02-k*1.05-.02); wet=red*.8; rc=uRed*(.55+.4*vn3(vLP*9.)); }
      #endif
      if(vMeat>.5){ // cut faces: bone, muscle, fat
        float r=vMeat-1.; float f=vn3(vLP*26.); float g=vn3(vLP*60.);
        vec3 mt=mix(vec3(.30,0.,.012),vec3(.86,.02,.035),smoothstep(.25,.7,f*.7+g*.3));
        mt=mix(mt,vec3(.95,.72,.66),smoothstep(.86,.93,r+.06*(f-.5)));
        float bo=1.-smoothstep(.15,.21,r+.05*(f-.5)); mt=mix(mt,vec3(.96,.9,.82),bo); mt=mix(mt,vec3(.45,.02,.03),1.-smoothstep(.05,.09,r));
        base=mt; rc=mt; red=1.; wet=.85; L=max(L,.55);
      }
      // hatch
      #ifdef KIND_STATIC
      if(N.y>.9&&uJoint>.5){ vec2 q=vWP.xz/2.4; vec2 wb=vec2(vn(vWP.zx*1.7),vn(vWP.xz*1.7+9.))*.035; q+=wb; vec2 id=floor(q); float off=mod(id.y,2.)*.5; q.x+=off; id=floor(q); vec2 f=abs(fract(q)-.5); vec2 fw=fwidth(vWP.xz/2.4);
        vec2 j=smoothstep(vec2(.489)-fw*1.2,vec2(.494),f)*clamp(1.-fw*9.,0.,1.); float jl=max(j.x,j.y); base*=.93+.1*h21(id*3.1+7.); float cr=vn(vWP.xz*.9+id*5.); cr=smoothstep(.012,.0,abs(cr-.5))*step(.72,h21(id+3.)); base=mix(base,uInk,max(jl*.8,cr*.55*(1.-clamp(fw.x*20.,0.,1.)))*(1.-red*.6)); }
      #endif
      vec2 hp;
      #ifdef KIND_STATIC
      vec3 P=vWP, an=abs(N); float F=7.;
      #else
      vec3 P=vLP*uHs, an=abs(vLN); float F=26.; // lines lie on the part's own faces, or they turn to zebra when it bends
      #endif
      { float cd=distance(cameraPosition,vWP); F*=cd<1.6?4.:cd<4.2?2.:1.; }
      hp=an.y>an.x&&an.y>an.z?P.xz:(an.x>an.z?P.zy:P.xy);
      float D=1.-L; float ink=0.;
      ink=max(ink,ln(hp,vec2(.707,.707),F,smoothstep(.22,.75,D)*.62)*step(.2,D));
      ink=max(ink,ln(hp+.37,vec2(-.6,.8),F*1.15,smoothstep(.58,1.,D)*.55)*step(.56,D));
      ink=max(ink,smoothstep(.84,.97,D)*.9); ink*=uHatch*mix(.42,1.,smoothstep(.02,.3,bl));
      vec3 col=base*mix(.72,1.,smoothstep(.1,.75,L));
      col=mix(col,uInk,ink*(1.-red*.55));
      vec3 blood=rc*mix(.5,1.12,smoothstep(.05,.8,L)); blood=mix(blood,uInk*.5+rc*.12,ink*.55);
      col=mix(col,blood,red);
      // wet highlights, drawn as hard ink-style speculars
      vec3 H=normalize(uSun+Vd); float sp=pow(max(dot(BN,H),0.),320.); float fr=pow(1.-max(dot(BN,Vd),0.),4.);
      col+=wet*(smoothstep(.3,.55,sp)*vec3(1.,.86,.84)*.9+fr*vec3(.55,.28,.28)*.45)*smoothstep(.05,.4,L);
      if(uSolid>.5){ float rim=pow(1.-max(dot(N,Vd),0.),2.5); col=mix(col,vec3(.93,.95,1.),smoothstep(.45-.2*uNight,.75-.2*uNight,rim)*(.5+.45*uNight)); }
      col=mix(col,vec3(1.),uFlash); col+=uGlow;
      outgoingLight=col;
      #include <opaque_fragment>`);
  };
  return m;
}

// ---- post: ink outlines from depth, red bloom, vignette, grain, slow-mo drain
const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.scene = new THREE.Scene();
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene.add(this.quad);
    const t = THREE.HalfFloatType;
    const hdr = r.extensions.has('EXT_color_buffer_float') ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: t };
    this.rt = new THREE.WebGLRenderTarget(4, 4, { ...hdr, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.liq = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, format: THREE.RedFormat, depthBuffer: false }); this.b = [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, { ...hdr, depthBuffer: false }));
    const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
    this.bright = mk(`varying vec2 vUv; uniform sampler2D t; void main(){ vec3 c=texture2D(t,vUv).rgb; float s=max(c.r-max(c.g,c.b)*1.3,0.); float w=max(max(c.r,max(c.g,c.b))-1.05,0.);
      gl_FragColor=vec4(c*(smoothstep(.45,.95,s)*.55+w),1.); }`, { t: { value: null } });
    this.blur = mk(`varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec3 c=texture2D(t,vUv).rgb*.227; 
      c+=(texture2D(t,vUv+d*1.38).rgb+texture2D(t,vUv-d*1.38).rgb)*.316; c+=(texture2D(t,vUv+d*3.23).rgb+texture2D(t,vUv-d*3.23).rgb)*.07; gl_FragColor=vec4(c,1.); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.fin = mk(`varying vec2 vUv; uniform sampler2D t,b,z,q; uniform vec2 px,lp; uniform vec3 uRed; uniform float lq; uniform float near,far,time,hurt,red,speed,flash,slow,fade,line; uniform vec3 fogC;
      float lz(float d){ return near*far/(far-d*(far-near)); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
      void main(){ vec2 uv=vUv; vec2 c=uv-.5; 
        vec3 col; float ab=(hurt*.008+flash*.006+red*.0018)*dot(c,c)*4.; col=vec3(texture2D(t,uv+c*ab).r,texture2D(t,uv).g,texture2D(t,uv-c*ab).b);
        float d=texture2D(z,uv).r, Z=lz(d); vec2 o=px*mix(1.35,.8,smoothstep(8.,45.,Z))*line;
        float l=texture2D(z,uv-vec2(o.x,0.)).r,r=texture2D(z,uv+vec2(o.x,0.)).r,u=texture2D(z,uv+vec2(0.,o.y)).r,w=texture2D(z,uv-vec2(0.,o.y)).r;
        float e=(abs(l+r-2.*d)+abs(u+w-2.*d))*Z/near; 
        float edge=smoothstep(.022,.06,e)*(1.-smoothstep(45.,95.,min(Z,min(lz(l),min(lz(r),min(lz(u),lz(w)))))));
        col=mix(col,vec3(.018,.016,.022),edge*.93);
        if(lq>.5){ float D=texture2D(q,uv).r*2.; float th=.34, fw=max(fwidth(D),.02); float a=smoothstep(th-fw,th+fw,D); if(a>.001){ // the cut through the liquid
          vec2 g=vec2(texture2D(q,uv+vec2(lp.x,0.)).r-texture2D(q,uv-vec2(lp.x,0.)).r,texture2D(q,uv+vec2(0.,lp.y)).r-texture2D(q,uv-vec2(0.,lp.y)).r)*2.; float flat_=smoothstep(.9,1.7,D); vec3 n=normalize(vec3(-g*(1.7-flat_),.62)); float df=dot(n,normalize(vec3(-.35,.8,.45)));
          vec3 lc=uRed*(.46+.62*smoothstep(-.3,.9,df)); float sp=pow(max(dot(n,normalize(vec3(-.25,.62,.95))),0.),26.); lc+=smoothstep(.5,.62,sp)*vec3(.95,.74,.72)*smoothstep(th+.12,th+.4,D)*(1.-flat_); lc=mix(vec3(.035,.0,.006),lc,smoothstep(th+.05,th+.05+fw*2.2,D)); col=mix(col,lc,a); } }
        col+=texture2D(b,uv).rgb*1.1;
        float ang=atan(c.y,c.x), sl=h(vec2(floor(ang*70.),floor(time*18.))); float R=length(c*vec2(1.5,1.));
        col=mix(col,vec3(.02),step(.86,sl)*smoothstep(.52,.95,R+sl*.1)*speed*.85);
        float vg=smoothstep(.45,1.15,length(c*vec2(1.25,1.1))); col*=1.-vg*.5;
        float lum=dot(col,vec3(.3,.59,.11));
        col=mix(col,vec3(.5,0.,.01)*(.35+lum),vg*clamp(hurt+red*.55,0.,1.));
        vec3 dr=mix(vec3(lum),col,step(.12,col.r-max(col.g,col.b))); col=mix(col,dr*mix(1.,.86,slow),slow*.8);
        col+=(h(uv*911.+time)-.5)*.04*(.06+lum); col=mix(col,vec3(1.),flash*.55); col=mix(col,vec3(.015,.012,.016),fade);
        gl_FragColor=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),1.); }`,
      { q: { value: null }, lp: { value: new THREE.Vector2() }, lq: { value: 0 }, uRed: inkU.uRed, t: { value: null }, b: { value: null }, z: { value: null }, px: { value: new THREE.Vector2() }, near: { value: .1 }, far: { value: 300 }, time: { value: 0 }, hurt: { value: 0 }, red: { value: 0 }, speed: { value: 0 }, flash: { value: 0 }, slow: { value: 0 }, fade: { value: 0 }, line: { value: 1 }, fogC: { value: new THREE.Color() } });
  }
  size(w, h) { // device pixels
    this.rt.setSize(w, h); const bw = Math.max(2, w >> 2), bh = Math.max(2, h >> 2); this.b.forEach(t => t.setSize(bw, bh)); const lw = Math.max(2, w >> 1), lh = Math.max(2, h >> 1); this.liq.setSize(lw, lh); this.fin.uniforms.lp.value.set(1.5 / lw, 1.5 / lh); this.lpx = [1 / lw, 1 / lh];
    this.fin.uniforms.px.value.set(1 / w, 1 / h); this.fin.uniforms.line.value = Math.max(1, h / 900); this.bw = bw; this.bh = bh;
  }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  render(scene, camera, blood) {
    const r = this.r, f = this.fin.uniforms;
    r.setRenderTarget(this.rt); r.clear(); r.render(scene, camera);
    this.bright.uniforms.t.value = this.rt.texture; this.pass(this.bright, this.b[0]);
    for (let i = 0; i < 3; i++) {
      const k = 1 + i * 1.3;
      this.blur.uniforms.t.value = this.b[0].texture; this.blur.uniforms.d.value.set(k / this.bw, 0); this.pass(this.blur, this.b[1]);
      this.blur.uniforms.t.value = this.b[1].texture; this.blur.uniforms.d.value.set(0, k / this.bh); this.pass(this.blur, this.b[0]);
    }
    const n = blood ? blood.liq.geometry.instanceCount + blood.air.g.instanceCount : 0; f.lq.value = n ? 1 : 0; if (n) { const u = blood.liq.material.uniforms; u.z.value = this.rt.depthTexture; u.px.value.set(...this.lpx); const c = this.cc ||= new THREE.Color(), al = r.getClearAlpha(); r.getClearColor(c); r.setClearColor(0, 0); r.setRenderTarget(this.liq); r.clear(); r.render(blood.liqS, camera); r.setClearColor(c, al); } f.q.value = this.liq.texture;
    f.t.value = this.rt.texture; f.b.value = this.b[0].texture; f.z.value = this.rt.depthTexture; f.near.value = camera.near; f.far.value = camera.far;
    this.pass(this.fin, null);
  }
}
