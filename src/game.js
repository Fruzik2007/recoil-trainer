import * as THREE from 'three';
import {Sky} from 'three/addons/objects/Sky.js';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Pass} from 'three/addons/postprocessing/Pass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';

const $=id=>document.getElementById(id);
const D2R=Math.PI/180,DEG=0.055,KEY='recoil-trainer-v3';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,rnd=(a,b)=>a+Math.random()*(b-a);
const ss=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const tick=()=>new Promise(r=>setTimeout(r,0));
const setLoad=s=>{$('load').textContent=s};

/* ---------- weapons & state ---------- */
function build(n,f){const p=[[0,0]];let x=0,y=0;for(let i=0;i<n-1;i++){const d=f(i);x+=d[0];y+=d[1];p.push([x,y])}return p}
// smooth spray path through [shot,x,y] points (cumulative, in pattern units): no corners between segments
function curve(n,c){const m=c.map((q,k)=>{const a=c[Math.max(0,k-1)],b=c[Math.min(c.length-1,k+1)];return[(b[1]-a[1])/(b[0]-a[0]),(b[2]-a[2])/(b[0]-a[0])]}),p=[];
 for(let i=0,j=0;i<n;i++){while(j<c.length-2&&c[j+1][0]<=i)j++;const A=c[j],B=c[j+1],h=B[0]-A[0],u=(i-A[0])/h,u2=u*u,u3=u2*u;
  p.push([1,2].map(d=>(2*u3-3*u2+1)*A[d]+(u3-2*u2+u)*h*m[j][d-1]+(3*u2-2*u3)*B[d]+(u3-u2)*h*m[j+1][d-1]))}return p}
const SM='#cfcac1',WD='#9b6434';
const G={
 ak:{n:'AK-47',mag:30,rpm:450,cone:.25,bloom:.05,bloomMax:.9,vel:375,dmg:50,fall:[50,200,.6],tone:1500,model:'ak',
  p:curve(30,[[0,0,0],[3,3,-40],[6,5,-72],[11,-7,-102],[16,-27,-126],[21,-22,-144],[26,4,-158],[29,17,-167]]),
  svg:`<path fill="${WD}" d="M2 24L40 19V33L8 44Z"/><rect x="40" y="18" width="58" height="15" fill="${SM}"/><path fill="${SM}" d="M78 33H88L84 50H75Z"/><path fill="${SM}" d="M88 33H98Q106 46 112 58L102 61Q96 48 88 33Z"/><rect x="98" y="20" width="34" height="11" fill="${WD}"/><rect x="98" y="15" width="40" height="4" fill="${SM}"/><rect x="132" y="23" width="62" height="4" fill="${SM}"/><rect x="180" y="15" width="4" height="9" fill="${SM}"/>`},
 lr:{n:'LR-300',mag:30,rpm:500,cone:.2,bloom:.04,bloomMax:.7,vel:562.5,dmg:40,fall:[50,200,.6],tone:1900,model:'lr',
  p:curve(30,[[0,0,0],[4,2,-34],[8,4,-50],[14,-5,-70],[20,4,-88],[25,-2,-100],[29,3,-110]]),
  svg:`<path fill="none" stroke="${SM}" stroke-width="4" d="M4 20H40M4 18V38L40 30"/><rect x="40" y="16" width="62" height="16" fill="${SM}"/><path fill="${SM}" d="M74 32H84L80 50H71Z"/><path fill="${SM}" d="M90 32H102L106 56L94 57Z"/><rect x="102" y="16" width="52" height="14" fill="${SM}"/><rect x="154" y="21" width="40" height="4" fill="${SM}"/><rect x="44" y="11" width="8" height="5" fill="${SM}"/><rect x="150" y="10" width="4" height="6" fill="${SM}"/>`},
 mp5:{n:'MP5',mag:30,rpm:600,cone:.45,bloom:.035,bloomMax:.8,vel:270,dmg:37.5,fall:[20,100,.45],tone:2400,model:'mp5',
  p:curve(30,[[0,0,0],[3,0,-20],[8,4,-33],[14,-3,-48],[20,4,-63],[25,-2,-75],[29,3,-86]]),
  svg:`<path fill="none" stroke="${SM}" stroke-width="3" d="M14 18H46M14 32H46"/><rect x="10" y="14" width="6" height="24" fill="${SM}"/><rect x="46" y="15" width="80" height="15" rx="6" fill="${SM}"/><path fill="${SM}" d="M70 30H80L76 48H67Z"/><path fill="${SM}" d="M96 30H104Q110 42 118 52L111 56Q102 44 96 30Z"/><path fill="${SM}" d="M126 17L154 19V29L126 30Z"/><rect x="154" y="21" width="22" height="6" fill="${SM}"/><circle cx="148" cy="13" r="4" fill="none" stroke="${SM}" stroke-width="2"/><circle cx="54" cy="12" r="4" fill="${SM}"/>`},
 m249:{n:'M249',mag:100,rpm:500,cone:.35,bloom:.03,bloomMax:1,vel:487.5,dmg:65,fall:[60,250,.65],tone:1300,model:'m249',
  p:curve(100,[[0,0,0],[7,4,-63],[15,-6,-86],[30,-26,-128],[50,-6,-146],[70,18,-164],[99,-10,-190]]),
  svg:`<path fill="${SM}" d="M2 20L40 16V34L2 40Z"/><rect x="40" y="12" width="74" height="22" fill="${SM}"/><path fill="${SM}" d="M70 34H80L76 50H67Z"/><rect x="84" y="34" width="28" height="22" rx="2" fill="${SM}"/><path fill="none" stroke="${SM}" stroke-width="3" d="M100 12Q110 2 124 12"/><rect x="114" y="14" width="40" height="10" fill="${SM}"/><rect x="114" y="24" width="80" height="5" fill="${SM}"/><path fill="none" stroke="${SM}" stroke-width="2.5" d="M160 29L150 58M164 29L176 58"/>`},
 thompson:{n:'Thompson',mag:20,rpm:462,cone:.3,bloom:.04,bloomMax:.8,vel:300,dmg:37.5,fall:[20,100,.45],tone:2000,model:'thompson',
  p:curve(20,[[0,0,0],[3,1.5,-19],[8,5,-32],[13,2,-45],[19,8,-61]]),
  svg:`<rect x="2" y="20" width="40" height="14" fill="${WD}"/><rect x="40" y="16" width="64" height="16" fill="${SM}"/><rect x="104" y="21" width="60" height="5" fill="${SM}"/><path fill="${SM}" d="M72 32H82L80 58H71Z"/><path fill="${WD}" d="M44 32H55L50 50H41Z"/><path fill="${WD}" d="M118 26H128L126 48H117Z"/>`},
 smg:{n:'Custom SMG',mag:24,rpm:600,cone:.45,bloom:.035,bloomMax:.8,vel:240,dmg:30,fall:[20,100,.45],tone:2500,model:'smg',
  p:curve(24,[[0,0,0],[3,-1,-18],[8,-4,-30],[14,2,-44],[19,-3,-56],[23,1,-65]]),
  svg:`<path fill="none" stroke="${SM}" stroke-width="3" d="M6 20H44M6 34H44M6 18V36"/><rect x="44" y="16" width="86" height="16" fill="${SM}"/><rect x="130" y="21" width="30" height="5" fill="${SM}"/><path fill="${SM}" d="M92 32H102L100 58H91Z"/><path fill="${SM}" d="M56 32H66Q70 44 72 52L63 54Q60 44 56 32Z"/>`},
 sar:{n:'SAR',mag:16,rpm:343,cone:.2,bloom:.06,bloomMax:.7,vel:375,dmg:40,fall:[50,200,.6],tone:1800,model:'sar',semi:true,
  p:build(16,()=>[0,-9]),
  svg:`<path fill="${WD}" d="M2 24L40 18V34L6 42Z"/><rect x="40" y="18" width="50" height="14" fill="${SM}"/><rect x="90" y="19" width="46" height="12" fill="${WD}"/><rect x="136" y="22" width="58" height="4" fill="${SM}"/><path fill="${SM}" d="M70 32H80L77 46H68Z"/><path fill="${WD}" d="M40 32H52L46 48H36Z"/>`},
 p2:{n:'Пистолет',mag:10,rpm:400,cone:.35,bloom:.07,bloomMax:.9,vel:300,dmg:40,fall:[20,80,.5],tone:2600,model:'p2',semi:true,
  p:build(10,()=>[.3,-11]),
  svg:`<rect x="62" y="14" width="80" height="13" rx="2" fill="${SM}"/><path fill="${SM}" d="M66 27H112L110 32H80L72 58H56L64 30Z"/>`},
 custom:{n:'Свой',mag:30,rpm:500,cone:.25,bloom:.045,bloomMax:.8,vel:375,dmg:45,fall:[50,200,.6],tone:1700,model:'lr',p:null,
  svg:`<path fill="none" stroke="${SM}" stroke-width="3" stroke-dasharray="6 5" d="M30 56L44 40L60 44L76 28L96 30L112 14L134 18L150 6"/><circle cx="30" cy="56" r="5" fill="#E85D3F"/>`}
};
const WK=['ak','lr','mp5','m249','thompson','smg','sar','p2','custom'],DISTS=[10,25,50,75,100,150,200];

let S={w:'ak',dist:25,holo:true,laser:false,muz:'none',bot:false,sens:1,str:1,fov:72,vol:.7,hint:true,ghost:false,kit:'hazmat',inf:false,gfx:'auto',ret:'cyan',kick:1,sight:'holo',drill:'free',map:'summer',tod:'day',mode:'rust',tm:'smooth',tlen:30,tinf:true,gs:false,rs:.5,ads:1,gv:0,dpi:800,cm:20.3,raw:true,days:{},custom:[],hist:[],best:{}};
const DEF=JSON.parse(JSON.stringify(S));
try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&typeof o==='object')Object.assign(S,o);else{const v2=JSON.parse(localStorage.getItem('recoil-trainer-v2')||'{}');if(v2.custom)S.custom=v2.custom}}catch(e){}
const hot=window.claude&&window.claude.hot;
if(hot&&hot.data&&hot.data.w)Object.assign(S,hot.data);
if(hot&&hot.snapshot)hot.snapshot(()=>S);
try{const o=JSON.parse(localStorage.getItem(KEY)||'null');if(o&&!o.sight&&o.holo===false)S.sight='iron';if(o&&o.kit==null&&o.armor===false)S.kit='naked'}catch(e){}
sanitize();
if(!['holo','simple','8x','iron'].includes(S.sight))S.sight='holo';if(!S.days)S.days={};
if(!G[S.w])S.w='ak';if(!DISTS.includes(S.dist))S.dist=25;
// Saved data is checked field by field: anything with the wrong type or out of range falls back to the default,
// so a damaged or tampered record cannot break the page or put markup into it.
function sanitize(){
 const D=DEF,num=(v,d,a,b)=>typeof v==='number'&&isFinite(v)?Math.min(b,Math.max(a,v)):d,pick=(v,l,d)=>l.includes(v)?v:d,isObj=v=>v&&typeof v==='object'&&!Array.isArray(v);
 for(const k of Object.keys(S))if(!(k in D))delete S[k];
 S.sens=num(S.sens,D.sens,.1,3);S.str=num(S.str,D.str,.3,1.8);S.fov=num(S.fov,D.fov,55,90);S.vol=num(S.vol,D.vol,0,1);S.kick=num(S.kick,D.kick,0,2);
 S.rs=num(S.rs,D.rs,.01,10);S.ads=num(S.ads,D.ads,.1,3);S.gv=num(S.gv,0,0,1);S.dpi=num(S.dpi,D.dpi,100,32000);S.cm=num(S.cm,D.cm,3,300);
 S.muz=pick(S.muz,['none','brake','sil'],D.muz);S.gfx=pick(S.gfx,['auto','high','med','low'],D.gfx);S.ret=pick(S.ret,['cyan','red','green'],D.ret);
 S.drill=pick(S.drill,['free','f8','strafe','react','sw','burst','tr'],D.drill);S.map=pick(S.map,['summer','winter','desert','monument','forest','beach'],D.map);S.kit=pick(S.kit,['naked','burlap','hazmat','road','metal'],D.kit);S.tod=pick(S.tod,['day','eve','cloud'],D.tod);
 S.mode=pick(S.mode,['rust','track'],D.mode);S.tm=pick(S.tm,['smooth','reactive','sphere','speed','flick'],D.tm);S.tlen=pick(S.tlen,[30,60,0],D.tlen);S.tar=pick(S.tar,['grid','studio','open'],'grid');S.tball=pick(S.tball,['std','micro','jump'],'std');
 S.w=pick(S.w,WK,D.w);S.dist=pick(S.dist,DISTS,D.dist);S.sight=pick(S.sight,['holo','simple','8x','iron'],D.sight);
 for(const k of ['holo','laser','bot','hint','ghost','inf','tinf','gs','raw'])if(typeof S[k]!=='boolean')S[k]=D[k];
 const days={};if(isObj(S.days))for(const [k,v] of Object.entries(S.days))if(/^\d{4}-\d{2}-\d{2}$/.test(k)&&isObj(v))days[k]={n:num(v.n,0,0,1e6),sh:num(v.sh,0,0,1e7),hit:num(v.hit,0,0,1e7),hd:num(v.hd,0,0,1e7),ttk:Math.round(num(v.ttk,0,0,1e5))};S.days=days;
 S.custom=Array.isArray(S.custom)?S.custom.filter(q=>Array.isArray(q)&&q.length===2&&q.every(x=>typeof x==='number'&&isFinite(x))).slice(0,60).map(([x,y])=>[Math.min(110,Math.max(-110,x)),Math.min(20,Math.max(-200,y))]):[];
 S.hist=Array.isArray(S.hist)?S.hist.filter(isObj).slice(0,50):[];
 const best={};if(isObj(S.best))for(const [k,v] of Object.entries(S.best))if(/^[\w:.@-]{1,40}$/.test(k)&&typeof v==='number'&&isFinite(v))best[k]=v;S.best=best;
}
function save(){try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}}
function resample(c,n){const a=[[0,0]].concat(c),m=a.length-1,o=[];for(let i=0;i<n;i++){const t=i/(n-1)*m,j=Math.min(m-1,Math.floor(t)),f=t-j;o.push([a[j][0]+(a[j+1][0]-a[j][0])*f,a[j][1]+(a[j+1][1]-a[j][1])*f])}return o}
const hasCustom=()=>S.custom&&S.custom.length>=2;
const W_=()=>G[S.w];
function pts(){if(S.w==='custom')return hasCustom()?resample(S.custom,30):G.ak.p;return G[S.w].p}

/* ---------- renderer ---------- */
const host=$('rg'),canvas=$('cv');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:false,stencil:true,powerPreference:'high-performance'})}
catch(e){$('load').textContent='WebGL недоступен в этом браузере.';throw e}
window.__rt3=1;
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
renderer.autoClear=false;
const ANISO=renderer.capabilities.getMaxAnisotropy();
const scene=new THREE.Scene(),vmScene=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(72,1,.05,3000);cam.rotation.order='YXZ';
const vmCam=new THREE.PerspectiveCamera(58,1,.01,25);
scene.fog=new THREE.FogExp2(0xa9b3b8,.0007);

/* ---------- procedural noise & PBR texture generator ---------- */
function rng(seed){let s=seed>>>0||1;return()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296)}
function perlin(seed){
 const r=rng(seed),p=new Uint8Array(512),q=[...Array(256).keys()];
 for(let i=255;i>0;i--){const j=Math.floor(r()*(i+1));[q[i],q[j]]=[q[j],q[i]]}
 for(let i=0;i<512;i++)p[i]=q[i&255];
 const gx=new Float32Array(256),gy=new Float32Array(256);for(let i=0;i<256;i++){const a=r()*Math.PI*2;gx[i]=Math.cos(a);gy[i]=Math.sin(a)}
 return(x,y,px,py)=>{
  const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y;
  const x0=((X%px)+px)%px,y0=((Y%py)+py)%py,x1=(x0+1)%px,y1=(y0+1)%py;
  const a0=p[p[x0]+y0],b0=p[p[x1]+y0],c0=p[p[x0]+y1],e0=p[p[x1]+y1];
  const a=gx[a0]*fx+gy[a0]*fy,b=gx[b0]*(fx-1)+gy[b0]*fy,c=gx[c0]*fx+gy[c0]*(fy-1),e=gx[e0]*(fx-1)+gy[e0]*(fy-1);
  const u=fx*fx*fx*(fx*(fx*6-15)+10),v=fy*fy*fy*(fy*(fy*6-15)+10);
  return (a+(b-a)*u+(c-a)*v+(a-b-c+e)*u*v)*1.45;
 };
}
const NZ=[perlin(11),perlin(23),perlin(37),perlin(51),perlin(73),perlin(97)];
function fbm(n,u,v,fx,fy,oct,g=.5){let a=1,s=0,t=0;for(let o=0;o<oct;o++){s+=a*n(u*fx,v*fy,fx,fy);t+=a;a*=g;fx*=2;fy*=2}return s/t}
const mask=s=>new Float32Array(s*s);
function line(M,s,x0,y0,x1,y1,w,val){const n=Math.ceil(Math.hypot(x1-x0,y1-y0)*s)+1;for(let i=0;i<=n;i++){const t=i/n,x=Math.round((x0+(x1-x0)*t)*s),y=Math.round((y0+(y1-y0)*t)*s);for(let dy=-w;dy<=w;dy++)for(let dx=-w;dx<=w;dx++){const f=1-Math.hypot(dx,dy)/(w+1);if(f<=0)continue;const k=(((y+dy)%s+s)%s)*s+(((x+dx)%s+s)%s);M[k]=Math.max(M[k],f*val)}}}
function blob(M,s,cx,cy,r,val){const R=Math.max(.6,r*s),X=Math.round(cx*s),Y=Math.round(cy*s);for(let dy=-Math.ceil(R);dy<=R;dy++)for(let dx=-Math.ceil(R);dx<=R;dx++){const d=Math.hypot(dx,dy)/R;if(d>1)continue;const k=(((Y+dy)%s+s)%s)*s+(((X+dx)%s+s)%s);M[k]=Math.max(M[k],(1-d*d)*val)}}
function dtex(data,s,srgb){const t=new THREE.DataTexture(data,s,s,THREE.RGBAFormat,THREE.UnsignedByteType);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=ANISO;if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.needsUpdate=true;return t}
const O_={h:0,r:0,g:0,b:0,ao:1,ro:1,me:0};
function gen(s,fn,bump){
 const n=s*s,H=new Float32Array(n),C=new Uint8Array(n*4),R=new Uint8Array(n*4),N=new Uint8Array(n*4);
 for(let y=0;y<s;y++){const v=(y+.5)/s;for(let x=0;x<s;x++){const u=(x+.5)/s,i=y*s+x;O_.ao=1;O_.me=0;fn(u,v,i,O_);H[i]=O_.h;const j=i*4;
  C[j]=clamp(O_.r,0,1)*255;C[j+1]=clamp(O_.g,0,1)*255;C[j+2]=clamp(O_.b,0,1)*255;C[j+3]=255;
  R[j]=clamp(O_.ao,0,1)*255;R[j+1]=clamp(O_.ro,.02,1)*255;R[j+2]=clamp(O_.me,0,1)*255;R[j+3]=255}}
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){
  const i=y*s+x,dx=H[y*s+(x+1)%s]-H[y*s+(x-1+s)%s],dy=H[((y+1)%s)*s+x]-H[((y-1+s)%s)*s+x];
  let nx=-dx*bump,ny=-dy*bump,nz=1;const l=Math.hypot(nx,ny,nz);nx/=l;ny/=l;nz/=l;
  const j=i*4;N[j]=(nx*.5+.5)*255;N[j+1]=(ny*.5+.5)*255;N[j+2]=(nz*.5+.5)*255;N[j+3]=255}
 return{map:dtex(C,s,true),orm:dtex(R,s,false),nrm:dtex(N,s,false)};
}
function ctex(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;return t}

/* texture recipes */
function steelGen(s,cyl,base,tint,bare,seed,rBase=.35,mBase=.85){
 const r=rng(seed),SC=mask(s);
 for(let i=0;i<90;i++){const x=r(),y=r(),a=r()*Math.PI*2,l=r()*.14+.02;line(SC,s,x,y,x+Math.cos(a)*l,y+Math.sin(a)*l,0,r()*.7+.3)}
 return gen(s,(u,v,i,o)=>{
  const m=fbm(NZ[0],u,v,4,4,4),f=NZ[1](u*128,v*128,128,128),f2=NZ[5](u*256,v*256,256,256);
  const e=cyl?Math.min(v,1-v):Math.min(u,1-u,v,1-v);
  const w=Math.max(ss(.05,0,e+m*.035),SC[i]*.85);
  const c=base*(1+m*.3+f*.06);
  const bb=.85+f*.12;
  o.h=.5+f*.1+f2*.05-SC[i]*.4-w*.08;
  o.r=lerp(c*tint[0],bare[0]*bb,w);o.g=lerp(c*tint[1],bare[1]*bb,w);o.b=lerp(c*tint[2],bare[2]*bb,w);
  o.ro=lerp(rBase+f*.07+m*.05+f2*.03,.2,w);o.me=lerp(mBase,1,w);o.ao=1-SC[i]*.2;
 },2.2);
}
function woodGen(s){
 const r=rng(5),CH=mask(s);
 for(let i=0;i<60;i++){const ed=r()<.5;const x=ed?(r()<.5?r()*.05:1-r()*.05):r(),y=ed?r():(r()<.5?r()*.05:1-r()*.05);blob(CH,s,x,y,r()*.018+.004,1)}
 return gen(s,(u,v,i,o)=>{
  const w=fbm(NZ[2],u,v,2,4,3),rings=Math.sin((v*16+w*2.4+NZ[3](u*4,v*4,4,4)*.7)*Math.PI*2)*.5+.5,fib=NZ[4](u*8,v*192,8,192)*.5+.5,pore=NZ[5](u*32,v*256,32,256);
  const e=Math.min(u,1-u,v,1-v),oil=ss(.14,0,e),ch=CH[i];
  const t=rings*.55+fib*.45;
  let rr=lerp(.24,.44,t),gg=lerp(.1,.2,t),bb=lerp(.045,.09,t);
  rr*=1-oil*.38;gg*=1-oil*.42;bb*=1-oil*.42;
  o.r=lerp(rr,.62,ch*.8);o.g=lerp(gg,.46,ch*.8);o.b=lerp(bb,.3,ch*.8);
  o.h=.5+fib*.12+rings*.06-ch*.5-Math.max(0,pore)*.08;o.ro=lerp(.43+fib*.05,.86,ch);o.me=0;o.ao=1-ch*.15;
 },2.6);
}
function polyGen(s,col,ro,seed){return gen(s,(u,v,i,o)=>{
 const f=NZ[1](u*96,v*96,96,96),f2=NZ[2](u*256,v*256,256,256),m=fbm(NZ[seed%6],u,v,4,4,3),e=Math.min(u,1-u,v,1-v),w=ss(.03,0,e+m*.02)*.6;
 const k=1+m*.15+f*.06+w*.9;o.r=col[0]*k;o.g=col[1]*k;o.b=col[2]*k;
 o.h=.5+f*.25+f2*.15;o.ro=ro+f*.05-w*.15;o.me=0;
},3)}
function bakeGen(s){return gen(s,(u,v,i,o)=>{
 const wu=u+fbm(NZ[0],u,v,3,3,3)*.25,m=fbm(NZ[3],wu,v,3,3,4)*.5+.5,f=NZ[1](u*128,v*128,128,128),e=Math.min(u,1-u,v,1-v),w=ss(.04,0,e+f*.01);
 o.r=lerp(.13,.26,m)+w*.12;o.g=lerp(.045,.09,m)+w*.06;o.b=lerp(.03,.055,m)+w*.04;o.h=.5+f*.06;o.ro=.32+f*.05+w*.25;o.me=0;
},1.5)}
function brassGen(s){return gen(s,(u,v,i,o)=>{const m=fbm(NZ[2],u,v,4,4,4),f=NZ[1](u*64,v*64,64,64);const k=.88+m*.18;o.r=.84*k;o.g=.63*k;o.b=.31*k;o.h=.5+f*.05;o.ro=.22+m*.12;o.me=1},1)}
function clothGen(s,c1,c2,seed,weave=128){return gen(s,(u,v,i,o)=>{
 const m=fbm(NZ[seed%6],u,v,4,4,4)*.5+.5,f=NZ[(seed+1)%6](u*64,v*64,64,64);
 const wx=Math.sin(u*Math.PI*2*weave)*.5+.5,wy=Math.sin(v*Math.PI*2*weave)*.5+.5,wv=(Math.floor(u*weave*2)+Math.floor(v*weave*2))%2?wx:wy;
 const t=m*.8+f*.1;o.r=lerp(c1[0],c2[0],t)*(.9+wv*.14);o.g=lerp(c1[1],c2[1],t)*(.9+wv*.14);o.b=lerp(c1[2],c2[2],t)*(.9+wv*.14);
 o.h=.5+wv*.35+m*.15;o.ro=.94;o.me=0;o.ao=.85+wv*.15;
},2)}
function vestGen(s,col=[.31,.30,.23]){return gen(s,(u,v,i,o)=>{
 const m=fbm(NZ[4],u,v,4,4,4)*.5+.5,f=NZ[0](u*96,v*96,96,96),band=(v*8)%1,web=band<.38?1:0,stitch=web&&(Math.abs(band-.03)<.012||Math.abs(band-.35)<.012)?1:0,col=(u*16)%1<.06&&web?1:0;
 const k=(.85+m*.25)*(web?1.08:.92)*(1-stitch*.3)*(1-col*.25);
 o.r=col[0]*k;o.g=col[1]*k;o.b=col[2]*k;o.h=.4+web*.35+f*.08-stitch*.15-col*.1;o.ro=.93;o.me=0;o.ao=web?1:.8;
},3)}
function paintGen(s,col,rust,seed,ro=.55){const r=rng(seed),SC=mask(s);for(let i=0;i<60;i++){const x=r(),y=r(),a=r()*6.28,l=r()*.1+.02;line(SC,s,x,y,x+Math.cos(a)*l,y+Math.sin(a)*l,0,r()*.8+.2)}
 return gen(s,(u,v,i,o)=>{
  const m=fbm(NZ[seed%6],u,v,4,4,5),f=NZ[(seed+2)%6](u*96,v*96,96,96),rm=ss(.55-rust*.6,.75-rust*.6,fbm(NZ[(seed+3)%6],u,v,3,3,5)*.5+.5+(1-v)*rust*.25+SC[i]*.4);
  const k=.88+m*.22;const rc=[.42+f*.08,.22+f*.04,.1];
  o.r=lerp(col[0]*k,rc[0],rm);o.g=lerp(col[1]*k,rc[1],rm);o.b=lerp(col[2]*k,rc[2],rm);
  o.r=lerp(o.r,.45,SC[i]*(1-rm)*.6);o.g=lerp(o.g,.45,SC[i]*(1-rm)*.6);o.b=lerp(o.b,.46,SC[i]*(1-rm)*.6);
  o.h=.5+m*.08+rm*(f*.3+.1)-SC[i]*.2;o.ro=lerp(ro+f*.05,.92,rm);o.me=SC[i]*(1-rm)*.8;
 },2.5)}
function concreteGen(s){
 const r=rng(9),P=mask(s),CR=mask(s),CH=mask(s),DR=new Float32Array(s),RU=new Float32Array(s);
 for(let i=0;i<6500;i++)blob(P,s,r(),r(),(r()*2.4+.5)/s,r()*.8+.2);
 for(let i=0;i<9;i++){let x=r(),y=r()*.6+.4;for(let k=0;k<30;k++){const nx=x+(r()-.5)*.035,ny=y-(r()*.025+.004);line(CR,s,x,y,nx,ny,0,1);x=nx;y=ny;if(r()<.08){let bx=x,by=y;for(let q=0;q<8;q++){const ax=bx+(r()-.5)*.03,ay=by-(r()*.02);line(CR,s,bx,by,ax,ay,0,.7);bx=ax;by=ay}}}}
 for(let i=0;i<70;i++){const side=r()*4|0,t=r(),d=r()*.025;const x=side<2?t:(side===2?d:1-d),y=side<2?(side?d:1-d):t;blob(CH,s,x,y,r()*.03+.006,1)}
 for(let i=0;i<34;i++){const c=r(),w=r()*.012+.002,a=r()*.9+.1;for(let x=0;x<s;x++){let d=Math.abs(x/s-c);d=Math.min(d,1-d);DR[x]+=a*Math.exp(-((d/w)**2))}}
 for(const c of [r(),r(),r()]){for(let x=0;x<s;x++){let d=Math.abs(x/s-c);d=Math.min(d,1-d);RU[x]+=Math.exp(-((d/.008)**2))}}
 return gen(s,(u,v,i,o)=>{
  const x=i%s,m=fbm(NZ[0],u,v,4,4,5),f=NZ[1](u*96,v*96,96,96),f2=NZ[2](u*256,v*256,256,256);
  const drip=Math.min(1,DR[x]*.6)*ss(.05,.95,v+m*.35),rust=Math.min(1,RU[x])*ss(.45,.98,v+m*.15);
  const e=Math.min(u,1-u,v,1-v),chip=Math.max(CH[i],ss(.025,0,e+m*.03)*.7),pore=P[i],cr=CR[i];
  let c=.58*(1+m*.16+f*.05+f2*.03);
  let rr=c,gg=c*.975,bb=c*.93;
  rr*=1-drip*.3;gg*=1-drip*.32;bb*=1-drip*.35;
  rr=lerp(rr,.48,rust*.7);gg=lerp(gg,.28,rust*.7);bb=lerp(bb,.15,rust*.7);
  rr=lerp(rr,.7,chip*.8);gg=lerp(gg,.68,chip*.8);bb=lerp(bb,.64,chip*.8);
  const dk=1-pore*.5-cr*.65;o.r=rr*dk;o.g=gg*dk;o.b=bb*dk;
  o.h=.55+m*.18+f*.07+f2*.04-pore*.5-cr*.7-chip*.4;o.ro=clamp(.84+drip*.06+f2*.04,0,1);o.ao=1-pore*.45-cr*.5;o.me=0;
 },4);
}
function laneGen(s){
 const r=rng(3),GR=mask(s);for(let i=0;i<14000;i++)blob(GR,s,r(),r(),(r()*2.6+.7)/s,r()*.6+.4);
 return gen(s,(u,v,i,o)=>{
  const m=fbm(NZ[2],u,v,2,8,5),f=NZ[3](u*64,v*64,64,64),wn=fbm(NZ[4],u,v,3,6,4);
  const rut=Math.exp(-(((u-.3)/.055)**2))+Math.exp(-(((u-.7)/.055)**2)),q=rut*.6+wn*.75;
  const wet=ss(.12,.4,q),pud=ss(.42,.52,q),g=GR[i]*(1-pud);
  let h=.5+m*.25+f*.05-rut*.25+g*.35;h=lerp(h,.28,pud);
  const k=.8+m*.3;let rr=.40*k,gg=.31*k,bb=.22*k;
  rr=lerp(rr,.36+f*.06,g*.8);gg=lerp(gg,.34+f*.06,g*.8);bb=lerp(bb,.31+f*.06,g*.8);
  const dk=lerp(1,.55,wet);rr*=dk;gg*=dk;bb*=dk;
  o.r=lerp(rr,.17,pud);o.g=lerp(gg,.16,pud);o.b=lerp(bb,.15,pud);
  o.h=h;o.ro=lerp(lerp(.93,.5,wet),.03,pud);o.ao=1-g*.1;o.me=0;
 },3.2);
}
function groundGen(s){return gen(s,(u,v,i,o)=>{
 const m=fbm(NZ[0],u,v,4,4,5),f=NZ[1](u*128,v*128,128,128),g=NZ[2](u*256,v*256,256,256),soil=ss(.05,.4,fbm(NZ[3],u,v,3,3,4));
 const t=clamp(m*.5+.5+f*.25,0,1);
 const gr=[lerp(.20,.37,t),lerp(.24,.37,t),lerp(.08,.15,t)],so=[.36+f*.05,.28+f*.04,.19];
 o.r=lerp(gr[0],so[0],soil);o.g=lerp(gr[1],so[1],soil);o.b=lerp(gr[2],so[2],soil);
 o.h=.5+f*.2+g*.15+m*.1;o.ro=.93;o.ao=.82+f*.18;o.me=0;
},2.5)}
function plankGen(s){const r=rng(7),CR=mask(s),NL=mask(s);for(let i=0;i<14;i++){const x=r();line(CR,s,x,r(),x+(r()-.5)*.02,r(),0,1)}for(const y of [.07,.93])for(const x of [.35,.65])blob(NL,s,x,y,.012,1);
 return gen(s,(u,v,i,o)=>{
  const fib=NZ[4](u*8,v*128,8,128)*.5+.5,m=fbm(NZ[2],u,v,3,6,4),ring=Math.sin((u*10+m*1.5)*Math.PI*2)*.5+.5;
  const t=clamp(fib*.5+ring*.3+m*.3,0,1),k=1-CR[i]*.55;
  let rr=lerp(.36,.6,t)*k,gg=lerp(.31,.53,t)*k,bb=lerp(.25,.44,t)*k;
  o.r=lerp(rr,.32,NL[i]);o.g=lerp(gg,.16,NL[i]);o.b=lerp(bb,.08,NL[i]);
  o.h=.5+fib*.2+ring*.08-CR[i]*.6-NL[i]*.3;o.ro=.86;o.ao=1-CR[i]*.4;o.me=NL[i]*.3;
 },3)}
function corrGen(s){return gen(s,(u,v,i,o)=>{
 const m=fbm(NZ[0],u,v,4,4,5),f=NZ[1](u*96,v*96,96,96),rm=ss(.5,.68,fbm(NZ[2],u,v,3,3,5)*.5+.5+(1-v)*.22);
 const wave=Math.sin(u*Math.PI*2*10)*.5+.5,k=.82+m*.25+f*.05;
 o.r=lerp(.56*k,.44+f*.08,rm);o.g=lerp(.58*k,.23+f*.04,rm);o.b=lerp(.6*k,.1,rm);
 o.h=wave*.9+rm*f*.15;o.ro=lerp(.4+f*.06,.92,rm);o.me=lerp(.85,.1,rm);o.ao=.75+wave*.25;
},6)}
function burlapGen(s){return gen(s,(u,v,i,o)=>{
 const m=fbm(NZ[3],u,v,4,4,4),f=NZ[0](u*48,v*48,48,48),a=Math.sin(u*Math.PI*2*64),b=Math.sin(v*Math.PI*2*64),w=(a*(b>0?1:-1)+b*(a>0?1:-1))*.25+.5;
 const k=(.82+m*.25)*(.85+w*.25);o.r=.56*k;o.g=.48*k;o.b=.33*k;o.h=w*.7+f*.1;o.ro=.98;o.ao=.75+w*.25;o.me=0;
},3)}
function barkGen(s){return gen(s,(u,v,i,o)=>{
 const n=NZ[3](u*12,v*3,12,3),ridge=1-Math.abs(n),m=fbm(NZ[1],u,v,6,3,4)*.5+.5,f=NZ[2](u*64,v*32,64,32);
 const t=clamp(ridge*.7+m*.3,0,1);o.r=lerp(.14,.42,t);o.g=lerp(.1,.35,t);o.b=lerp(.08,.29,t);
 o.h=ridge*.7+m*.2+f*.08;o.ro=.95;o.ao=.55+ridge*.45;o.me=0;
},5)}
function hazmatGen(s){return gen(s,(u,v,i,o)=>{
 const m=fbm(NZ[0],u,v,4,4,4)*.5+.5,cr=NZ[2](u*6,v*24,6,24),cr2=NZ[3](u*14,v*40,14,40),f=NZ[1](u*128,v*128,128,128),dirt=ss(.6,.88,fbm(NZ[4],u,v,3,3,4)*.5+.5);
 const crease=Math.abs(cr)*.6+Math.abs(cr2)*.4,k=(.9+m*.14)*(1-crease*.22);
 o.r=lerp(.86*k,.42,dirt*.45);o.g=lerp(.64*k,.36,dirt*.45);o.b=lerp(.05*k,.14,dirt*.45);
 o.h=.5-crease*.6+f*.03+m*.1;o.ro=.46+crease*.14+dirt*.3+f*.03;o.me=0;o.ao=1-crease*.3;
},3.5)}
function rubberGen(s){const r=rng(21),SC=mask(s);for(let i=0;i<50;i++){const x=r(),y=r(),a=r()*6.28,l=r()*.08+.01;line(SC,s,x,y,x+Math.cos(a)*l,y+Math.sin(a)*l,0,r()*.6+.2)}
 return gen(s,(u,v,i,o)=>{const m=fbm(NZ[5],u,v,6,6,4),f=NZ[1](u*160,v*160,160,160);const k=.035*(1+m*.25)+SC[i]*.05;o.r=k;o.g=k;o.b=k*1.05;o.h=.5+f*.12+m*.1-SC[i]*.2;o.ro=.6+m*.08+SC[i]*.2;o.me=0},2)}
function knitGen(s){return gen(s,(u,v,i,o)=>{const rib=Math.abs(Math.sin(u*Math.PI*48)),f=NZ[0](u*64,v*64,64,64);const k=.09*(.8+rib*.4+f*.1);o.r=k;o.g=k;o.b=k*1.05;o.h=rib*.6+f*.1;o.ro=.97;o.me=0;o.ao=.7+rib*.3},3)}
function leatherGen(s,col){return gen(s,(u,v,i,o)=>{const m=fbm(NZ[1],u,v,8,8,4),c=Math.abs(NZ[4](u*24,v*24,24,24));const k=.88+m*.2;o.r=col[0]*k;o.g=col[1]*k;o.b=col[2]*k;o.h=.5+m*.3-c*.25;o.ro=.62+m*.1;o.me=0;o.ao=1-c*.2},3)}

/* generate everything */
const T={};
const steps=[
 ['оружейная сталь',()=>{T.steel=steelGen(1024,false,.21,[1,1.04,1.12],[.76,.76,.78],1);T.steelC=steelGen(512,true,.21,[1,1.04,1.12],[.76,.76,.78],2);T.bare=steelGen(256,true,.62,[1,1,1.02],[.8,.8,.82],3,.28,1)}],
 ['дерево с лаком',()=>{T.wood=woodGen(1024)}],
 ['полимер и бакелит',()=>{T.poly=polyGen(512,[.06,.06,.065],.68,1);T.bake=bakeGen(512);T.olive=polyGen(256,[.27,.28,.19],.75,2);T.brass=brassGen(256)}],
 ['корпус голо',()=>{T.holo=steelGen(512,false,.16,[1,1,1.03],[.82,.82,.84],4,.46,.55)}],
 ['перчатки и костюм химзащиты',()=>{T.glove=leatherGen(256,[.13,.12,.11]);T.sleeve=clothGen(512,[.24,.26,.18],[.36,.37,.26],1);T.hazmat=hazmatGen(1024);T.rubber=rubberGen(512);T.vestBlk=vestGen(512,[.075,.075,.08])}],
 ['бетон',()=>{T.concrete=concreteGen(1024)}],
 ['грязь и колеи',()=>{T.lane=laneGen(1024)}],
 ['трава и почва',()=>{T.ground=groundGen(1024)}],
 ['доски, металл, мешки',()=>{T.plank=plankGen(512);T.corr=corrGen(512);T.burlap=burlapGen(512);T.barrel=paintGen(512,[.17,.25,.29],.7,4);T.tank=paintGen(512,[.58,.6,.58],.2,5,.4);T.plate=paintGen(256,[.24,.25,.2],.12,6,.5);T.rebar=paintGen(256,[.3,.17,.08],1,7,.9)}],
 ['кора и хвоя',()=>{T.bark=barkGen(512)}],
 ['одежда манекена',()=>{T.hoodie=clothGen(512,[.1,.105,.115],[.17,.175,.19],3);T.pants=clothGen(512,[.15,.14,.12],[.23,.21,.18],4);T.boot=leatherGen(256,[.27,.15,.08])}],
];
for(const [n,f] of steps){setLoad('Генерирую PBR-текстуры: '+n+'…');await tick();f()}
setLoad('Собираю сцену…');await tick();

T.needles=ctex(512,256,(g,w,h)=>{
 g.clearRect(0,0,w,h);
 for(let k=0;k<3;k++){const y0=h/2+(k-1)*h*.28;g.strokeStyle='#3a2a1c';g.lineWidth=4-k;g.beginPath();g.moveTo(0,h/2);g.quadraticCurveTo(w*.4,y0,w*.98,y0+rnd(-10,10));g.stroke();
  for(let i=0;i<260;i++){const t=Math.random(),x=t*w*.97,y=h/2+(y0-h/2)*t*t+rnd(-3,3),a=rnd(-.9,.9)+(Math.random()<.5?Math.PI/2:-Math.PI/2)*.7,l=rnd(16,34)*(1-t*.45);
   const c=Math.random();g.strokeStyle=`rgb(${(28+c*30)|0},${(48+c*40)|0},${(22+c*18)|0})`;g.lineWidth=rnd(1.5,2.6);g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*l*.5+l*.3,y+Math.sin(a)*l);g.stroke()}}
});
T.hole=ctex(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,30);r.addColorStop(0,'rgba(8,6,5,1)');r.addColorStop(.22,'rgba(14,12,10,.96)');r.addColorStop(.33,'rgba(70,64,56,.75)');r.addColorStop(.6,'rgba(60,55,50,.25)');r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.fillRect(0,0,64,64);g.strokeStyle='rgba(20,18,15,.6)';for(let i=0;i<7;i++){const a=Math.random()*6.28;g.beginPath();g.moveTo(32+Math.cos(a)*7,32+Math.sin(a)*7);g.lineTo(32+Math.cos(a)*rnd(14,27),32+Math.sin(a)*rnd(14,27));g.stroke()}});
T.soft=ctex(64,64,(g)=>{const r=g.createRadialGradient(32,32,0,32,32,32);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.35,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,64,64)});T.soft.colorSpace=THREE.NoColorSpace;
T.smoke=ctex(128,128,(g)=>{for(let i=0;i<40;i++){const x=rnd(30,98),y=rnd(30,98),rr=rnd(10,34);const r=g.createRadialGradient(x,y,0,x,y,rr);r.addColorStop(0,'rgba(255,255,255,.22)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128)}});T.smoke.colorSpace=THREE.NoColorSpace;
T.flash=ctex(128,128,(g)=>{g.translate(64,64);for(let i=0;i<7;i++){g.rotate(Math.PI*2/7+rnd(-.2,.2));const gr=g.createLinearGradient(0,0,60,0);gr.addColorStop(0,'rgba(255,240,200,1)');gr.addColorStop(1,'rgba(255,140,40,0)');g.fillStyle=gr;g.beginPath();g.moveTo(0,-7);g.lineTo(rnd(42,62),0);g.lineTo(0,7);g.fill()}const r=g.createRadialGradient(0,0,0,0,0,34);r.addColorStop(0,'rgba(255,250,230,1)');r.addColorStop(.5,'rgba(255,180,80,.6)');r.addColorStop(1,'rgba(255,120,30,0)');g.fillStyle=r;g.fillRect(-64,-64,128,128)});
const RETC={cyan:['#46e3ff','rgba(30,190,255,.95)'],red:['#ff3a2a','rgba(255,40,20,.95)'],green:['#62ff4c','rgba(60,255,40,.95)']};
function drawRet(){const g=T.reticle.image.getContext('2d'),[c,sh]=RETC[S.ret]||RETC.cyan;g.clearRect(0,0,256,256);g.shadowColor=sh;g.shadowBlur=6;g.strokeStyle=c;g.lineWidth=5;g.beginPath();g.arc(128,128,76,0,7);g.stroke();g.fillStyle=c;g.beginPath();g.arc(128,128,5.5,0,7);g.fill();T.reticle.needsUpdate=true;
 if(T.reticleS){const q=T.reticleS.image.getContext('2d');q.clearRect(0,0,256,256);q.shadowColor=sh;q.shadowBlur=6;q.fillStyle=c;q.beginPath();q.arc(128,128,9,0,7);q.fill();q.strokeStyle=c;q.lineWidth=6;q.beginPath();for(const [a,b,x,y] of [[128,34,128,72],[128,184,128,222],[34,128,72,128],[184,128,222,128]]){q.moveTo(a,b);q.lineTo(x,y)}q.stroke();T.reticleS.needsUpdate=true}}
T.reticle=ctex(256,256,(g)=>{g.shadowColor='rgba(255,40,20,.9)';g.shadowBlur=8;g.strokeStyle='#ff3426';g.lineWidth=6;g.beginPath();g.arc(128,128,92,0,7);g.stroke();g.fillStyle='#ff3426';g.beginPath();g.arc(128,128,7,0,7);g.fill()});
T.reticleS=ctex(256,256,()=>{});drawRet();
T.glint=ctex(128,128,(g,w,h)=>{const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'rgba(255,255,255,0)');gr.addColorStop(.4,'rgba(255,255,255,0)');gr.addColorStop(.45,'rgba(255,240,220,.5)');gr.addColorStop(.5,'rgba(255,255,255,.06)');gr.addColorStop(.6,'rgba(255,230,210,.2)');gr.addColorStop(.64,'rgba(255,255,255,0)');g.fillStyle=gr;g.fillRect(0,0,w,h)});
function signTex(txt){return ctex(256,128,(g,w,h)=>{g.fillStyle='#e6dfcc';g.fillRect(0,0,w,h);for(let i=0;i<500;i++){g.fillStyle=`rgba(${120+Math.random()*60|0},${100+Math.random()*50|0},70,${Math.random()*.3})`;g.fillRect(Math.random()*w,Math.random()*h,2,2)}g.strokeStyle='#2a2520';g.lineWidth=10;g.strokeRect(5,5,w-10,h-10);g.fillStyle='#1d1a16';g.font='700 70px "Chakra Petch",Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(txt,w/2,h/2+4)})}

/* material helper: every material gets color + normal + ORM maps */
function M(set,o={}){
 const {rep=[1,1],ns=1,phys=false,...rest}=o;
 const t=k=>{const x=set[k].clone();x.repeat.set(rep[0],rep[1]);x.needsUpdate=true;return x};
 const orm=t('orm');
 const P={map:t('map'),normalMap:t('nrm'),normalScale:new THREE.Vector2(ns,ns),roughnessMap:orm,metalnessMap:orm,aoMap:orm,aoMapIntensity:.9,roughness:1,metalness:1,...rest};
 return phys?new THREE.MeshPhysicalMaterial(P):new THREE.MeshStandardMaterial(P);
}
const MT={
 steel:M(T.steel),steelC:M(T.steelC),bare:M(T.bare),
 wood:M(T.wood,{phys:true,clearcoat:.45,clearcoatRoughness:.35}),
 poly:M(T.poly),dark:M(T.poly,{color:0x555555}),bake:M(T.bake,{phys:true,clearcoat:.35,clearcoatRoughness:.3}),olive:M(T.olive),brass:M(T.brass),
 holo:M(T.holo),glove:M(T.glove),sleeve:M(T.sleeve,{rep:[2,2]}),
 lens:M(T.poly,{emissive:new THREE.Color(1,.1,.05),emissiveIntensity:8}),
 suit:M(T.hazmat,{rep:[2,2],phys:true,sheen:.3,sheenRoughness:.6,sheenColor:new THREE.Color(1,.9,.5)}),rubber:M(T.rubber),vestBlk:M(T.vestBlk,{rep:[2,2]}),plate:M(T.plate),tank:M(T.tank),
 glass:(()=>{const m=new THREE.MeshPhysicalMaterial({color:0xd8ecea,roughness:.03,metalness:0,transparent:true,opacity:.08,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:1.3,depthWrite:false,side:THREE.DoubleSide});
  m.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','float fres=pow(1.0-abs(dot(normalize(vViewPosition),normal)),2.5);diffuseColor.a=mix(diffuseColor.a,.6,fres);\n#include <opaque_fragment>')};return m})(),
 concrete:M(T.concrete,{ns:1.2}),plank:M(T.plank),corr:M(T.corr),barrel:M(T.barrel),burlap:M(T.burlap),bark:M(T.bark,{rep:[1,3]}),rebar:M(T.rebar),
 lane:M(T.lane,{rep:[1,25],ns:1.3}),ground:M(T.ground,{rep:[700,700]})
};
Object.assign(MT,{hoodie:M(T.hoodie,{rep:[2,2]}),pants:M(T.pants,{rep:[2,2]}),shorts:M(T.pants,{rep:[2,2],color:0x5a6a86}),burlapC:M(T.burlap,{rep:[3,3],color:0xa48e6c}),boot:M(T.boot),
 hoodieD:M(T.hoodie,{rep:[2,2],side:THREE.DoubleSide}),
 skin:new THREE.MeshPhysicalMaterial({color:0xc08f74,roughness:.58,metalness:0,sheen:.25,sheenRoughness:.5,sheenColor:new THREE.Color(.95,.62,.5)}),
 hair:new THREE.MeshStandardMaterial({color:0x2b1e15,roughness:.85}),rope:new THREE.MeshStandardMaterial({color:0x8d7754,roughness:1}),
 band:new THREE.MeshStandardMaterial({color:0x7c2a20,roughness:.95,side:THREE.DoubleSide}),black:new THREE.MeshStandardMaterial({color:0x060607,roughness:.7})});
/* ---------- outfit materials: painted sign plates, tin can, plate steel, skin ---------- */
// canvas PBR: colour, height and roughness/metalness are painted on three canvases, the normal map comes from the height
function cpbr(w,h,fn,bump=4){
 const mk=()=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c},C=mk(),H=mk(),O=mk(),c=C.getContext('2d'),hh=H.getContext('2d'),o=O.getContext('2d');
 hh.fillStyle='#808080';hh.fillRect(0,0,w,h);o.fillStyle='rgb(255,140,40)';o.fillRect(0,0,w,h);
 fn(c,hh,o,w,h);
 const hd=hh.getImageData(0,0,w,h).data,N=new Uint8Array(w*h*4),k=bump/255;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const L=hd[(y*w+(x-1+w)%w)*4],R=hd[(y*w+(x+1)%w)*4],U=hd[(((y-1+h)%h)*w+x)*4],D=hd[(((y+1)%h)*w+x)*4];
  const nx=(L-R)*k,ny=(D-U)*k,l=Math.hypot(nx,ny,1),j=((h-1-y)*w+x)*4;N[j]=(nx/l*.5+.5)*255;N[j+1]=(ny/l*.5+.5)*255;N[j+2]=(1/l*.5+.5)*255;N[j+3]=255}
 const ct=new THREE.CanvasTexture(C),ot=new THREE.CanvasTexture(O),nt=new THREE.DataTexture(N,w,h,THREE.RGBAFormat);ct.colorSpace=THREE.SRGBColorSpace;
 for(const t of [ct,ot,nt]){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=ANISO;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.needsUpdate=true}
 return{map:ct,orm:ot,nrm:nt}}
function blobP(g,x,y,r,R){g.beginPath();const n=9;for(let i=0;i<=n;i++){const a=i/n*6.283,q=r*(.55+R()*.7);i?g.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q):g.moveTo(x+Math.cos(a)*q,y+Math.sin(a)*q)}g.closePath()}
// wear on painted metal: dents, chipped paint, scratches down to bright metal, rust from edges and bolt holes, dirt at the bottom
function wear(c,hh,o,w,h,{sc=70,ch=40,dn=12,ru=.5,dirt=.35,seed=1,bolts=[]}={}){const R=rng(seed);
 for(let i=0;i<dn;i++){const x=R()*w,y=R()*h,r=(R()*.07+.02)*w,g=hh.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(0,0,0,.4)');g.addColorStop(.7,'rgba(0,0,0,.08)');g.addColorStop(1,'rgba(0,0,0,0)');hh.fillStyle=g;hh.fillRect(x-r,y-r,r*2,r*2)}
 for(let i=0;i<ch;i++){const x=R()*w,y=R()*h,r=(R()*.014+.003)*w,steel=R()<.6;
  c.fillStyle=steel?'#9a9da0':'#77736c';blobP(c,x,y,r,R);c.fill();o.fillStyle=steel?'rgb(255,70,225)':'rgb(255,200,40)';blobP(o,x,y,r,R);o.fill();hh.fillStyle='rgba(0,0,0,.3)';blobP(hh,x,y,r,R);hh.fill()}
 for(let i=0;i<sc;i++){const x=R()*w,y=R()*h,a=R()*6.28,l=(R()*.16+.02)*w,lw=R()*1.6+.5,cx=x+Math.cos(a+.4)*l*.5,cy=y+Math.sin(a+.4)*l*.5,ex=x+Math.cos(a)*l,ey=y+Math.sin(a)*l;
  for(const [g,s,lv] of [[c,'rgba(205,208,210,'+(R()*.5+.35)+')',lw],[o,'rgb(255,45,240)',lw],[hh,'rgba(0,0,0,.35)',lw*.8]]){g.strokeStyle=s;g.lineWidth=lv;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(cx,cy,ex,ey);g.stroke()}}
 const rust=(x,y,r,a)=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(104,46,18,'+a+')');g.addColorStop(.6,'rgba(126,64,26,'+a*.5+')');g.addColorStop(1,'rgba(126,64,26,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  const q=o.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'rgba(255,240,20,'+a+')');q.addColorStop(1,'rgba(255,240,20,0)');o.fillStyle=q;o.fillRect(x-r,y-r,r*2,r*2)};
 for(let i=0;i<ru*40;i++){const e=R()*4|0,t=R(),d=R()*.04;rust(e<2?t*w:(e===2?d:1-d)*w,e<2?(e?d:1-d)*h:t*h,(R()*.05+.01)*w,R()*.5+.25)}
 for(const [x,y] of bolts){rust(x*w,y*h,.035*w,.8);for(let k=0;k<3;k++){c.fillStyle='rgba(110,52,20,'+(R()*.25+.15)+')';c.fillRect(x*w+(R()-.5)*8,y*h,R()*3+1.5,(R()*.25+.05)*h)}}
 if(dirt){const g=c.createLinearGradient(0,h*(1-dirt),0,h);g.addColorStop(0,'rgba(60,48,36,0)');g.addColorStop(1,'rgba(60,48,36,.45)');c.fillStyle=g;c.fillRect(0,0,w,h)}}
// painted sign: kind picks the design; the plate geometry uses the same outline, so the picture fills it exactly
function signPBR(kind,s=512,seed=1){return cpbr(s,s,(c,hh,o,w,h)=>{const u=w/512;
 const paint=(col,ro=.42,me=.22)=>{c.fillStyle=col;o.fillStyle='rgb(255,'+(ro*255|0)+','+(me*255|0)+')'};
 c.fillStyle='#9ea3a6';c.fillRect(0,0,w,h);o.fillStyle='rgb(255,80,220)';o.fillRect(0,0,w,h);
 const oct=i=>{const g=[c,o,hh][i],k=.2929;g.beginPath();[[k,0],[1-k,0],[1,k],[1,1-k],[1-k,1],[k,1],[0,1-k],[0,k]].forEach(([x,y],j)=>{const X=8*u+x*(w-16*u),Y=8*u+y*(h-16*u);j?g.lineTo(X,Y):g.moveTo(X,Y)});g.closePath()};
 const text=(t,size,col,y=.5)=>{for(const [g,st] of [[c,col],[hh,'rgba(255,255,255,.35)'],[o,'rgb(255,90,40)']]){g.fillStyle=st;g.font='800 '+size*u+'px Inter,Arial,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(t,w/2,h*y)}};
 if(kind==='stop'){paint('#a91d18');oct(0);c.fill();oct(1);o.fill();c.strokeStyle='#ecebe6';c.lineWidth=20*u;c.save();c.translate(w/2,h/2);c.scale(.9,.9);c.translate(-w/2,-h/2);oct(0);c.stroke();c.restore();text('СТОП',128,'#efeeea')}
 else{const pad=10*u;c.fillStyle={warn:'#d6a21c',blue:'#255c9c',green:'#2b6a43',orange:'#d4691f',chev:'#1b1b1b',white:'#e9e7e0'}[kind];c.fillRect(pad,pad,w-pad*2,h-pad*2);o.fillStyle='rgb(255,110,55)';o.fillRect(pad,pad,w-pad*2,h-pad*2);
  const fg={warn:'#141414',blue:'#f2f2f0',green:'#f2f2f0',orange:'#141414',chev:'#f0efe9',white:'#b3201b'}[kind];c.strokeStyle=fg;c.lineWidth=12*u;c.strokeRect(34*u,34*u,w-68*u,h-68*u);c.fillStyle=fg;
  if(kind==='warn'){c.lineWidth=28*u;c.lineJoin='round';c.beginPath();c.moveTo(w/2,110*u);c.lineTo(w-110*u,h-120*u);c.lineTo(110*u,h-120*u);c.closePath();c.stroke();c.fillRect(w/2-14*u,200*u,28*u,120*u);c.fillRect(w/2-14*u,340*u,28*u,28*u)}
  else if(kind==='blue'){c.beginPath();c.moveTo(w/2,90*u);c.lineTo(w-130*u,230*u);c.lineTo(w/2+52*u,230*u);c.lineTo(w/2+52*u,h-90*u);c.lineTo(w/2-52*u,h-90*u);c.lineTo(w/2-52*u,230*u);c.lineTo(130*u,230*u);c.closePath();c.fill()}
  else if(kind==='chev'){for(let j=0;j<3;j++){const x=110*u+j*100*u;c.beginPath();c.moveTo(x,100*u);c.lineTo(x+90*u,h/2);c.lineTo(x,h-100*u);c.lineTo(x+44*u,h-100*u);c.lineTo(x+134*u,h/2);c.lineTo(x+44*u,100*u);c.closePath();c.fill()}}
  else if(kind==='white'){c.lineWidth=40*u;c.beginPath();c.arc(w/2,h/2,150*u,0,7);c.stroke();c.fillRect(w/2-110*u,h/2-24*u,220*u,48*u)}
  else text(kind==='green'?'М-12':'РЕМОНТ',kind==='green'?150:96,fg)}
 const bolts=kind==='stop'?[[.5,.07],[.5,.93],[.07,.5],[.93,.5]]:[[.07,.07],[.93,.07],[.07,.93],[.93,.93]];
 wear(c,hh,o,w,h,{seed,bolts,ru:.55});
 for(const [x,y] of bolts){for(const [g,s] of [[c,'#1d1c1b'],[hh,'#2a2a2a'],[o,'rgb(255,200,30)']]){g.fillStyle=s;g.beginPath();g.arc(x*w,y*h,9*u,0,7);g.fill()}}},3)}
// tin can for the helmet: bare tinplate with ribs, a torn paper label, rust streaks from the rims
function canPBR(){return cpbr(1024,512,(c,hh,o,w,h)=>{const R=rng(31);
 const g0=c.createLinearGradient(0,0,w,0);for(let i=0;i<=8;i++)g0.addColorStop(i/8,i%2?'#b9bdbf':'#a9adb0');c.fillStyle=g0;c.fillRect(0,0,w,h);o.fillStyle='rgb(255,70,225)';o.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=19){const g=hh.createLinearGradient(0,y,0,y+19);g.addColorStop(0,'#6a6a6a');g.addColorStop(.5,'#b4b4b4');g.addColorStop(1,'#6a6a6a');hh.fillStyle=g;hh.fillRect(0,y,w,19)}
 for(let i=0;i<500;i++){c.fillStyle='rgba(255,255,255,'+R()*.06+')';c.fillRect(R()*w,R()*h,R()*w*.2,1)}
 // label band: torn top and bottom edges, a missing piece at the back
 const y0=.27*h,y1=.74*h,pts=[];for(let x=0;x<=w;x+=8)pts.push([x,y0+R()*10+Math.sin(x*.05)*4]);for(let x=w;x>=0;x-=8)pts.push([x,y1-R()*10-Math.sin(x*.04)*5]);
 for(const g of [c,o]){g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=g===c?'#8e2a1e':'rgb(255,175,25)';g.fill()}
 c.fillStyle='#d9cdb0';c.fillRect(0,y0+.08*h,w,.06*h);c.fillRect(0,y1-.14*h,w,.035*h);
 c.fillStyle='rgba(30,16,10,.85)';for(let i=0;i<4;i++){const x=.1*w+i*.25*w;c.beginPath();c.ellipse(x,(y0+y1)/2+.02*h,.07*w,.075*h,0,0,7);c.fill();c.fillStyle='#d9cdb0';c.fillRect(x-.045*w,(y0+y1)/2,.09*w,.012*h);c.fillRect(x-.03*w,(y0+y1)/2+.03*h,.06*w,.01*h);c.fillStyle='rgba(30,16,10,.85)'}
 for(let i=0;i<5;i++){const x=R()*w,y=y0+R()*(y1-y0),r=(R()*.06+.02)*w;c.fillStyle='#b3b7ba';blobP(c,x,y,r,R);c.fill();o.fillStyle='rgb(255,70,225)';blobP(o,x,y,r,R);o.fill()}
 for(let i=0;i<60;i++){const x=R()*w,top=R()<.5,y=top?0:h,l=(R()*.3+.05)*h;const g=c.createLinearGradient(0,y,0,top?l:h-l);g.addColorStop(0,'rgba(110,50,18,.75)');g.addColorStop(1,'rgba(110,50,18,0)');c.fillStyle=g;c.fillRect(x,top?0:h-l,R()*5+2,l);o.fillStyle='rgba(255,235,30,.6)';o.fillRect(x,top?0:h-l,R()*5+2,l*.6)}
 wear(c,hh,o,w,h,{seed:33,sc:90,ch:20,dn:10,ru:.4,dirt:.2})},3)}
// heavy plate steel: mill scale, grinder swirls, hammer dents, scratches, rust specks
function plateSteelPBR(seed){return cpbr(512,512,(c,hh,o,w,h)=>{const R=rng(seed);
 c.fillStyle='#5a5e61';c.fillRect(0,0,w,h);o.fillStyle='rgb(255,100,215)';o.fillRect(0,0,w,h);
 for(let i=0;i<90;i++){const x=R()*w,y=R()*h,r=(R()*.12+.03)*w,d=R()<.5,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,d?'rgba(40,42,44,.5)':'rgba(120,124,128,.4)');g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
  const q=o.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,d?'rgba(255,150,190,.5)':'rgba(255,70,240,.5)');q.addColorStop(1,'rgba(255,0,0,0)');o.fillStyle=q;o.fillRect(x-r,y-r,r*2,r*2)}
 for(let i=0;i<14;i++){const x=R()*w,y=R()*h,r=(R()*.08+.03)*w;for(let k=0;k<26;k++){const a0=R()*6.28,rr=r*(R()*.6+.4);c.strokeStyle='rgba(150,156,160,'+(R()*.25+.1)+')';c.lineWidth=R()*1.2+.4;c.beginPath();c.arc(x,y,rr,a0,a0+R()*1.6+.4);c.stroke();o.strokeStyle='rgba(255,50,255,.5)';o.lineWidth=c.lineWidth;o.beginPath();o.arc(x,y,rr,a0,a0+1);o.stroke()}}
 for(let i=0;i<40;i++){const x=R()*w,y=R()*h,r=(R()*.025+.008)*w,g=hh.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(0,0,0,.5)');g.addColorStop(1,'rgba(0,0,0,0)');hh.fillStyle=g;hh.fillRect(x-r,y-r,r*2,r*2)}
 wear(c,hh,o,w,h,{seed:seed+1,sc:110,ch:0,dn:6,ru:.7,dirt:.25})},3.2)}
function bandanaPBR(){return cpbr(256,256,(c,hh,o,w,h)=>{const R=rng(41);c.fillStyle='#5e1c17';c.fillRect(0,0,w,h);o.fillStyle='rgb(255,240,0)';o.fillRect(0,0,w,h);
 for(let y=0;y<h;y+=4)for(let x=0;x<w;x+=4){hh.fillStyle=(x+y)%8?'#9a9a9a':'#6a6a6a';hh.fillRect(x,y,4,4)}
 for(let i=0;i<46;i++){const x=R()*w,y=R()*h,r=R()*9+5;c.strokeStyle='rgba(225,210,190,.75)';c.lineWidth=2;c.beginPath();c.ellipse(x,y,r,r*.6,R()*3,0,7);c.stroke();c.fillStyle='rgba(225,210,190,.8)';c.beginPath();c.arc(x,y,2.2,0,7);c.fill()}
 for(let i=0;i<30;i++){const x=R()*w,y=R()*h,r=R()*30+10,g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(40,24,14,.35)');g.addColorStop(1,'rgba(40,24,14,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)}},2)}
T.skin=gen(256,(u,v,i,o)=>{const m=fbm(NZ[3],u,v,6,6,4),f=NZ[1](u*128,v*128,128,128),f2=NZ[4](u*48,v*48,48,48);o.r=.78+m*.05+f2*.02;o.g=.57+m*.035;o.b=.47+m*.03;o.h=.5+f*.18+f2*.05;o.ro=.52+f*.06;o.me=0;o.ao=1},1.1);
{const S0=k=>signPBR(k,512,k.length*7),ST=signPBR('stop',512,3);
 const sm=(set,ro=1)=>M(set,{roughness:ro,metalness:1,envMapIntensity:1.15});
 Object.assign(MT,{
  skin:M(T.skin,{rep:[3,3],phys:true,sheen:.3,sheenRoughness:.5,sheenColor:new THREE.Color(.95,.6,.48)}),
  sStop:sm(ST),sWarn:sm(S0('warn')),sBlue:sm(S0('blue')),sGreen:sm(S0('green')),sChev:sm(S0('chev')),sOrange:sm(S0('orange')),sWhite:sm(S0('white')),
  sEdge:new THREE.MeshStandardMaterial({color:0x9ca1a4,metalness:.92,roughness:.34}),
  can:M(canPBR(),{envMapIntensity:1.25}),canIn:new THREE.MeshStandardMaterial({color:0x151413,roughness:.8,metalness:.3,side:THREE.BackSide}),
  mvk:M(plateSteelPBR(51),{envMapIntensity:1.2}),mvk2:M(plateSteelPBR(61),{envMapIntensity:1.2}),
  mvkE:new THREE.MeshStandardMaterial({color:0x2e3134,metalness:.9,roughness:.36}),
  weld:new THREE.MeshStandardMaterial({color:0x45403b,metalness:.75,roughness:.52}),
  bolt:new THREE.MeshStandardMaterial({color:0x6d6f70,metalness:.95,roughness:.3}),
  bandana:M(bandanaPBR(),{rep:[2,2],side:THREE.DoubleSide}),
  burlapD:M(T.burlap,{rep:[3,3],side:THREE.DoubleSide,color:0xf0dfb8}),cap:M(T.sleeve,{rep:[3,3],side:THREE.DoubleSide}),cord:new THREE.MeshStandardMaterial({color:0xcfcac0,roughness:.9}),plankD:M(T.plank,{color:0x8a7058}),
  eye:new THREE.MeshPhysicalMaterial({color:0xd9d4cb,roughness:.12,clearcoat:1,clearcoatRoughness:.05}),iris:new THREE.MeshStandardMaterial({color:0x2a1c12,roughness:.2}),
  visor:new THREE.MeshPhysicalMaterial({color:0x101417,roughness:.08,metalness:.25,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:2.4,transparent:true,opacity:.9,side:THREE.DoubleSide})})}

/* ---------- sky, environment, lights ---------- */
const sky=new Sky();sky.scale.setScalar(1800);sky.userData.fx=1;scene.add(sky);
const su=sky.material.uniforms;
// visible sky is scaled below the bloom threshold, so only real light sources glow
sky.material.uniforms.skyGain={value:.5};
sky.material.fragmentShader=sky.material.fragmentShader.replace('void main() {','uniform float skyGain;\nvoid main() {').replace('gl_FragColor = vec4( retColor, 1.0 );','gl_FragColor = vec4( retColor*skyGain, 1.0 );');su.turbidity.value=4.5;su.rayleigh.value=1.6;su.mieCoefficient.value=.005;su.mieDirectionalG.value=.85;
const sunDir=new THREE.Vector3().setFromSphericalCoords(1,THREE.MathUtils.degToRad(90-40),THREE.MathUtils.degToRad(50));
su.sunPosition.value.copy(sunDir);
const pmrem=new THREE.PMREMGenerator(renderer);
const envScene=new THREE.Scene(),sky2=new Sky();sky2.scale.setScalar(900);for(const k in su)if(sky2.material.uniforms[k])sky2.material.uniforms[k].value=su[k].value;envScene.add(sky2);
const envGround=new THREE.Mesh(new THREE.SphereGeometry(400,48,24,0,Math.PI*2,Math.PI/2-.02,Math.PI/2+.02),new THREE.MeshBasicMaterial({color:0x2e241b,side:THREE.BackSide}));envScene.add(envGround);
const envTex=pmrem.fromScene(envScene,0,.1,2000).texture;
scene.environment=envTex;scene.environmentIntensity=.45;
vmScene.environment=envTex;vmScene.environmentIntensity=.5;

const sun=new THREE.DirectionalLight(0xffc08a,3.4);
sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);
{const c=sun.shadow.camera;c.left=-130;c.right=130;c.top=130;c.bottom=-130;c.near=1;c.far=900}
sun.shadow.bias=-.00025;sun.shadow.normalBias=.035;sun.shadow.radius=2.5;
sun.target.position.set(0,0,-110);scene.add(sun.target);
sun.position.copy(sun.target.position).addScaledVector(sunDir,400);scene.add(sun);
const hemi=new THREE.HemisphereLight(0xc9a58f,0x4a3a2a,.55);scene.add(hemi);
const camFlash=new THREE.PointLight(0xffb36b,0,14,2);scene.add(camFlash);

const vmSun=new THREE.DirectionalLight(0xffb27a,2.8);vmSun.castShadow=true;vmSun.shadow.mapSize.set(1024,1024);
{const c=vmSun.shadow.camera;c.left=-.6;c.right=.6;c.top=.6;c.bottom=-.6;c.near=.05;c.far=6}
vmSun.shadow.bias=-.0004;vmSun.shadow.normalBias=.002;vmSun.shadow.radius=2;
vmScene.add(vmSun);vmScene.add(vmSun.target);vmSun.target.position.set(0,-.1,-.35);
vmScene.add(new THREE.HemisphereLight(0xb7aab0,0x4a3c2c,.7));
const vmFlash=new THREE.PointLight(0xffa850,0,2.5,2);vmScene.add(vmFlash);

/* ---------- world ---------- */
const colliders=[];
function col(m,type){m.userData.mat=type;colliders.push(m);return m}
const B=(w,h,d,r=.12,s=2)=>new RoundedBoxGeometry(w,h,d,s,Math.min(w,h,d)*r);
const MESH=(g,m,x=0,y=0,z=0,par=scene)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);par.add(o);return o};
const hAt=(x,z)=>{const zc=clamp(z,-280,10),dl=Math.hypot(x,z-zc),k=THREE.MathUtils.smoothstep(dl,55,420);return k*((Math.sin(x*.004)*Math.cos(z*.005)*.5+Math.sin(x*.011+z*.007)*.3+Math.sin(x*.027-z*.021)*.15+Math.sin(x*.06+z*.05)*.05)*70+40)};
// terrain
let TERR;
{
 const tg=new THREE.PlaneGeometry(3200,3200,220,220);tg.rotateX(-Math.PI/2);
 const p=tg.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,hAt(p.getX(i),p.getZ(i)));
 tg.computeVertexNormals();TERR=MESH(tg,MAT_GROUND());TERR.userData.h0=Float32Array.from({length:p.count},(_,i)=>p.getY(i));
 function MAT_GROUND(){return MT.ground}
}
// lane with ruts and puddles
{const g=new THREE.PlaneGeometry(10,250,1,1);g.rotateX(-Math.PI/2);const m=MT.lane;m.polygonOffset=true;m.polygonOffsetFactor=-2;const d=MESH(g,m,0,.012,-122);col(d,'dirt')}
// grass
const grassU={value:0},GRASS={mesh:null,max:0},FOLIAGE=[],PINES=[],PINEK={};
{
 const bg=new THREE.PlaneGeometry(.05,.46,1,5);bg.translate(0,.23,0);
 const bp=bg.attributes.position,cols=[];
 for(let i=0;i<bp.count;i++){const y=bp.getY(i),t=y/.46;bp.setX(i,bp.getX(i)*(1-t*.92));bp.setZ(i,t*t*.08);cols.push(lerp(.35,1,t),lerp(.38,1,t),lerp(.3,.9,t))}
 bg.setAttribute('color',new THREE.Float32BufferAttribute(cols,3));
 const nr=bg.attributes.normal;for(let i=0;i<nr.count;i++)nr.setXYZ(i,0,1,.3);
 const wind=s=>{s.uniforms.uTime=grassU;s.vertexShader='uniform float uTime;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
  vec4 wp0=instanceMatrix*vec4(0.,0.,0.,1.);float hh=position.y;
  float gust=sin(uTime*.7+wp0.x*.05+wp0.z*.04)*.5+.5;
  transformed.x+=sin(uTime*1.7+wp0.x*.45+wp0.z*.31)*hh*hh*(.25+gust*.35);
  transformed.z+=cos(uTime*1.25+wp0.x*.37)*hh*hh*.22;`)};
 const gm=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.85,side:THREE.DoubleSide});gm.onBeforeCompile=wind;
 const gd=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking});gd.onBeforeCompile=wind;
 const N=56000,gi=new THREE.InstancedMesh(bg,gm,N);GRASS.mesh=gi;GRASS.max=N;
 const m=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),c=new THREE.Color(),pp=new THREE.Vector3(),sc=new THREE.Vector3();
 for(let i=0;i<N;i++){
  let x,z;do{x=rnd(-34,34);z=rnd(5,-235)}while((Math.abs(x)<5.3&&z<1.6)||(Math.abs(x)<5.4&&z>=-.9&&z<=3));
  e.set(rnd(-.25,.25),rnd(0,6.28),rnd(-.25,.25));q.setFromEuler(e);const s=rnd(.6,1.5);
  m.compose(pp.set(x,0,z),q,sc.set(s,s*rnd(.7,1.4),s));gi.setMatrixAt(i,m);
  c.setHSL(rnd(.15,.23),rnd(.35,.55),rnd(.28,.45));gi.setColorAt(i,c);
 }
 gi.frustumCulled=false;gi.customDepthMaterial=gd;gi.userData.grass=1;scene.add(gi);
}
// pine trees (instanced 3D pines with alpha needle cards)
{
 const needle=new THREE.MeshStandardMaterial({map:T.needles,alphaTest:.45,side:THREE.DoubleSide,roughness:.85,color:0xd8e0c8});
 function pine(H,seed){
  const r=rng(seed);
  const trunk=new THREE.CylinderGeometry(.05+H*.006,.18+H*.02,H,12,6);trunk.translate(0,H/2,0);
  const tp=trunk.attributes.position;for(let i=0;i<tp.count;i++){const y=tp.getY(i);tp.setX(i,tp.getX(i)+Math.sin(y*.7+seed)*.04);}
  trunk.computeVertexNormals();
  const cards=[],tiers=Math.round(H*1.15);
  for(let t=0;t<tiers;t++){
   const k=t/(tiers-1),y=H*(.2+k*.8),L=(1-k)*H*.3+.45,n=Math.max(4,Math.round(8-k*4));
   for(let j=0;j<n;j++){
    const a=j/n*Math.PI*2+r()*.7;
    for(const tw of [0,Math.PI/2]){
     const g=new THREE.PlaneGeometry(L,L*.42,2,1);g.translate(L/2,0,0);
     const gp=g.attributes.position;for(let i=0;i<gp.count;i++){const x=gp.getX(i);gp.setZ(i,-((x/L)**2)*L*.25)}
     g.rotateX(tw-Math.PI/2);g.rotateZ(-(.15+r()*.25+k*.1));g.rotateY(a);g.translate(0,y+r()*.25,0);
     const nm=g.attributes.normal;for(let i=0;i<nm.count;i++)nm.setXYZ(i,0,1,0);
     cards.push(g);
    }
   }
  }
  const top=new THREE.PlaneGeometry(.9,1.6);top.translate(0,H+.5,0);cards.push(top);const top2=top.clone();top2.rotateY(Math.PI/2);cards.push(top2);
  return{trunk,fol:mergeGeometries(cards)};
 }
 const kinds=[pine(9,1),pine(13,2),pine(17,3)],N=170,mm=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),pp=new THREE.Vector3(),sc=new THREE.Vector3();
 for(const k of kinds){
  const tr=new THREE.InstancedMesh(k.trunk,MT.bark,N),fo=new THREE.InstancedMesh(k.fol,needle,N);
  for(let i=0;i<N;i++){
   let x,z,dl;do{x=rnd(-650,650);z=rnd(-850,260);dl=Math.hypot(x,z-clamp(z,-280,10))}while(dl<30);
   e.set(rnd(-.03,.03),rnd(0,6.28),rnd(-.03,.03));q.setFromEuler(e);const s=rnd(.8,1.5);
   mm.compose(pp.set(x,hAt(x,z)-.2,z),q,sc.set(s,s*rnd(.9,1.2),s));tr.setMatrixAt(i,mm);fo.setMatrixAt(i,mm);
  }
  scene.add(tr,fo);FOLIAGE.push(fo);PINES.push(tr,fo);
 }
 PINEK.kinds=kinds;PINEK.needle=needle;
}
// deck
{
 for(let i=0;i<14;i++){const p=MESH(B(.7,.08,3.6,.15),MT.plank,-4.9+i*.755,.1,1);p.rotation.y=rnd(-.01,.01);p.rotation.z=Math.PI/2*0}
 for(const x of [-5.1,5.1])for(const z of [-.6,2.6])MESH(B(.14,1.1,.14),MT.plank,x,.55,z);
 for(const x of [-5.1,5.1])MESH(B(.1,.1,3.3),MT.plank,x,1.05,1);
}
// summer range props (hidden on other maps)
const SUMR=new THREE.Group();scene.add(SUMR);
// side jersey barriers
{
 const shape=new THREE.Shape();shape.moveTo(-.32,0);shape.lineTo(.32,0);shape.lineTo(.18,.3);shape.lineTo(.12,1.05);shape.lineTo(-.12,1.05);shape.lineTo(-.18,.3);shape.closePath();
 const eg=new THREE.ExtrudeGeometry(shape,{depth:3,bevelEnabled:true,bevelSize:.02,bevelThickness:.02,bevelSegments:2});eg.translate(0,0,-1.5);
 const uv=eg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*.33,uv.getY(i)*.33);
 const N=160,im=new THREE.InstancedMesh(eg,MT.concrete,N);const m=new THREE.Matrix4(),q=new THREE.Quaternion();let k=0;
 for(const x of [-12,12])for(let z=-3;z>-240&&k<N;z-=3.1){q.setFromEuler(new THREE.Euler(0,rnd(-.02,.02),0));m.compose(new THREE.Vector3(x+rnd(-.05,.05),0,z),q,new THREE.Vector3(1,1,1));im.setMatrixAt(k++,m)}
 im.count=k;SUMR.add(im);
}
// barricades & props
function woodBarricade(x,z,ry,par=SUMR){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;par.add(g);
 for(let i=0;i<7;i++){const p=col(MESH(B(.22,rnd(1.7,2.1),.06,.1),MT.plank,-.7+i*.235,.95,0,g),'wood');p.rotation.z=rnd(-.03,.03)}
 for(const y of [.45,1.5]){const b=col(MESH(B(1.9,.16,.07),MT.plank,0,y,-.07,g),'wood');b.rotation.z=rnd(-.04,.04)}
 const d=col(MESH(B(2.2,.14,.06),MT.plank,0,1,-.12,g),'wood');d.rotation.z=.75;
 for(const sx of [-.75,.75]){const l=MESH(B(.12,1.3,.12),MT.plank,sx,.55,.45,g);l.rotation.x=-.45}
}
function metalBarricade(x,z,ry,par=SUMR){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;par.add(g);
 const s=col(MESH(new THREE.BoxGeometry(2.4,2,.035),MT.corr,0,1.05,0,g),'metal');s.rotation.z=rnd(-.02,.02);
 const s2=col(MESH(new THREE.BoxGeometry(1.2,1.1,.035),MT.corr,.5,.6,-.05,g),'metal');s2.rotation.z=.08;
 for(const sx of [-1.1,1.1])col(MESH(B(.1,2.3,.1),MT.barrel,sx,1.15,.06,g),'metal');
}
function barrel(x,z,par=SUMR){const b=col(MESH(new THREE.CylinderGeometry(.3,.3,.9,28,1),MT.barrel,x,.45,z,par),'metal');b.rotation.y=rnd(0,6);for(const y of [.25,.65]){const r=MESH(new THREE.TorusGeometry(.305,.015,8,32),MT.barrel,x,y,z,par);r.rotation.x=Math.PI/2}}
const bagGeo=(()=>{const g=new THREE.SphereGeometry(.5,18,12);g.scale(1,.32,.55);const p=g.attributes.position;for(let i=0;i<p.count;i++){p.setY(i,p.getY(i)*(1+Math.sin(p.getX(i)*9)*.06))}g.computeVertexNormals();return g})();
function sandbags(x,z,ry,n,rows,par=scene){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;par.add(g);for(let r=0;r<rows;r++)for(let i=0;i<n-r%2;i++){const m=col(MESH(bagGeo,MT.burlap,-n*.45+i*.9+(r%2)*.45,.15+r*.29,rnd(-.03,.03),g),'sand');m.rotation.y=rnd(-.1,.1)}}
[[-7.2,-12,.2,'w'],[7.6,-30,-.15,'m'],[-8,-55,.1,'m'],[7.2,-85,-.25,'w'],[-7.4,-120,.15,'w'],[8,-160,-.1,'m'],[-7.2,-190,.05,'w'],[7.4,-215,.2,'w']].forEach(b=>b[3]==='w'?woodBarricade(b[0],b[1],b[2]):metalBarricade(b[0],b[1],b[2]));
[[6.8,-8],[7.5,-8.7],[-6.6,-42],[7.1,-100],[-7,-150]].forEach(b=>barrel(b[0],b[1]));
sandbags(-3.6,-1.4,.1,4,3,SUMR);sandbags(7.2,-45,-.3,4,2,SUMR);sandbags(-7.6,-95,.2,5,2,SUMR);
for(const d of DISTS){const g=new THREE.Group();g.position.set(-5.9,0,-d);scene.add(g);MESH(B(.1,1.5,.1),MT.plank,0,.75,0,g);const s=MESH(new THREE.BoxGeometry(.9,.45,.04),[MT.plank,MT.plank,MT.plank,MT.plank,new THREE.MeshStandardMaterial({map:signTex(d+' м'),roughnessMap:T.plank.orm,normalMap:T.plank.nrm,roughness:1,metalness:0}),MT.plank],0,1.55,0,g);s.rotation.y=.35}
// back wall with rebar
const wall=new THREE.Group();scene.add(wall);
{
 for(let i=0;i<11;i++){const h=rnd(3.9,4.4),m=MT.concrete.clone();for(const k of ['map','normalMap','roughnessMap']){m[k]=m[k].clone();m[k].offset.set(Math.random(),Math.random());m[k].needsUpdate=true}m.metalnessMap=m.aoMap=m.roughnessMap;
  const p=col(MESH(B(3.0,h,.4,.04),m,-15+i*3,h/2,rnd(-.08,.08),wall),'concrete');p.rotation.y=rnd(-.02,.02);
  if(i%3===1)for(let k=0;k<5;k++){const rb=MESH(new THREE.CylinderGeometry(.011,.011,rnd(.2,.45),8),MT.rebar,-15+i*3+rnd(-1.2,1.2),h+.1,rnd(-.12,.12),wall);rb.rotation.set(rnd(-.4,.4),0,rnd(-.4,.4))}}
 MESH(B(33.2,.25,.55,.1),MT.concrete,0,4.25,0,wall);
 for(let r=0;r<2;r++)for(let i=0;i<30;i++){const m=col(MESH(bagGeo,MT.burlap,-13.5+i*.92+(r%2)*.46,.15+r*.29,.7,wall),'sand');m.rotation.y=rnd(-.1,.1)}
}

// steel plates for the target-switch drill
const PLATES={root:new THREE.Group(),list:[]};scene.add(PLATES.root);PLATES.root.position.y=-200;
[[-4.5,-12],[3.8,-18],[-2.2,-27],[4.6,-35],[-4.2,-45],[1.4,-60]].forEach(([x,z],i)=>{const g=new THREE.Group();g.position.set(x,0,z);PLATES.root.add(g);MESH(B(.08,1.1,.08),MT.plank,0,.55,0,g);
 const m=new THREE.MeshStandardMaterial({color:0x6b6e72,metalness:.8,roughness:.45,emissive:0xff5a1f,emissiveIntensity:0});
 const d=MESH(new THREE.CylinderGeometry(.3,.3,.03,32),m,0,1.38,.06,g);d.rotation.x=Math.PI/2;d.userData.plate=i;d.userData.mat='metal';colliders.push(d);PLATES.list.push(d)});

/* ---------- target: mannequin with five outfits (immortal) ---------- */
const dummy={root:new THREE.Group(),upper:new THREE.Group(),head:new THREE.Group(),parts:[],legs:[],arms:[],
 fl:{x:0,vx:0,z:0,vz:0,h:0,vh:0},visor:null};
scene.add(dummy.root);
const gb=(v,c,w)=>Math.exp(-(((v-c)/w)**2)),ad=a=>Math.atan2(Math.sin(a),Math.cos(a));
// smooth curve through [t,value] keys
function crv(k){return t=>{t=clamp(t,k[0][0],k[k.length-1][0]);let i=0;while(i<k.length-2&&t>k[i+1][0])i++;
 const p0=k[Math.max(0,i-1)][1],p1=k[i][1],p2=k[i+1][1],p3=k[Math.min(k.length-1,i+2)][1],u=(t-k[i][0])/(k[i+1][0]-k[i][0]);
 return .5*(2*p1+(p2-p0)*u+(2*p0-5*p1+4*p2-p3)*u*u+(3*p1-p0-3*p2+p3)*u*u*u)}}
// normals averaged over duplicated seam vertices, so lathed shapes show no seam line
function seam(g){const p=g.attributes.position,n=g.attributes.normal,m=new Map();
 for(let i=0;i<p.count;i++){const k=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*2e4)).join();
  let a=m.get(k);if(!a)m.set(k,a=[0,0,0,[]]);a[0]+=n.getX(i);a[1]+=n.getY(i);a[2]+=n.getZ(i);a[3].push(i)}
 for(const a of m.values())if(a[3].length>1){const l=Math.hypot(a[0],a[1],a[2])||1;for(const i of a[3])n.setXYZ(i,a[0]/l,a[1]/l,a[2]/l)}
 return g}
// cloth folds: ring-shaped creases along the normal, stronger near the ends (joints)
function wrinkle(g,amt,freq,seed){const p=g.attributes.position,n=g.attributes.normal;g.computeBoundingBox();
 const y0=g.boundingBox.min.y,y1=g.boundingBox.max.y;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),t=(y-y0)/(y1-y0||1);
  const d=amt*(1+1.4*Math.abs(2*t-1)**3)*(.6+.4*Math.sin(a*3+y*13+seed))*Math.sin(y*freq+Math.sin(a*2+seed)*1.6+Math.sin(a*5)*.5);
  p.setXYZ(i,x+n.getX(i)*d,y+n.getY(i)*d,z+n.getZ(i)*d)}
 g.computeVertexNormals();return seam(g)}
// body segment with an elliptic section R(t)=[rx,rz]; d(t,a) pushes the surface out; t=0 at the bottom, a=0 faces the shooter
function seg(len,R,{n=40,s=36,cap=14,open=false,d}={}){const pts=[];
 for(let i=0;i<=n;i++){const t=i/n,c=open&&t<.5?1:Math.sqrt(Math.max(0,1-Math.abs(2*t-1)**cap));pts.push(new THREE.Vector2(Math.max(5e-4,c),t*len))}
 const g=new THREE.LatheGeometry(pts,s),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),c=Math.hypot(x,z),a=Math.atan2(x,z),t=y/len,r=R(t),e=d?d(t,a):0;
  p.setXYZ(i,Math.sin(a)*c*(r[0]+e),y,Math.cos(a)*c*(r[1]+e))}
 g.computeVertexNormals();return seam(g)}
const ring=(rx,rz,h=.02)=>seg(h,()=>[rx,rz],{cap:30,s:40,n:6});

/* curved plates: a flat outline with thickness and bevel, subdivided, then bent round the body.
   Normals turn with the surface, so the metal shades as one smooth curved sheet. */
function subdiv(g,ml){const P=g.attributes.position.array,N=g.attributes.normal.array,U=g.attributes.uv.array,o=[[],[],[]],out=new THREE.BufferGeometry();
 const V=i=>[P[i*3],P[i*3+1],P[i*3+2],N[i*3],N[i*3+1],N[i*3+2],U[i*2],U[i*2+1]],mid=(a,b)=>a.map((x,i)=>(x+b[i])/2);
 const d2=(a,b)=>(a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2,emit=v=>{o[0].push(v[0],v[1],v[2]);o[1].push(v[3],v[4],v[5]);o[2].push(v[6],v[7])};
 const tri=(a,b,c,k)=>{const ab=d2(a,b),bc=d2(b,c),ca=d2(c,a),m=Math.max(ab,bc,ca);if(m<=ml*ml||k>14){emit(a);emit(b);emit(c);return}
  if(m===ab){const d=mid(a,b);tri(a,d,c,k+1);tri(d,b,c,k+1)}else if(m===bc){const d=mid(b,c);tri(a,b,d,k+1);tri(a,d,c,k+1)}
  else{const d=mid(c,a);tri(a,b,d,k+1);tri(d,b,c,k+1)}};
 for(const gr of g.groups){const s=o[0].length/3;for(let i=gr.start;i<gr.start+gr.count;i+=3)tri(V(i),V(i+1),V(i+2),0);out.addGroup(s,o[0].length/3-s,gr.materialIndex)}
 ['position','normal','uv'].forEach((k,i)=>out.setAttribute(k,new THREE.Float32BufferAttribute(o[i],i<2?3:2)));return out}
// bend round a vertical axis (x radius R, z radius R*zs), Rv adds a vertical curvature; result is centred on the axis
function bendP(x,y,z,R,zs=1,Rv=0,n){
 if(Rv){const b=y/Rv,c=Math.cos(b),s=Math.sin(b),r=Rv+z;y=s*r;z=c*r-Rv;if(n){const ny=n[1]*c+n[2]*s;n[2]=n[2]*c-n[1]*s;n[1]=ny}}
 const a=x/R,c=Math.cos(a),s=Math.sin(a),r=R+z;
 if(n){const nx=n[0]*c+n[2]*s,nz=(n[2]*c-n[0]*s)/zs,l=Math.hypot(nx,n[1],nz);n[0]=nx/l;n[1]/=l;n[2]=nz/l}
 return[s*r,y,c*r*zs]}
function plateG(shape,{t=.005,bv=.0018,R=.2,zs=1,Rv=0,ml=.014}={}){
 const g=new THREE.ExtrudeGeometry(shape,{depth:t,bevelEnabled:true,bevelThickness:bv,bevelSize:bv,bevelSegments:2,curveSegments:12});
 g.computeBoundingBox();const bb=g.boundingBox,p=g.attributes.position,uv=g.attributes.uv;
 for(let i=0;i<uv.count;i++)uv.setXY(i,(p.getX(i)-bb.min.x)/(bb.max.x-bb.min.x),(p.getY(i)-bb.min.y)/(bb.max.y-bb.min.y));
 g.translate(0,0,-t/2);const s=subdiv(g,ml),q=s.attributes.position,nn=s.attributes.normal,n=[0,0,0];
 for(let i=0;i<q.count;i++){n[0]=nn.getX(i);n[1]=nn.getY(i);n[2]=nn.getZ(i);q.setXYZ(i,...bendP(q.getX(i),q.getY(i),q.getZ(i),R,zs,Rv,n));nn.setXYZ(i,...n)}
 s.computeBoundingSphere();return s}
const rrect=(w,h,r,cx=0,cy=0)=>{const s=new THREE.Shape(),x=cx-w/2,y=cy-h/2;s.moveTo(x+r,y);
 [[x+w-r,y,x+w,y,x+w,y+r],[x+w,y+h-r,x+w,y+h,x+w-r,y+h],[x+r,y+h,x,y+h,x,y+h-r],[x,y+r,x,y,x+r,y]].forEach(q=>{s.lineTo(q[0],q[1]);s.quadraticCurveTo(q[2],q[3],q[4],q[5])});return s};
const octS=w=>new THREE.Shape([[-1,-2.414],[1,-2.414],[2.414,-1],[2.414,1],[1,2.414],[-1,2.414],[-2.414,1],[-2.414,-1]].map(([x,y])=>new THREE.Vector2(x*w*.2071,y*w*.2071)));

// head: an ellipsoid shaped into skull, jaw, brow, eye sockets, nose and lips; o pushes the surface out, nw widens the nose for cloth
function headPt(x,y,z,o=0,nw=.12){const jw=ss(-.15,-.95,y),rx=.079*(1-.22*jw),ry=.112,rz=.1*(z<0?1.05:1)*(1-.12*jw*Math.max(0,-z));
 let X=x*rx,Y=y*ry,Z=z*rz;const f=Math.max(0,z);
 Z+=.012*gb(y,-.8,.13)*f*f+.007*gb(y,.22,.08)*gb(x,0,.55)*f+.02*gb(x,0,nw)*ss(.14,-.26,y)*gb(y,-.15,nw<.3?.17:.4)*f;
 if(nw<.3)Z+=(-.008*(gb(x,.37,.13)+gb(x,-.37,.13))*gb(y,.07,.08)+.004*gb(x,0,.28)*(gb(y,-.42,.045)+gb(y,-.55,.05)))*f;
 X+=.005*Math.sign(x)*gb(y,-.1,.14)*gb(Math.abs(x),.62,.16)*f;
 if(o){const l=Math.hypot(x,y,z)||1,k=typeof o==='function'?o(x/l,y/l,z/l):o;X+=x/l*k;Y+=y/l*k;Z+=z/l*k}
 return[X,Y+.05,Z+.01]}
function headShell(o,part=[],nw=.12,sg=[56,40]){const g=new THREE.SphereGeometry(1,sg[0],sg[1],...part),p=g.attributes.position;
 for(let i=0;i<p.count;i++)p.setXYZ(i,...headPt(p.getX(i),p.getY(i),p.getZ(i),o,nw));g.computeVertexNormals();return seam(g)}
const FRONT=w=>[Math.PI/2-w,2*w],BACK=w=>[Math.PI/2+w,Math.PI*2-2*w];

/* every dummy mesh carries its hit zone, impact type and the outfits it belongs to;
   small pieces of one outfit are merged per parent and material (fewer draw calls and colliders) */
function tag(m,zone,type,kits){Object.assign(m.userData,{zone,mat:type,dummy:1});if(kits)m.userData.kits=kits.split(' ');dummy.parts.push(m);return m}
const GBK=new Map(),V3=(x,y,z)=>new THREE.Vector3(x,y,z),_up=V3(0,1,0);
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new THREE.Matrix4().compose(V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),V3(sx,sy,sz));
function put(par,kits,zone,type,mat,geo,m4,nc=0){const k=[par.uuid,kits,zone,type,mat.uuid,nc].join();let b=GBK.get(k);if(!b)GBK.set(k,b={par,kits,zone,type,mat,nc,g:[]});
 const q=geo.index?geo.toNonIndexed():geo.clone();for(const a in q.attributes)if(!['position','normal','uv'].includes(a))q.deleteAttribute(a);q.clearGroups();if(m4)q.applyMatrix4(m4);b.g.push(q)}
function flush(){for(const b of GBK.values()){const m=new THREE.Mesh(mergeGeometries(b.g),b.mat);b.par.add(m);tag(m,b.zone,b.type,b.kits).userData.nc=b.nc}GBK.clear()}
function one(par,kits,zone,type,mat,geo,m4){const m=new THREE.Mesh(geo,mat);if(m4)m4.decompose(m.position,m.quaternion,m.scale);par.add(m);return tag(m,zone,type,kits)}
// item standing on a bent plate at plate-space (x,y): placement matrix along the surface normal
function onPlate(pm,x,y,o,s=1){const n=[0,0,1],p=bendP(x,y,o.t/2+(o.bv||.0018),o.R,o.zs||1,o.Rv||0,n);
 return pm.clone().multiply(new THREE.Matrix4().compose(V3(...p),new THREE.Quaternion().setFromUnitVectors(_up,V3(...n)),V3(s,s,s)))}
const tubeG=(pts,r,rs=6,ts)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),ts||pts.length*8,r,rs);
const arc=(rx,rz,y,a0,a1,n=16)=>Array.from({length:n+1},(_,i)=>{const a=a0+(a1-a0)*i/n;return V3(Math.sin(a)*rx,y,Math.cos(a)*rz)});
const RIV=new THREE.SphereGeometry(.0055,10,5,0,Math.PI*2,0,Math.PI/2),HEX=new THREE.CylinderGeometry(.0075,.0075,.005,6),BEAD=new THREE.SphereGeometry(.0042,7,5);
function weld(par,kits,zone,pts){for(let i=0;i<pts.length-1;i++){const n=Math.max(1,Math.round(pts[i].distanceTo(pts[i+1])/.0055));
 for(let k=0;k<n;k++){const p=pts[i].clone().lerp(pts[i+1],k/n);put(par,kits,zone,'metal',MT.weld,BEAD,M4(p.x,p.y,p.z,rnd(0,3),rnd(0,3),0,rnd(.85,1.2),rnd(.6,.9)),1)}}}

/* body: each part has a shape per clothing layer (skin, cloth, baggy, suit) that the outfit picks */
const VG={};
{
 const LX=crv([[0,.033],[.1,.036],[.28,.053],[.45,.043],[.53,.047],[.7,.07],[.88,.083],[1,.085]]),LZ=crv([[0,.035],[.1,.04],[.28,.058],[.45,.045],[.53,.05],[.7,.072],[.88,.083],[1,.078]]);
 const legD=(t,a)=>Math.cos(a)>0?.007*gb(t,.74,.12)*Math.cos(a):-.009*gb(t,.29,.1)*Math.cos(a);
 const L=(R,o)=>seg(.82,R,{cap:6,...o}).translate(0,-.82,0);
 VG.leg={skin:L(t=>[LX(t),LZ(t)],{d:legD}),cloth:wrinkle(L(t=>{const s=lerp(LX(t),.058+.022*t,.55)+.016;return[s,s*1.04]}),.003,40,1.3),
  baggy:wrinkle(L(t=>{const s=.064+.024*t+.012*Math.sin(Math.PI*t);return[s,s]}),.005,34,2.1),
  suit:wrinkle(L(t=>{const s=lerp(.074,.102,t)*(1+.13*Math.sin(Math.PI*t));return[s,s]}),.005,52,2.3)};
 // feet: side profile extruded across and bevelled; boots stand on a sole
 const foot=(pts,wd,bv,lift)=>new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(p=>new THREE.Vector2(...p))),
  {depth:wd,bevelThickness:bv,bevelSize:bv,bevelSegments:3}).translate(0,bv+lift,-wd/2).rotateY(-Math.PI/2);
 const BOOT=[[-.055,0],[.15,0],[.183,.02],[.186,.045],[.16,.068],[.1,.085],[.062,.11],[.056,.19],[-.05,.19],[-.06,.08]];
 VG.foot={bare:foot([[-.045,0],[.168,0],[.188,.014],[.18,.034],[.12,.05],[.06,.07],[.042,.11],[-.034,.11],[-.05,.05]],.082,.015,0),
  boot:foot(BOOT,.094,.012,.02),wrap:foot(BOOT,.1,.017,.016),
  hboot:foot([[-.062,0],[.16,0],[.192,.025],[.192,.052],[.165,.076],[.1,.09],[.08,.12],[.08,.27],[-.062,.27],[-.068,.09]],.112,.012,.02)};
 VG.sole={boot:B(.112,.022,.265,.3).translate(0,.011,.064),wrap:B(.12,.02,.27,.3).translate(0,.01,.068),hboot:B(.13,.024,.28,.3).translate(0,.012,.064)};
 const PX=crv([[0,.14],[.35,.156],[.7,.152],[1,.142]]),PZ=crv([[0,.098],[.35,.106],[.7,.104],[1,.098]]),pelD=(t,a)=>.022*gb(t,.32,.2)*Math.max(0,-Math.cos(a))**2;
 const P=(k,d=pelD)=>seg(.26,t=>[PX(t)+k,PZ(t)+k],{d,cap:5});
 VG.pel={skin:P(.004),cloth:wrinkle(P(.014),.003,40,3),baggy:wrinkle(P(.024,null),.005,30,3),suit:wrinkle(seg(.26,t=>{const r=.168+.022*Math.sin(Math.PI*t);return[r,r*.74]},{cap:5}),.004,48,1)};
 // torso: chest, shoulder blades and spine pushed out of a tapered ellipse; the shoulders reach the arm pivots
 const TX=crv([[0,.14],[.12,.132],[.3,.14],[.55,.168],[.72,.188],[.83,.206],[.9,.198],[.95,.16],[1,.075]]),TZ=crv([[0,.1],[.12,.096],[.3,.1],[.55,.113],[.72,.12],[.83,.112],[.9,.1],[.95,.085],[1,.062]]);
 const torD=k=>(t,a)=>k*(.02*gb(t,.7,.07)*(gb(ad(a-.45),0,.34)+gb(ad(a+.45),0,.34))+.005*gb(t,.38,.13)*gb(ad(a),0,.45)
  +.01*gb(t,.73,.09)*(gb(ad(a-Math.PI+.55),0,.32)+gb(ad(a+Math.PI-.55),0,.32))-.006*gb(t,.5,.35)*gb(ad(a-Math.PI),0,.13));
 const T=(R,d)=>seg(.62,R,{cap:10,n:48,s:44,d}).translate(0,-.07,0),SX=crv([[0,.175],[.3,.2],[.6,.222],[.8,.235],[.9,.222],[.96,.17],[1,.1]]);
 VG.tor={skin:T(t=>[TX(t),TZ(t)],torD(1)),cloth:wrinkle(T(t=>[TX(t)+.015,TZ(t)+.015],torD(.35)),.003,36,4),
  baggy:wrinkle(T(t=>[TX(t)+.024,TZ(t)+.022],torD(.2)),.005,30,5),suit:wrinkle(T(t=>[SX(t),SX(t)*.68]),.0045,44,4)};
 VG.neck={skin:seg(.15,t=>[.054+.008*(1-t),.058+.006*(1-t)],{cap:20,s:28}).translate(0,.49,0)};
 const AX=crv([[0,.034],[.2,.037],[.55,.045],[.85,.049],[1,.05]]),AZ=crv([[0,.033],[.2,.036],[.55,.046],[.85,.047],[1,.049]]);
 const FX=crv([[0,.026],[.15,.028],[.6,.039],[.88,.038],[1,.034]]),FZ=crv([[0,.021],[.15,.023],[.6,.034],[.88,.034],[1,.032]]);
 const A=(len,R,d)=>seg(len,R,{cap:5,s:30,d}).translate(0,-len,0),suitA=(a,b)=>t=>{const r=lerp(a,b,t)*(1+.12*Math.sin(Math.PI*t));return[r,r]};
 VG.ua={skin:A(.3,t=>[AX(t),AZ(t)],(t,a)=>.006*gb(t,.55,.18)*Math.max(0,Math.cos(a))),cloth:wrinkle(A(.3,t=>[AX(t)+.013,AZ(t)+.013]),.003,56,1),
  baggy:wrinkle(A(.3,t=>[AX(t)+.021,AZ(t)+.02]),.0045,44,2),suit:wrinkle(A(.3,suitA(.056,.07)),.0045,62,1)};
 VG.fa={skin:A(.26,t=>[FX(t),FZ(t)]),cloth:wrinkle(A(.26,t=>[FX(t)+.013,FZ(t)+.013]),.003,60,3),
  baggy:wrinkle(A(.26,t=>[FX(t)+.02,FZ(t)+.019]),.0045,46,4),suit:wrinkle(A(.25,suitA(.046,.058)),.004,66,5)};
 const shG=r=>new THREE.SphereGeometry(r,32,20).scale(1.04,1.32,1).translate(0,-.035,0);
 VG.sh={skin:shG(.05),cloth:shG(.061),baggy:shG(.066),suit:shG(.074)};
 // hands: palm, slightly curled fingers, thumb; a glove is the same hand a little thicker
 const hand=(sx,k)=>mergeGeometries([B(.062,.08,.028,.4).translate(0,-.335,.004),
  ...[0,1,2,3].map(i=>new THREE.CapsuleGeometry(.0095,.042-Math.abs(i-1.5)*.005,4,10).rotateX(-.28).translate(-.022+i*.0147,-.398,.012)),
  new THREE.CapsuleGeometry(.011,.032,4,10).rotateZ(sx*.62).rotateX(-.3).translate(sx*-.034,-.33,.02)].map(p=>p.toNonIndexed()))
  .translate(0,.335,0).scale(k,k,k).translate(0,-.335,0);
 VG.handL={skin:hand(-1,1),glove:hand(-1,1.12)};VG.handR={skin:hand(1,1),glove:hand(1,1.12)};
 VG.head={skin:headShell(0,[],.12,[72,54])};
}

{
 const R=dummy.root,U=dummy.upper,H=dummy.head,els=[];U.position.y=.95;R.add(U);H.position.y=.655;U.add(H);
 const vp=(par,role,vg,zone,y=0)=>{const m=new THREE.Mesh(Object.values(VG[vg])[0],MT.skin);m.position.y=y;par.add(m);Object.assign(m.userData,{role,vg});return tag(m,zone,'flesh')};
 for(const sx of [-1,1]){const pv=new THREE.Group();pv.position.set(sx*.095,.93,0);R.add(pv);dummy.legs.push(pv);vp(pv,'leg','leg','l');vp(pv,'foot','foot','l',-.93);vp(pv,'sole','sole','l',-.93)}
 vp(R,'pel','pel','b',.8);vp(U,'tor','tor','b');vp(U,'neck','neck','b');vp(H,'head','head','h');
 for(const sx of [-1,1]){const pv=new THREE.Group(),el=new THREE.Group();pv.position.set(sx*.228,.475,0);pv.rotation.z=sx*.12;U.add(pv);dummy.arms.push(pv);
  vp(pv,'sh','sh','l');vp(pv,'ua','ua','l');el.position.y=-.29;el.rotation.x=-.32;pv.add(el);els.push(el);vp(el,'fa','fa','l');vp(el,'hand',sx<0?'handL':'handR','l')}
 const [pvL,pvR]=dummy.legs,[apL,apR]=dummy.arms;
 // bare-head details: ears, eyes, short hair (lower at the back than over the forehead)
 for(const sx of [-1,1]){const K='naked burlap road metal';put(H,K,'h','flesh',MT.skin,new THREE.SphereGeometry(.026,16,12),M4(sx*.079,.052,.002,0,sx*-.25,0,.42,1,.78));
  put(H,K,'h','flesh',MT.eye,new THREE.SphereGeometry(.0118,16,12),M4(sx*.0295,.0575,.0855));put(H,K,'h','flesh',MT.iris,new THREE.CircleGeometry(.006,16),M4(sx*.0295,.0577,.0975),1)}
 const hairO=(x,y,z)=>.008+.003*(1+Math.sin(x*23+z*17)*Math.sin(y*19));
 put(H,'naked','h','flesh',MT.hair,headShell(hairO,[...BACK(.75),0,Math.PI*.52],.5));put(H,'naked','h','flesh',MT.hair,headShell(hairO,[...FRONT(.76),0,Math.PI*.3],.5));

 // ---- Хазик: sealed suit, rounded hood with a dark glossy visor, black harness, twin filters, air tanks
 {const K='hazmat',rub=MT.rubber,hood=part=>headShell((x,y,z)=>.032+.004*Math.sin(y*40+x*7)+.03*ss(-.3,-.95,y),part,.5);
  for(const p of [BACK(.9),[...FRONT(.9),0,Math.PI*.27],[...FRONT(.9),Math.PI*.7,Math.PI*.3]])put(H,K,'h','rubber',MT.suit,hood(p));
  dummy.visor=one(H,K,'h','glass',MT.visor,headShell(.029,[...FRONT(.93),Math.PI*.24,Math.PI*.49],.5));dummy.visor.renderOrder=3;
  put(H,K,'h','rubber',rub,new THREE.SphereGeometry(.105,24,16),M4(0,.05,0),1);
  put(H,K,'h','rubber',rub,new THREE.SphereGeometry(.06,24,16),M4(0,-.06,.118,0,0,0,1,.8,.85));
  for(const [x,ry] of [[0,0],[-.06,-.7],[.06,.7]]){const m=M4(x,-.075,.155-Math.abs(x)*.5,.35,ry,0);
   put(H,K,'h','metal',MT.plate,new THREE.CylinderGeometry(.03,.03,.04,24).rotateX(Math.PI/2).translate(0,0,.02),m);put(H,K,'h','rubber',MT.dark,new THREE.CircleGeometry(.024,20).translate(0,0,.041),m,1)}
  for(const sx of [-1,1]){put(U,K,'b','armor',MT.vestBlk,tubeG([V3(sx*.07,-.04,.16),V3(sx*.085,.2,.168),V3(sx*.1,.42,.15),V3(sx*.12,.55,.05),V3(sx*.11,.53,-.09),V3(sx*.08,.4,-.165)],.011,4));
   put(U,K,'b','metal',MT.tank,new THREE.CapsuleGeometry(.056,.3,8,24),M4(sx*.066,.3,-.215));put(U,K,'b','metal',MT.bare,new THREE.CylinderGeometry(.014,.014,.05,12),M4(sx*.066,.5,-.215),1)}
  put(U,K,'b','armor',MT.vestBlk,tubeG(arc(.212,.152,.25,-.9,.9),.011,4));put(U,K,'b','armor',MT.vestBlk,ring(.185,.125,.04),M4(0,-.08,0));
  put(U,K,'b','armor',MT.dark,B(.2,.4,.025,.2),M4(0,.3,-.165));put(U,K,'b','metal',MT.bare,B(.05,.04,.014,.3),M4(0,-.06,.132),1);
  put(U,K,'b','rubber',rub,tubeG([V3(.066,.57,-.215),V3(.15,.6,-.1),V3(.16,.55,.06),V3(.07,.52,.14)],.013,8),null,1);
  for(const el of els){put(el,K,'l','rubber',rub,new THREE.CylinderGeometry(.052,.046,.09,24),M4(0,-.27,0));put(el,K,'l','armor',MT.vestBlk,ring(.062,.062),M4(0,-.21,0),1)}
  for(const pv of dummy.legs)for(const y of [-.645,-.56])put(pv,K,'l','armor',MT.vestBlk,ring(y<-.6?.09:.1,y<-.6?.09:.1,.03),M4(0,y,0),1)}

 // ---- Бомж-сет: poncho with folds tied by a rope, dark planks on chest, back and shins, bandana, cap
 {const K='burlap',rope=(par,zone,rx,rz,y)=>{for(let s=0;s<2;s++)put(par,K,zone,'cloth',MT.rope,
   tubeG(arc(rx,rz,y,0,Math.PI*2,90).map((p,i)=>p.add(V3(0,Math.sin(i*1.9+s*Math.PI)*.004,0))),.0045,5,180),null,1)};
  const pon=seg(.72,t=>[crv([[0,.212],[.2,.19],[.55,.214],[.75,.232],[.88,.228],[.95,.17],[1,.075]])(t),crv([[0,.154],[.2,.137],[.55,.158],[.75,.158],[.88,.14],[.95,.11],[1,.06]])(t)],
   {open:true,cap:10,s:72,n:56,d:(t,a)=>(.011*Math.sin(a*9+1.3)+.005*Math.sin(a*17))*ss(.5,0,t)*(1-.85*gb(t,.2,.045))});
  one(U,K,'b','cloth',MT.burlapD,pon.translate(0,-.14,0));rope(U,'b',.193,.14,.004);
  for(let k=0;k<2;k++)put(U,K,'b','cloth',MT.rope,tubeG([V3(.098+k*.01,0,.128),V3(.104+k*.018,-.06,.134),V3(.1+k*.026,-.13,.132)],.0045,5),null,1);
  const planks=(par,zone,xs,h,pm,o)=>xs.forEach(x=>{put(par,K,zone,'wood',MT.plankD,plateG(rrect(.06,h*rnd(.9,1.05),.008,x,0),o),pm);
   for(const y of [h/2-.02,.02-h/2])put(par,K,zone,'metal',MT.bolt,HEX,onPlate(pm,x,y,o,.6),1)});
  planks(U,'b',[-.105,-.035,.035,.105],.28,M4(0,.3,0),{t:.016,bv:.003,R:.226,zs:.71,ml:.02});
  planks(U,'b',[-.07,0,.07],.26,M4(0,.3,0,0,Math.PI),{t:.016,bv:.003,R:.226,zs:.69,ml:.02});
  for(const pv of dummy.legs){planks(pv,'l',[-.027,.027],.22,M4(0,-.56,0),{t:.014,bv:.003,R:.088,Rv:.5,ml:.02});for(const y of [-.49,-.64])rope(pv,'l',.098,.098,y)}
  put(H,K,'h','cloth',MT.bandana,headShell((x,y,z)=>.007+.0016*Math.sin(y*60+x*8),[...FRONT(1.62),Math.PI*.535,Math.PI*.37],.45,[56,24]));
  for(const sx of [-1,1])put(H,K,'h','cloth',MT.bandana,tubeG([V3(sx*.084,.03,0),V3(sx*.078,.026,-.06),V3(0,.021,-.102),V3(sx*.02,-.05,-.11)],.0055,6),null,1);
  put(H,K,'h','cloth',MT.cap,headShell(.009,[0,Math.PI*2,0,Math.PI*.35],.5,[48,14]));
  put(H,K,'h','cloth',MT.cap,new THREE.CylinderGeometry(.1,.1,.005,32,1,false,-1.1,2.2),M4(0,.098,.045,.18,0,0,1,1,1.25))}

 // ---- Кофейка: STOP sign on the chest, warning sign on the back, sign pads on shoulders and thighs, coffee-can helmet
 {const K='road',W=MT.vestBlk,sign=(par,zone,shape,mat,pm,o,bolts)=>{one(par,K,zone,'metal',[mat,MT.sEdge],plateG(shape,o),pm);
   for(const [x,y] of bolts)put(par,K,zone,'metal',MT.bolt,HEX,onPlate(pm,x,y,o),1)};
  sign(U,'b',octS(.3),MT.sStop,M4(0,.3,0),{t:.004,R:.207,zs:.71,Rv:.9},[[0,.129],[0,-.129],[.129,0],[-.129,0]]);
  sign(U,'b',rrect(.27,.3,.02),MT.sWarn,M4(0,.3,0,0,Math.PI),{t:.004,R:.207,zs:.73,Rv:.9},[[-.116,.129],[.116,.129],[-.116,-.129],[.116,-.129]]);
  for(const sx of [-1,1]){put(U,K,'b','cloth',W,tubeG([V3(sx*.075,.43,.13),V3(sx*.11,.51,.08),V3(sx*.12,.545,0),V3(sx*.11,.51,-.09),V3(sx*.075,.44,-.14)],.008,4));
   for(const y of [.2,.38])put(U,K,'b','cloth',W,tubeG(arc(.2,.148,y,sx*.78,sx*2.35,12),.007,4))}
  [[apL,MT.sGreen,-1],[apR,MT.sBlue,1]].forEach(([pv,m,sx])=>{sign(pv,'l',rrect(.11,.13,.025,0,.025),m,M4(0,-.012,0,0,sx*Math.PI/2),{t:.004,R:.075,Rv:.075},[[-.04,0],[.04,0]]);
   put(pv,K,'l','cloth',W,ring(.064,.064),M4(0,-.12,0),1)});
  [[pvL,MT.sChev],[pvR,MT.sOrange]].forEach(([pv,m])=>{sign(pv,'l',rrect(.13,.2,.02),m,M4(0,-.21,0),{t:.004,R:.1,Rv:.6},[[-.05,.085],[.05,.085]]);
   for(const y of [-.15,-.28])put(pv,K,'l','cloth',W,ring(.093,.093),M4(0,y,0),1)});
  // tin can: torn label, rolled rims, ribs, an eye slit with riveted edges; dark inside
  const CR=.124,y0=-.084,y1=.188,s0=.046,s1=.07,SW=.82,cyl=(a,b,t0=0,tl=Math.PI*2)=>{const g=new THREE.CylinderGeometry(CR,CR,b-a,72,4,true,t0,tl).translate(0,(a+b)/2,0);
   const uv=g.attributes.uv,p=g.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,(t0+uv.getX(i)*tl)/(Math.PI*2),(p.getY(i)-y0)/(y1-y0));return g};
  for(const g of [cyl(y0,s0),cyl(s1,y1),cyl(s0,s1,SW,Math.PI*2-2*SW)])one(H,K,'h','metal',MT.can,g);
  one(H,K,'h','metal',MT.canIn,new THREE.CylinderGeometry(CR-.0015,CR-.0015,y1-y0,48,1,true).translate(0,(y0+y1)/2,0)).userData.nc=1;
  put(H,K,'h','metal',MT.sEdge,new THREE.CircleGeometry(CR,64).rotateX(-Math.PI/2),M4(0,y1,0));
  for(const [y,r,tb] of [[y0,CR,.0045],[y1,CR,.0045],[0,CR+5e-4,.0016],[.13,CR+5e-4,.0016],[y1,.085,.002]])put(H,K,'h','metal',MT.sEdge,new THREE.TorusGeometry(r,tb,6,72),M4(0,y,0,Math.PI/2),1);
  for(let i=0;i<7;i++){const a=-SW+.1+(2*SW-.2)*i/6;for(const y of [s0-.011,s1+.011])put(H,K,'h','metal',MT.bolt,RIV,
   new THREE.Matrix4().compose(V3(Math.sin(a)*CR,y,Math.cos(a)*CR),new THREE.Quaternion().setFromUnitVectors(_up,V3(Math.sin(a),0,Math.cos(a))),V3(1,.7,1)),1)}
  put(H,K,'h','cloth',W,tubeG([V3(-CR,y0+.006,-.02),V3(-.07,-.1,.03),V3(0,-.108,.055),V3(.07,-.1,.03),V3(CR,y0+.006,-.02)],.005,4),null,1);
  put(U,K,'b','cloth',MT.hoodie,new THREE.TorusGeometry(.088,.034,14,44,Math.PI*1.2).rotateX(-Math.PI/2).rotateY(-.1*Math.PI),M4(0,.54,-.012,-.25,0,0,1.12,.85,1))}
 for(const k of ['road','metal']){put(U,k,'b','cloth',MT.boot,ring(.172,.124,.04),M4(0,-.075,0));put(R,k,'b','metal',MT.bolt,B(.05,.035,.01,.3),M4(0,.895,.126),1)}

 // ---- МВК: heavy chest plate with pressed ribs and welds, back plate, layered pauldrons, plate kilt, welded face mask under a hood
 {const K='metal',ST=[MT.mvk,MT.mvkE],ST2=[MT.mvk2,MT.mvkE],LE=MT.boot,rv=(par,zone,pm,o,pts,s)=>pts.forEach(([x,y])=>put(par,K,zone,'metal',MT.bolt,RIV,onPlate(pm,x,y,o,s),1));
  const sp=(pm,o,pts)=>pts.map(([x,y])=>V3(...bendP(x,y,o.t/2+o.bv,o.R,o.zs||1,o.Rv||0)).applyMatrix4(pm)),line=(a,b,n,f)=>Array.from({length:n+1},(_,i)=>f(lerp(a,b,i/n)));
  const ch=new THREE.Shape();ch.moveTo(-.15,-.22);ch.lineTo(.15,-.22);ch.quadraticCurveTo(.176,-.22,.176,-.19);ch.lineTo(.178,.08);ch.quadraticCurveTo(.13,.12,.14,.2);
  ch.lineTo(.145,.236);ch.lineTo(.075,.236);ch.quadraticCurveTo(0,.14,-.075,.236);ch.lineTo(-.145,.236);ch.lineTo(-.14,.2);ch.quadraticCurveTo(-.13,.12,-.178,.08);
  ch.lineTo(-.176,-.19);ch.quadraticCurveTo(-.176,-.22,-.15,-.22);
  const oc={t:.007,bv:.0022,R:.216,zs:.66,Rv:.75},pF=M4(0,.25,0),ob={...oc,zs:.7,Rv:.8},pB=M4(0,.26,0,0,Math.PI);
  one(U,K,'b','metal',ST,plateG(ch,oc),pF);one(U,K,'b','metal',ST2,plateG(rrect(.33,.42,.04),ob),pB);
  for(const y of [-.13,0])put(U,K,'b','metal',MT.mvkE,tubeG(sp(pF,oc,line(-.165,.165,16,x=>[x,y])),.0055,8));
  put(U,K,'b','metal',MT.mvkE,tubeG(sp(pF,oc,line(-.21,.11,10,y=>[0,y])),.0055,8));put(U,K,'b','metal',MT.mvkE,tubeG(sp(pB,ob,line(-.15,.15,16,x=>[x,.06])),.005,8));
  weld(U,K,'b',sp(pF,oc,line(-.21,.11,8,y=>[.009,y])));for(const s of [-1,1])weld(U,K,'b',sp(pF,oc,[[s*.08,.215],[s*.15,.215]]));
  rv(U,'b',pF,oc,[[-.13,-.2],[-.065,-.2],[0,-.2],[.065,-.2],[.13,-.2],[-.16,-.12],[.16,-.12],[-.16,0],[.16,0],[-.155,.08],[.155,.08],[-.11,.215],[.11,.215]]);
  rv(U,'b',pB,ob,[[-.14,-.19],[.14,-.19],[-.14,.19],[.14,.19],[0,.19],[0,-.19]]);
  for(const sx of [-1,1]){put(U,K,'b','cloth',LE,tubeG([V3(sx*.11,.47,.128),V3(sx*.125,.53,.07),V3(sx*.13,.56,0),V3(sx*.12,.53,-.08),V3(sx*.11,.47,-.15)],.009,4));
   for(const y of [.12,.32]){put(U,K,'b','cloth',LE,tubeG(arc(.214,.157,y,sx*.86,sx*2.28,12),.008,4));put(U,K,'b','metal',MT.bolt,B(.012,.03,.03,.2),M4(sx*.218,y,0),1)}}
  for(const [pv,sx] of [[apL,-1],[apR,1]])for(let j=0;j<3;j++){const r=.079+.004*j,o={t:.005,bv:.0016,R:r,Rv:r},pm=M4(0,-.012,0,0,sx*Math.PI/2),yc=r*(.78-.5*j);
   one(pv,K,'l','metal',j%2?ST2:ST,plateG(rrect(.15-.012*j,.062,.012,0,yc),o),pm);rv(pv,'l',pm,o,[[-.055,yc],[.055,yc]])}
  {const o={t:.005,bv:.0016,R:.2,zs:.75,ml:.016},pm=M4(0,.855,0);[-1.05,-.36,.36,1.05,Math.PI-.62,Math.PI,Math.PI+.62].forEach((a,i)=>{
   one(R,K,'l','metal',i%2?ST:ST2,plateG(rrect(.118,.245,.014,a*o.R,0),o),pm);rv(R,'l',pm,o,[[a*o.R-.04,.1],[a*o.R+.04,.1]])})}
  put(H,K,'h','cloth',MT.hoodieD,headShell((x,y,z)=>.024+.004*Math.sin(y*30+x*9)+.012*ss(-.2,-.9,y),[...BACK(1.02),0,Math.PI*.74],.5,[48,30]));
  // face mask: brow plate, jaw plate curling under the chin, eye slit bridged by a nose bar and side straps
  const mU={t:.005,bv:.0016,R:.094,zs:1.27,Rv:.18},mL={t:.005,bv:.0016,R:.094,zs:1.43,Rv:.15},nb={t:.005,bv:.0015,R:.1,zs:1.38};
  const pU=M4(0,.112,.006),pL=M4(0,.043,.006),pN=M4(0,.058,.006);
  one(H,K,'h','metal',ST,plateG(rrect(.205,.074,.01),mU),pU);one(H,K,'h','metal',ST2,plateG(rrect(.2,.11,.022,0,-.055),mL),pL);
  put(H,K,'h','metal',MT.mvk,plateG(rrect(.024,.06,.004),nb),pN);for(const sx of [-1,1])put(H,K,'h','metal',MT.mvk,plateG(rrect(.022,.075,.004,sx*.088,0),{...nb,R:.098,zs:1.3}),pN);
  weld(H,K,'h',sp(pU,mU,[[-.016,-.035],[.016,-.035]]));weld(H,K,'h',sp(pL,mL,[[-.016,-.004],[.016,-.004]]));weld(H,K,'h',sp(pL,mL,[[0,-.012],[0,-.095]]));
  rv(H,'h',pU,mU,[[-.09,.026],[.09,.026],[-.04,.028],[.04,.028]],.8);rv(H,'h',pL,mL,[[-.088,-.09],[.088,-.09],[-.088,-.02],[.088,-.02]],.8);
  for(const sx of [-1,1])for(let i=0;i<4;i++)for(const y of [-.05,-.066])put(H,K,'h','metal',MT.black,new THREE.CircleGeometry(.0042,10).rotateX(-Math.PI/2),onPlate(pL,sx*(.022+i*.012),y,mL),1)}
 flush();
}

/* ---------- outfits: protection by zone and the mannequin's look ---------- */
const KIT={naked:{n:'Голый',p:{h:0,b:0,l:0}},burlap:{n:'Бомж-сет',p:{h:.15,b:.2,l:.15}},hazmat:{n:'Хазик',p:{h:.3,b:.3,l:.3}},
 road:{n:'Кофейка',p:{h:.35,b:.45,l:.3}},metal:{n:'МВК',p:{h:.5,b:.55,l:.35}}};
// body role -> [shape, material, impact type]; null hides the part
const KV=(()=>{const sk=['skin',MT.skin,'flesh'],c=(m,v='cloth')=>[v,m,'cloth'],bg=c(MT.burlapC,'baggy'),su=['suit',MT.suit,'rubber'];
 const road={leg:c(MT.pants),foot:['boot',MT.boot,'cloth'],sole:['boot',MT.dark,'rubber'],pel:c(MT.pants),tor:c(MT.hoodie),neck:sk,sh:c(MT.hoodie),ua:c(MT.hoodie),fa:c(MT.hoodie),hand:sk,head:sk};
 return{naked:{leg:sk,foot:['bare',MT.skin,'flesh'],sole:null,pel:['skin',MT.shorts,'cloth'],tor:sk,neck:sk,sh:sk,ua:sk,fa:sk,hand:sk,head:sk},
  burlap:{...road,leg:bg,foot:['wrap',MT.burlapC,'cloth'],sole:['wrap',MT.dark,'rubber'],pel:bg,tor:bg,sh:bg,ua:bg,fa:bg},
  hazmat:{leg:su,foot:['hboot',MT.rubber,'rubber'],sole:['hboot',MT.dark,'rubber'],pel:su,tor:su,neck:null,sh:su,ua:su,fa:su,hand:['glove',MT.rubber,'rubber'],head:null},
  road,metal:{...road,hand:['glove',MT.glove,'cloth']}}})();
const kitP=z=>(KIT[S.kit]||KIT.hazmat).p[z]||0,kitSuf=()=>S.kit==='hazmat'?'a':S.kit==='naked'?'':':'+S.kit;
function kitSync(){const k=KIT[S.kit]?S.kit:'hazmat',kv=KV[k];
 for(const m of dummy.parts){const u=m.userData;
  if(u.role){const v=kv[u.role];m.visible=!!v;if(v){m.geometry=VG[u.vg][v[0]]||m.geometry;m.material=v[1];u.mat=v[2]}}
  else if(u.kits)m.visible=u.kits.includes(k)}
 for(let i=colliders.length-1;i>=0;i--)if(colliders[i].userData.dummy)colliders.splice(i,1);
 for(const m of dummy.parts)if(m.visible&&!m.userData.nc)colliders.push(m);sun.shadow.needsUpdate=true}

// everything built so far is the Rust range; the tracking arena replaces it as a whole
const RW=new THREE.Group();scene.add(RW);for(const o of scene.children.slice())if(o!==RW&&o!==sun&&o!==sun.target&&o!==hemi&&o!==camFlash)RW.add(o);
const ACT=()=>S.mode==='track'?ACOL:colliders,infOn=()=>S.mode==='track'?S.tinf:S.inf;

/* ---------- particles, decals, tracers ---------- */
class PS{
 constructor(cap,tex,blend,boost){
  this.cap=cap;this.n=0;
  this.p=new Float32Array(cap*3);this.c=new Float32Array(cap*4);this.s=new Float32Array(cap);
  this.v=new Float32Array(cap*3);this.l=new Float32Array(cap);this.mx=new Float32Array(cap);this.gr=new Float32Array(cap);this.dr=new Float32Array(cap);this.gw=new Float32Array(cap);this.a0=new Float32Array(cap);
  const g=new THREE.BufferGeometry();
  this.ap=new THREE.BufferAttribute(this.p,3).setUsage(THREE.DynamicDrawUsage);this.ac=new THREE.BufferAttribute(this.c,4).setUsage(THREE.DynamicDrawUsage);this.as=new THREE.BufferAttribute(this.s,1).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position',this.ap);g.setAttribute('pc',this.ac);g.setAttribute('psize',this.as);
  this.mat=new THREE.ShaderMaterial({uniforms:{map:{value:tex},scale:{value:500},boost:{value:boost}},
   vertexShader:'attribute float psize;attribute vec4 pc;varying vec4 vC;uniform float scale;void main(){vC=pc;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=psize*scale/max(.05,-mv.z);gl_Position=projectionMatrix*mv;}',
   fragmentShader:'uniform sampler2D map;uniform float boost;varying vec4 vC;void main(){vec4 t=texture2D(map,gl_PointCoord);gl_FragColor=vec4(vC.rgb*t.rgb*boost,vC.a*t.a);}',
   transparent:true,depthWrite:false,blending:blend});
  this.pts=new THREE.Points(g,this.mat);this.pts.frustumCulled=false;this.pts.renderOrder=5;this.pts.userData.fx=1;scene.add(this.pts);
 }
 add(x,y,z,vx,vy,vz,size,life,r,g,b,a,grav=0,drag=0,grow=0){
  const i=this.n<this.cap?this.n++:Math.floor(Math.random()*this.cap);
  this.p[i*3]=x;this.p[i*3+1]=y;this.p[i*3+2]=z;this.v[i*3]=vx;this.v[i*3+1]=vy;this.v[i*3+2]=vz;
  this.c[i*4]=r;this.c[i*4+1]=g;this.c[i*4+2]=b;this.c[i*4+3]=a;this.s[i]=size;this.l[i]=0;this.mx[i]=life;this.gr[i]=grav;this.dr[i]=drag;this.gw[i]=grow;this.a0[i]=a;
 }
 update(dt){
  for(let i=0;i<this.n;i++){
   this.l[i]+=dt;
   if(this.l[i]>=this.mx[i]){const j=--this.n;if(i!==j){this.p.copyWithin(i*3,j*3,j*3+3);this.v.copyWithin(i*3,j*3,j*3+3);this.c.copyWithin(i*4,j*4,j*4+4);this.s[i]=this.s[j];this.l[i]=this.l[j];this.mx[i]=this.mx[j];this.gr[i]=this.gr[j];this.dr[i]=this.dr[j];this.gw[i]=this.gw[j];this.a0[i]=this.a0[j]}i--;continue}
   const d=Math.max(0,1-this.dr[i]*dt);this.v[i*3]*=d;this.v[i*3+1]=this.v[i*3+1]*d-this.gr[i]*dt;this.v[i*3+2]*=d;
   this.p[i*3]+=this.v[i*3]*dt;this.p[i*3+1]+=this.v[i*3+1]*dt;this.p[i*3+2]+=this.v[i*3+2]*dt;
   this.s[i]+=this.gw[i]*dt;const k=this.l[i]/this.mx[i];this.c[i*4+3]=this.a0[i]*(1-k)*(k<.1?k*10:1);
  }
  this.pts.geometry.setDrawRange(0,this.n);this.ap.needsUpdate=this.ac.needsUpdate=this.as.needsUpdate=true;
 }
}
const sparks=new PS(2000,T.soft,THREE.AdditiveBlending,4),dust=new PS(1600,T.smoke,THREE.NormalBlending,1);

const decals=[],DMAT=new THREE.MeshStandardMaterial({map:T.hole,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,roughness:.95,metalness:0,normalMap:T.steelC.nrm});
const DGEO=new THREE.PlaneGeometry(1,1);let dIdx=0;
for(let i=0;i<600;i++){const m=new THREE.Mesh(DGEO,DMAT);m.visible=false;m.renderOrder=2;m.userData.fx=1;scene.add(m);decals.push(m)}
const _v=new THREE.Vector3(),_v2=new THREE.Vector3(),_n=new THREE.Vector3(),_q=new THREE.Quaternion();
function decal(point,normal,obj,size){
 const m=decals[dIdx];dIdx=(dIdx+1)%decals.length;
 scene.attach(m);m.visible=true;m.scale.set(size,size,1);
 m.position.copy(point).addScaledVector(normal,.004);m.lookAt(_v.copy(point).add(normal));m.rotateZ(rnd(0,6.28));
 if(obj&&(obj.userData.dummy||obj.parent!==scene))obj.attach(m);
}
function clearDecals(){for(const m of decals){scene.attach(m);m.visible=false}}
const tracers=[],TGEO=new THREE.CylinderGeometry(.012,.012,1,6);TGEO.rotateX(Math.PI/2);
const TMAT=new THREE.MeshBasicMaterial({map:T.soft,color:new THREE.Color(9,4.6,1.6),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false});
for(let i=0;i<90;i++){const m=new THREE.Mesh(TGEO,TMAT);m.visible=false;m.userData.fx=1;scene.add(m);tracers.push(m)}
const laserDot=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:T.soft,color:new THREE.Color(9,.6,.35),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));laserDot.visible=false;laserDot.userData.fx=1;scene.add(laserDot);

/* ---------- viewmodel ---------- */
const P_=(geo,mat,x,y,z,par,rx=0,ry=0,rz=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.set(rx,ry,rz);par.add(m);return m};
const CZ=(r1,r2,l,s=24)=>{const g=new THREE.CylinderGeometry(r1,r2,l,s);g.rotateX(Math.PI/2);return g};
const CX=(r,l,s=20)=>{const g=new THREE.CylinderGeometry(r,r,l,s);g.rotateZ(Math.PI/2);return g};
function limb(par,a,b,r,mat){const A=new THREE.Vector3(...a),Bv=new THREE.Vector3(...b),d=Bv.clone().sub(A),L=d.length();const m=new THREE.Mesh(new THREE.CapsuleGeometry(r,L,8,16),mat);m.position.copy(A).addScaledVector(d,.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());par.add(m);return m}
function ribMag(par,mat,x,y,z,w,sh,d,n,curve,ribs){let cy=y,cz=z,a=0;for(let i=0;i<n;i++){const sg=new THREE.Group();sg.position.set(x,cy-Math.cos(a)*sh/2,cz-Math.sin(a)*sh/2);sg.rotation.x=a;par.add(sg);P_(B(w,sh*1.08,d,.12),mat,0,0,0,sg);
 if(ribs)for(const sx of [-1,1])for(const dz of [-.018,.012])P_(B(.003,sh*.8,.007,.3),mat,sx*(w/2+.001),0,dz,sg);
 cy-=Math.cos(a)*sh;cz-=Math.sin(a)*sh;a+=curve}}
function rail(par,y,z,len){const g=new THREE.Group();g.position.set(0,y,z);par.add(g);P_(B(.022,.008,len,.2),MT.steel,0,.004,0,g);const n=Math.floor(len/.0105);for(let i=0;i<n;i++)P_(new THREE.BoxGeometry(.022,.004,.0052),MT.steel,0,.010,-len/2+.005+i*.0105,g);return y+.012}
function hands(g,grip,fore){
 const m=MT.glove,s=MT.sleeve,[gy,gz]=grip,[fy,fz]=fore;
 P_(B(.046,.062,.05,.35),m,.006,gy+.005,gz+.012,g,-.25);
 for(let i=0;i<4;i++)limb(g,[-.004,gy+.022-i*.016,gz-.024],[.03,gy+.02-i*.016,gz-.03],.0085,m);
 limb(g,[.028,gy+.03,gz+.012],[.018,gy+.046,gz-.028],.0092,m);
 limb(g,[.02,gy-.012,gz+.04],[.1,gy-.14,gz+.34],.034,s);
 P_(B(.06,.03,.075,.35),m,-.004,fy-.026,fz,g);
 for(let i=0;i<4;i++)limb(g,[-.028,fy-.02,fz-.028+i*.018],[-.033,fy+.014,fz-.028+i*.018],.0082,m);
 limb(g,[.028,fy-.02,fz+.01],[.033,fy+.012,fz-.012],.009,m);
 limb(g,[-.01,fy-.04,fz+.03],[-.17,fy-.22,fz+.36],.036,s);
}
function glassMat(){const gm=new THREE.MeshPhysicalMaterial({color:0x9fe0cf,roughness:.03,metalness:0,transparent:true,opacity:.07,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:2.5,depthWrite:false,
 stencilWrite:true,stencilRef:1,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp});return gm}
function gun(model){
 const g=new THREE.Group(),o={g},s=MT.steel,sc=MT.steelC,w=MT.wood,pl=MT.poly,dk=MT.dark,br=MT.bare;
 if(model==='ak'){
  P_(B(.048,.062,.27,.08),s,0,-.012,.03,g);
  P_(B(.05,.05,.05,.1),s,0,-.005,-.12,g);P_(B(.046,.05,.03,.1),s,0,-.01,.17,g);
  P_(B(.046,.028,.25,.35),s,0,.032,.035,g);for(let i=0;i<5;i++)P_(B(.047,.0035,.007,.3),s,0,.0465,-.06+i*.042,g);
  P_(CZ(.006,.006,.012),br,0,.032,.166,g);
  P_(B(.002,.016,.075),dk,.0245,.012,-.005,g);
  o.bolt=new THREE.Group();g.add(o.bolt);P_(B(.012,.013,.07,.2),br,.0185,.014,-.005,o.bolt);P_(B(.016,.01,.012,.3),br,.033,.012,-.045,o.bolt);P_(CX(.0055,.014),br,.044,.012,-.045,o.bolt);
  P_(B(.003,.012,.13,.3),s,.0255,0,.06,g,0,0,.04);
  P_(B(.028,.022,.05,.2),s,0,.048,-.11,g);P_(B(.026,.004,.07,.3),s,0,.058,-.085,g,.05);P_(B(.011,.012,.006),s,-.0085,.066,-.05,g);P_(B(.011,.012,.006),s,.0085,.066,-.05,g);
  P_(B(.03,.045,.035,.15),s,0,.02,-.33,g);P_(CZ(.012,.012,.2),sc,0,.032,-.225,g);
  for(const z of [-.262,-.278,-.294])P_(CX(.0028,.0255,10),dk,0,.032,z,g);
  P_(B(.038,.022,.13,.3),w,0,.033,-.18,g);
  P_(B(.056,.045,.17,.2),w,0,-.014,-.2,g);P_(B(.0572,.003,.12),dk,0,-.004,-.2,g);P_(B(.0572,.003,.12),dk,0,-.022,-.2,g);
  P_(B(.06,.052,.008,.2),s,0,-.008,-.288,g);P_(B(.058,.05,.008,.2),s,0,-.008,-.112,g);
  P_(CZ(.0095,.0095,.34),sc,0,0,-.43,g);
  P_(B(.026,.03,.035,.15),s,0,.022,-.555,g);P_(B(.0032,.024,.0032),s,0,.056,-.555,g);
  P_(new THREE.TorusGeometry(.011,.0022,8,24,Math.PI*1.3),s,0,.06,-.555,g,0,0,-Math.PI*1.15);
  P_(B(.012,.012,.03),s,0,-.014,-.555,g);P_(CZ(.0035,.0035,.3),br,0,-.017,-.42,g);
  P_(CZ(.012,.012,.035),sc,0,0,-.618,g);
  ribMag(g,MT.bake,0,-.045,-.03,.028,.048,.068,5,.11,true);P_(B(.02,.012,.012),s,0,-.046,.008,g);
  P_(B(.004,.004,.07),s,0,-.055,.06,g);P_(B(.004,.02,.004),s,0,-.047,.025,g);P_(B(.004,.02,.004),s,0,-.047,.095,g);P_(B(.004,.018,.006),s,0,-.05,.055,g,.3);
  P_(B(.03,.095,.042,.3),MT.bake,0,-.085,.12,g,-.28);
  P_(B(.04,.07,.26,.2),w,0,-.032,.30,g,.08);P_(B(.036,.05,.18,.2),w,0,-.06,.33,g,.15);P_(B(.044,.11,.012,.2),s,0,-.05,.435,g);
  if(S.sight!=='iron'){P_(B(.006,.045,.09,.2),s,-.027,.01,0,g);P_(B(.052,.008,.09,.2),s,-.002,.052,0,g);o.railY=rail(g,.056,-.01,.14);o.railZ=-.01}else{o.railY=.066;o.railZ=-.02}
  Object.assign(o,{ironY:.068,ironZ:-.555,ironD:.62,muz:-.635,hand:-.22,eject:[.03,.02,-.02],hip:[.165,-.16,-.33],grip:[-.08,.12],fore:[-.036,-.2]});
 }else if(model==='lr'){
  P_(B(.042,.045,.2,.1),s,0,-.025,.04,g);P_(B(.044,.04,.24,.1),s,0,.015,0,g);
  o.railY=rail(g,.035,0,.24);o.railZ=-.01;
  o.bolt=new THREE.Group();g.add(o.bolt);P_(B(.03,.01,.02,.3),br,0,.026,.125,o.bolt);P_(B(.012,.012,.05),br,.023,.012,0,o.bolt);
  P_(B(.002,.014,.06),dk,.0225,.012,.0,g);
  P_(B(.058,.058,.24,.18),pl,0,.005,-.24,g);
  for(const [x,y,rz] of [[.032,.005,Math.PI/2],[-.032,.005,Math.PI/2],[0,-.027,0]])P_(new THREE.BoxGeometry(.022,.008,.24),s,x,y,-.24,g,0,0,rz);
  P_(CZ(.0085,.0085,.14),sc,0,0,-.43,g);P_(CZ(.011,.011,.05),sc,0,0,-.52,g);
  P_(B(.02,.03,.02),s,0,.035,-.35,g);P_(B(.0035,.025,.0035),s,0,.058,-.35,g);P_(B(.004,.025,.014),s,-.011,.058,-.35,g);P_(B(.004,.025,.014),s,.011,.058,-.35,g);
  P_(B(.026,.012,.03),s,0,.052,.08,g);P_(new THREE.TorusGeometry(.006,.0022,8,16),s,0,.0705,.08,g);P_(B(.024,.012,.006),s,0,.062,.08,g);
  ribMag(g,pl,0,-.045,-.03,.026,.05,.066,4,.06,false);
  P_(B(.03,.1,.04,.3),pl,0,-.085,.1,g,-.3);P_(B(.006,.006,.06),s,0,-.05,.05,g);
  P_(CZ(.009,.009,.2),sc,0,-.005,.25,g);P_(B(.018,.018,.22),s,0,-.06,.25,g,.25);P_(B(.04,.11,.02,.3),pl,0,-.045,.36,g);
  Object.assign(o,{ironY:.0705,ironZ:-.35,ironD:.58,muz:-.545,hand:-.25,eject:[.03,.02,0],hip:[.165,-.16,-.33],grip:[-.085,.1],fore:[-.026,-.25]});
 }else if(model==='mp5'){
  P_(CZ(.026,.026,.3),sc,0,0,0,g);o.railY=rail(g,.028,0,.12);o.railZ=0;P_(B(.02,.02,.04),s,0,.02,-.02,g);
  P_(CZ(.011,.011,.16),sc,0,.022,-.2,g);o.bolt=new THREE.Group();g.add(o.bolt);P_(B(.006,.012,.025),br,-.02,.024,-.22,o.bolt);
  P_(B(.05,.05,.13,.2),pl,0,-.012,-.2,g);P_(CZ(.0095,.0095,.06),sc,0,0,-.3,g);
  P_(new THREE.TorusGeometry(.012,.003,8,20),s,0,.058,-.25,g);P_(B(.003,.02,.003),s,0,.05,-.25,g);P_(B(.012,.035,.01),s,0,.03,-.25,g);
  P_(CX(.012,.024),s,0,.048,.1,g);P_(new THREE.TorusGeometry(.004,.0018,8,14),s,0,.059,.1,g);
  ribMag(g,s,0,-.025,-.09,.022,.046,.05,5,.13,true);
  P_(B(.035,.04,.12,.2),pl,0,-.035,.06,g);P_(B(.03,.1,.04,.3),pl,0,-.075,.08,g,-.25);
  P_(CZ(.005,.005,.2),sc,.018,-.005,.24,g);P_(CZ(.005,.005,.2),sc,-.018,-.005,.24,g);P_(B(.05,.09,.015,.2),s,0,-.02,.34,g);
  Object.assign(o,{ironY:.059,ironZ:-.25,ironD:.45,muz:-.33,hand:-.2,eject:[.028,.012,-.01],hip:[.16,-.15,-.3],grip:[-.075,.08],fore:[-.037,-.2]});
 }else if(model==='thompson'){
  P_(B(.044,.052,.27,.12),s,0,0,.02,g);P_(B(.042,.02,.2,.3),s,0,.034,.02,g);o.railY=rail(g,.044,0,.14);o.railZ=0;
  o.bolt=new THREE.Group();g.add(o.bolt);P_(CZ(.005,.005,.012),br,0,.047,.06,o.bolt);
  P_(CZ(.0095,.0095,.26),sc,0,.005,-.25,g);for(let i=0;i<9;i++)P_(new THREE.TorusGeometry(.0125,.0022,6,20),sc,0,.005,-.15-i*.024,g);
  P_(CZ(.014,.014,.04),sc,0,.005,-.4,g);P_(B(.004,.05,.004),s,0,.03,-.4,g);
  P_(B(.03,.09,.04,.3),w,0,-.06,-.17,g,.15);P_(B(.028,.12,.036,.15),s,0,-.09,-.05,g);
  P_(B(.03,.1,.04,.3),w,0,-.075,.11,g,-.3);P_(B(.006,.006,.06),s,0,-.04,.06,g);
  P_(B(.04,.065,.26,.2),w,0,-.02,.29,g,.06);P_(B(.044,.09,.014,.2),dk,0,-.03,.425,g);
  P_(B(.024,.014,.02),s,0,.045,.12,g);P_(new THREE.TorusGeometry(.006,.002,8,16),s,0,.058,.12,g);
  Object.assign(o,{ironY:.058,ironZ:-.4,ironD:.55,muz:-.42,hand:-.2,eject:[.03,.02,0],hip:[.165,-.15,-.32],grip:[-.07,.11],fore:[-.04,-.17]});
 }else if(model==='smg'){
  P_(B(.042,.055,.3,.1),s,0,0,-.02,g);for(let i=0;i<6;i++)P_(B(.0435,.008,.016,.3),dk,0,0,-.12-i*.028,g);
  o.railY=rail(g,.0275,-.02,.16);o.railZ=-.02;
  o.bolt=new THREE.Group();g.add(o.bolt);P_(B(.008,.012,.03),br,.024,.01,-.02,o.bolt);
  P_(CZ(.008,.008,.08),sc,0,.005,-.21,g);P_(CZ(.011,.011,.03),sc,0,.005,-.25,g);P_(B(.004,.018,.004),s,0,.036,-.165,g);
  P_(B(.024,.11,.03,.15),s,0,-.075,-.06,g);P_(B(.03,.095,.04,.3),pl,0,-.07,.09,g,-.25);P_(B(.006,.006,.05),s,0,-.035,.04,g);
  for(const y of [.012,-.02])P_(CZ(.0045,.0045,.2),sc,0,y,.22,g);P_(B(.03,.06,.012,.2),pl,0,-.005,.325,g);
  P_(B(.02,.012,.02),s,0,.035,.1,g);P_(new THREE.TorusGeometry(.005,.0018,8,14),s,0,.047,.1,g);
  Object.assign(o,{ironY:.045,ironZ:-.165,ironD:.42,muz:-.265,hand:-.15,eject:[.028,.015,-.02],hip:[.16,-.15,-.3],grip:[-.065,.085],fore:[-.03,-.14]});
 }else if(model==='sar'){
  P_(B(.042,.05,.24,.1),s,0,0,.02,g);P_(B(.04,.022,.2,.3),s,0,.03,.03,g);o.railY=rail(g,.041,.02,.14);o.railZ=.02;
  o.bolt=new THREE.Group();g.add(o.bolt);P_(B(.01,.012,.05),br,.022,.012,0,o.bolt);
  P_(B(.044,.04,.22,.25),w,0,-.005,-.2,g);P_(CZ(.008,.008,.3),sc,0,.008,-.4,g);P_(CZ(.011,.011,.04),sc,0,.008,-.56,g);
  P_(B(.02,.02,.02),s,0,.025,-.52,g);P_(B(.0035,.03,.0035),s,0,.045,-.52,g);
  ribMag(g,s,0,-.025,-.04,.024,.042,.05,3,.08,false);
  P_(B(.04,.075,.3,.2),w,0,-.03,.29,g,.1);P_(B(.044,.1,.014,.2),dk,0,-.055,.44,g);P_(B(.006,.006,.06),s,0,-.035,.08,g);
  P_(B(.022,.014,.02),s,0,.048,.1,g);P_(new THREE.TorusGeometry(.0055,.002,8,14),s,0,.06,.1,g);
  Object.assign(o,{ironY:.06,ironZ:-.52,ironD:.6,muz:-.58,hand:-.22,eject:[.03,.02,0],hip:[.165,-.16,-.33],grip:[-.06,.12],fore:[-.03,-.22]});
 }else if(model==='p2'){
  o.bolt=new THREE.Group();g.add(o.bolt);
  P_(B(.03,.03,.19,.15),s,0,.02,-.05,o.bolt);for(let i=0;i<6;i++)P_(B(.031,.018,.003,.3),dk,0,.02,.02+i*.007,o.bolt);
  P_(B(.004,.008,.004),s,0,.039,-.135,o.bolt);P_(B(.016,.008,.006),s,0,.039,.035,o.bolt);
  P_(B(.028,.026,.16,.15),pl,0,-.006,-.04,g);P_(CZ(.006,.006,.02),sc,0,.012,-.15,g);
  P_(B(.028,.1,.038,.25),pl,0,-.06,.04,g,-.22);P_(B(.005,.005,.04),s,0,-.026,-.005,g);
  if(S.sight!=='iron'){o.railY=rail(g,.035,-.06,.07);o.railZ=-.06}else{o.railY=.05;o.railZ=-.06}
  Object.assign(o,{ironY:.043,ironZ:-.135,ironD:.42,muz:-.16,hand:-.08,eject:[.02,.03,-.02],hip:[.14,-.13,-.36],grip:[-.05,.04],fore:[-.075,0]});
 }else{
  P_(B(.07,.085,.32,.08),s,0,-.01,.02,g);P_(B(.066,.025,.2,.3),s,0,.045,.04,g);o.railY=rail(g,.057,.04,.14);o.railZ=.04;
  P_(B(.012,.03,.012),s,-.03,.03,-.18,g);P_(B(.012,.01,.1),s,-.03,.048,-.22,g);P_(B(.012,.03,.012),s,-.03,.03,-.26,g);
  P_(CZ(.011,.011,.5),sc,0,0,-.39,g);P_(CZ(.014,.014,.05),sc,0,0,-.665,g);
  P_(B(.05,.012,.2,.2),s,0,.02,-.26,g);P_(CZ(.012,.012,.3),sc,0,-.032,-.3,g);
  P_(CZ(.005,.005,.28),sc,.015,-.048,-.45,g);P_(CZ(.005,.005,.28),sc,-.015,-.048,-.45,g);
  P_(B(.02,.03,.02),s,0,.02,-.6,g);P_(B(.004,.06,.004),s,0,.055,-.6,g);
  P_(B(.02,.03,.02),s,0,.068,.12,g);P_(new THREE.TorusGeometry(.007,.0024,8,16),s,0,.085,.12,g);
  P_(B(.09,.09,.11,.08),MT.olive,-.02,-.1,-.04,g);for(let i=0;i<5;i++)P_(CX(.0045,.045),MT.brass,-.05,-.035,-.07+i*.016,g);
  P_(B(.03,.1,.04,.3),pl,0,-.09,.11,g,-.25);P_(B(.05,.09,.28,.15),pl,0,-.03,.32,g);P_(B(.055,.11,.02,.3),pl,0,-.04,.46,g);
  o.bolt=new THREE.Group();g.add(o.bolt);P_(B(.015,.015,.03),br,.042,-.005,-.06,o.bolt);
  Object.assign(o,{ironY:.085,ironZ:-.6,ironD:.7,muz:-.69,hand:-.3,eject:[0,-.06,0],hip:[.175,-.17,-.35],grip:[-.09,.11],fore:[-.05,-.3]});
 }
 hands(g,o.grip,o.fore);
 if(S.muz==='brake'){P_(CZ(.015,.015,.06),MT.steelC,0,0,o.muz-.03,g);for(const z of [-.015,.005])P_(new THREE.TorusGeometry(.0155,.003,8,24),MT.dark,0,0,o.muz-.03+z,g);o.muz-=.06}
 else if(S.muz==='sil'){P_(CZ(.021,.021,.18,32),MT.poly,0,0,o.muz-.09,g);P_(CZ(.0215,.0215,.01,32),MT.bare,0,0,o.muz-.17,g);o.muz-=.18}
 if(S.laser){P_(B(.022,.024,.055,.2),MT.poly,.042,-.004,o.hand,g);P_(CZ(.006,.006,.006),MT.lens,.042,-.004,o.hand-.03,g)}
 o.glass=null;
 if(S.sight==='holo'){
  const h=new THREE.Group();h.position.set(0,o.railY,o.railZ);g.add(h);
  const m=MT.holoBox||(MT.holoBox=(()=>{const q=MT.holo.clone();q.color=new THREE.Color(.42,.37,.33);q.roughness=.85;q.metalness=.35;q.envMapIntensity=.3;return q})());
  const brass=MT.brass||(MT.brass=new THREE.MeshStandardMaterial({color:0x6e5d38,metalness:.5,roughness:.7}));
  const rr=(p,w,hh,r)=>{const x=-w/2,y=-hh/2;p.moveTo(x+r,y);p.lineTo(x+w-r,y);p.quadraticCurveTo(x+w,y,x+w,y+r);p.lineTo(x+w,y+hh-r);p.quadraticCurveTo(x+w,y+hh,x+w-r,y+hh);p.lineTo(x+r,y+hh);p.quadraticCurveTo(x,y+hh,x,y+hh-r);p.lineTo(x,y+r);p.quadraticCurveTo(x,y,x+r,y);return p};
  const fsh=rr(new THREE.Shape(),.072,.046,.008);fsh.holes.push(rr(new THREE.Path(),.062,.035,.005));
  const fg=new THREE.ExtrudeGeometry(fsh,{depth:.036,bevelEnabled:true,bevelThickness:.0015,bevelSize:.0012,bevelSegments:2,curveSegments:8});
  fg.translate(0,0,-.018);{const uv=fg.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*8,uv.getY(i)*8)}
  P_(fg,m,0,.075,.012,h);                                         // window frame
  P_(B(.072,.042,.07,.06),m,0,.031,-.005,h);                       // housing under the window
  P_(B(.052,.01,.06,.2),MT.bare,0,.005,-.005,h);                  // rail clamp
  P_(B(.006,.014,.026,.3),m,.031,.008,-.005,h);P_(CX(.006,.008),MT.bare,.037,.008,-.005,h);
  const zr=.0305;                                                 // rear face details
  for(const x of [-.017,.017])P_(B(.017,.009,.003,.25),brass,x,.037,zr,h);
  P_(CZ(.0055,.0055,.004),brass,0,.044,zr,h);P_(CZ(.0032,.0032,.005),MT.bare,0,.044,zr,h);
  for(const x of [-.022,.022]){P_(CZ(.0068,.0068,.003),MT.bare,x,.018,zr,h);P_(B(.0095,.0013,.0012,.2),m,x,.018,zr+.002,h,0,0,Math.PI/4);P_(B(.0095,.0013,.0012,.2),m,x,.018,zr+.002,h,0,0,-Math.PI/4)}
  for(const x of [-.027,.027])P_(CZ(.0028,.0028,.003),MT.bare,x*1.04,.045,zr,h);
  P_(B(.05,.004,.004,.3),MT.bare,0,.0005,.024,h);                 // clamp bar
  const gm=new THREE.MeshPhysicalMaterial({color:0x9fe0cf,roughness:.03,metalness:0,transparent:true,opacity:.07,clearcoat:1,clearcoatRoughness:.02,envMapIntensity:2.5,depthWrite:false,
   stencilWrite:true,stencilRef:1,stencilFunc:THREE.AlwaysStencilFunc,stencilZPass:THREE.ReplaceStencilOp});
  gm.onBeforeCompile=sh=>{sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>','float fres=pow(1.0-abs(dot(normalize(vViewPosition),normal)),3.0);diffuseColor.a=mix(diffuseColor.a,.55,fres);\n#include <opaque_fragment>')};
  o.glass=P_(new THREE.PlaneGeometry(.06,.034),gm,0,.075,.012,h);o.glass.renderOrder=5;o.glass.userData.fx=1;
  const gl=P_(new THREE.PlaneGeometry(.06,.034),new THREE.MeshBasicMaterial({map:T.glint,transparent:true,opacity:.07,blending:THREE.AdditiveBlending,depthWrite:false}),0,.075,.013,h);gl.renderOrder=6;gl.userData.fx=1;
  o.sight=[0,o.railY+.075,o.railZ+.012];o.adsD=.2;
 }else if(S.sight==='simple'){
  const h=new THREE.Group();h.position.set(0,o.railY,o.railZ);g.add(h);const m=MT.holo;
  P_(B(.03,.008,.04,.2),MT.bare,0,.004,0,h);P_(B(.024,.012,.03,.2),m,0,.014,0,h);
  for(const x of [-.016,.016])P_(B(.005,.03,.012,.3),m,x,.03,0,h);
  P_(new THREE.TorusGeometry(.0168,.003,10,36),m,0,.04,0,h);
  o.glass=P_(new THREE.CircleGeometry(.0158,32),glassMat(),0,.04,0,h);o.glass.renderOrder=5;o.glass.userData.fx=1;
  o.sight=[0,o.railY+.04,o.railZ];o.adsD=.24;o.ret='s';
 }else if(S.sight==='8x'){
  const h=new THREE.Group();h.position.set(0,o.railY,o.railZ);g.add(h);const m=MT.holo,ln=MT.slens||(MT.slens=new THREE.MeshStandardMaterial({color:0x0a1420,metalness:.3,roughness:.06,envMapIntensity:2}));
  for(const z of [-.035,.035]){P_(B(.03,.012,.016,.2),MT.bare,0,.006,z,h);P_(new THREE.TorusGeometry(.0175,.004,8,28),m,0,.036,z,h)}
  P_(CZ(.0155,.0155,.2,32),m,0,.036,0,h);P_(CZ(.024,.0155,.06,32),m,0,.036,-.125,h);P_(CZ(.024,.024,.02,32),m,0,.036,-.165,h);
  P_(CZ(.0155,.021,.05,32),m,0,.036,.115,h);P_(CZ(.021,.021,.03,32),m,0,.036,.15,h);
  P_(CX(.007,.018),MT.bare,.022,.036,0,h);P_(new THREE.CylinderGeometry(.007,.007,.014,20),MT.bare,0,.058,0,h);
  P_(new THREE.CircleGeometry(.0225,32),ln,0,.036,-.1755,h,0,Math.PI);P_(new THREE.CircleGeometry(.02,32),ln,0,.036,.1655,h);
  o.sight=[0,o.railY+.036,o.railZ+.165];o.adsD=.09;
 }else{o.sight=[0,o.ironY,o.ironZ];o.adsD=o.ironD}
 const fg=new THREE.Group();fg.position.set(0,0,o.muz);g.add(fg);
 const fm=new THREE.MeshBasicMaterial({map:T.flash,color:new THREE.Color(5,3.4,1.8),transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,side:THREE.DoubleSide});
 P_(new THREE.PlaneGeometry(.16,.16),fm,0,0,-.04,fg);P_(new THREE.PlaneGeometry(.22,.09),fm,0,0,-.09,fg,0,Math.PI/2);P_(new THREE.PlaneGeometry(.22,.09),fm,0,0,-.09,fg,Math.PI/2,Math.PI/2);
 fg.visible=false;fg.traverse(c=>c.userData.fx=1);o.flash=fg;
 g.traverse(c=>{if(c.isMesh){c.frustumCulled=false;if(!c.userData.fx){c.castShadow=true;c.receiveShadow=true}}});
 return o;
}
let GUN=null;const gunRoot=new THREE.Group();vmScene.add(gunRoot);
function rebuildGun(){if(GUN)gunRoot.remove(GUN.g);GUN=gun(W_().model);gunRoot.add(GUN.g)}
const casings=[],CGEO=CZ(.0048,.0048,.024,12);
for(let i=0;i<40;i++){const m=new THREE.Mesh(CGEO,MT.brass);m.visible=false;m.castShadow=true;vmScene.add(m);casings.push({m,v:new THREE.Vector3(),w:new THREE.Vector3(),l:9})}
let cIdx=0;
const reticle=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:T.reticle,color:new THREE.Color(4.5,4.5,4.5),transparent:true,depthTest:false,depthWrite:false,blending:THREE.AdditiveBlending,
 stencilWrite:true,stencilRef:1,stencilFunc:THREE.EqualStencilFunc,stencilFail:THREE.KeepStencilOp,stencilZFail:THREE.KeepStencilOp,stencilZPass:THREE.KeepStencilOp}));
reticle.renderOrder=10;reticle.userData.fx=1;reticle.frustumCulled=false;vmScene.add(reticle);

// every world object casts and receives shadows
scene.traverse(o=>{if(o.isMesh&&!o.userData.fx){o.castShadow=true;o.receiveShadow=true}});dummy.visor.castShadow=false;GRASS.mesh.castShadow=false;
sun.shadow.autoUpdate=false;sun.shadow.needsUpdate=true;

/* ---------- post-processing ---------- */
class VMPass extends Pass{constructor(){super();this.needsSwap=false}
 render(r,w,read){const ac=r.autoClear;r.autoClear=false;r.setRenderTarget(this.renderToScreen?null:read);r.clear(false,true,true);r.render(vmScene,vmCam);r.autoClear=ac}}
const rt=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:true,stencilBuffer:true,samples:0});
const composer=new EffectComposer(renderer,rt);
composer.addPass(new RenderPass(scene,cam));
class LiteGTAO extends GTAOPass{
 setSize(w,h){super.setSize(Math.max(1,Math.round(w*.5)),Math.max(1,Math.round(h*.5)))}
 render(r,w,rd){const g=GRASS.mesh.visible;GRASS.mesh.visible=false;const fv=FOLIAGE.map(f=>f.visible);FOLIAGE.forEach(f=>f.visible=false);super.render(r,w,rd);GRASS.mesh.visible=g;FOLIAGE.forEach((f,i)=>f.visible=fv[i])}}
const gtao=new LiteGTAO(scene,cam,4,4);gtao.updateGtaoMaterial({radius:.55,distanceExponent:1.6,thickness:1.2,scale:1.25,samples:8,distanceFallOff:1,screenSpaceRadius:false});gtao.updatePdMaterial({lumaPhi:10,depthPhi:2,normalPhi:3,radius:5,rings:2,samples:8});gtao.blendIntensity=1;
composer.addPass(gtao);
composer.addPass(new VMPass());
const bloom=new UnrealBloomPass(new THREE.Vector2(4,4),.25,.4,.92);
composer.addPass(bloom);
composer.addPass(new OutputPass());
const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},res:{value:new THREE.Vector2(1,1)},sat:{value:1.22},con:{value:1.08},sharp:{value:.35}},
 vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 res;uniform float sat,con,sharp;varying vec2 vUv;
void main(){vec2 px=1./res;vec3 c=texture2D(tDiffuse,vUv).rgb;
vec3 b=(texture2D(tDiffuse,vUv+vec2(px.x,0.)).rgb+texture2D(tDiffuse,vUv-vec2(px.x,0.)).rgb+texture2D(tDiffuse,vUv+vec2(0.,px.y)).rgb+texture2D(tDiffuse,vUv-vec2(0.,px.y)).rgb)*.25;
c+=(c-b)*sharp;float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);c=(c-.5)*con+.5;c*=vec3(1.02,1.,.97);
gl_FragColor=vec4(clamp(c,0.,1.),1.);}`});
composer.addPass(grade);
const smaa=new SMAAPass(4,4);composer.addPass(smaa);

/* ---------- graphics quality ---------- */
// Auto steps down until the frame rate holds; fixed presets for manual choice.
const LEVELS=[
 {ao:1,scale:1,  grass:1,  shadow:4096,pix:3.7e6},
 {ao:0,scale:1,  grass:1,  shadow:4096,pix:3.7e6},
 {ao:0,scale:.85,grass:.7, shadow:2048,pix:3.0e6},
 {ao:0,scale:.75,grass:.5, shadow:2048,pix:2.4e6},
 {ao:0,scale:.65,grass:.3, shadow:2048,pix:1.8e6},
 {ao:0,scale:.55,grass:.15,shadow:1024,pix:1.3e6}];
const PRESET={high:0,med:2,low:4};
let gLevel=0;const perf={n:0,t0:0,slow:0,fps:0,warm:0};
const curLevel=()=>LEVELS[S.gfx==='auto'?gLevel:PRESET[S.gfx]];
function applyGfx(){
 const L=curLevel();gtao.enabled=!!L.ao;
 GRASS.mesh.count=Math.round(GRASS.max*L.grass);
 if(sun.shadow.mapSize.x!==L.shadow){sun.shadow.mapSize.set(L.shadow,L.shadow);if(sun.shadow.map){sun.shadow.map.dispose();sun.shadow.map=null}}
 sun.shadow.needsUpdate=true;fitView();gfxNote();
}
function gfxNote(){const L=curLevel(),el=$('gfx-st');if(!el)return;const px=renderer.getDrawingBufferSize(_v2);
 el.textContent=(S.gfx==='auto'?'Авто, ступень '+(gLevel+1)+' из '+LEVELS.length+'. ':'')+'Рендер '+px.x+'×'+px.y+', тени '+L.shadow+', AO '+(L.ao?'вкл':'выкл')+', трава '+Math.round(L.grass*100)+'%.'}
function perfTick(t){
 if(!perf.t0){perf.t0=t;perf.n=0;return}
 perf.n++;const el=t-perf.t0;if(el<1000)return;
 perf.fps=perf.n*1000/el;perf.n=0;perf.t0=t;$('c-fps').textContent='FPS '+Math.round(perf.fps);
 if(S.gfx!=='auto'||document.hidden)return;
 if(perf.warm<2){perf.warm++;return}
 if(perf.fps<50){if(++perf.slow>=2&&gLevel<LEVELS.length-1){gLevel++;perf.slow=0;perf.warm=0;applyGfx()}}else perf.slow=0;
}
function gfxReset(){if(S.gfx==='auto'){gLevel=0;perf.slow=0;perf.warm=0;applyGfx()}}

/* ---------- audio ---------- */
// Procedural gunfire: pink-noise powder blast with a fast falling filter, a saturated low punch,
// a short bolt clank and a dark room tail. No tonal oscillators above ~200 Hz, so nothing rings.
let AC=null,master,white,pink,dirtBus,silBus,revSend,crunch,echoIn;
function shaperCurve(drive){const n=1024,c=new Float32Array(n),k=Math.tanh(drive);for(let i=0;i<n;i++){const x=i/(n-1)*2-1;c[i]=Math.tanh(x*drive)/k}return c}
function audioInit(){
 if(AC){if(AC.state==='suspended')AC.resume();return}
 try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){return}
 const sr=AC.sampleRate;
 master=AC.createGain();master.gain.value=S.vol;
 const comp=AC.createDynamicsCompressor();comp.threshold.value=-5;comp.knee.value=3;comp.ratio.value=10;comp.attack.value=.002;comp.release.value=.12;
 master.connect(comp);comp.connect(AC.destination);
 white=AC.createBuffer(1,sr,sr);pink=AC.createBuffer(1,sr,sr);
 {const w=white.getChannelData(0),p=pink.getChannelData(0);let b0=0,b1=0,b2=0,b3=0,b4=0,b5=0,b6=0;
  for(let i=0;i<sr;i++){const x=Math.random()*2-1;w[i]=x;
   b0=.99886*b0+x*.0555179;b1=.99332*b1+x*.0750759;b2=.969*b2+x*.153852;b3=.8665*b3+x*.3104856;b4=.55*b4+x*.5329522;b5=-.7616*b5-x*.016898;
   p[i]=(b0+b1+b2+b3+b4+b5+b6+x*.5362)*.11;b6=x*.115926}}
 // dark, short room tail (range walls), lowpassed so it never shimmers
 const len=Math.floor(sr*1.1),ir=AC.createBuffer(2,len,sr);
 for(let c=0;c<2;c++){const d=ir.getChannelData(c);let lp=0;for(let i=0;i<len;i++){lp+=(Math.random()*2-1-lp)*.18;d[i]=lp*Math.pow(1-i/len,4)*(i<sr*.012?0:1)}}
 const rev=AC.createConvolver();rev.buffer=ir;const rg=AC.createGain();rg.gain.value=.55;rev.connect(rg);rg.connect(master);
 revSend=AC.createBiquadFilter();revSend.type='lowpass';revSend.frequency.value=1600;revSend.connect(rev);
 // open-muzzle bus: soft saturation for a dense, dirty report
 dirtBus=AC.createGain();const sh=AC.createWaveShaper();sh.curve=shaperCurve(1.4);sh.oversample='4x';const dg=AC.createGain();dg.gain.value=.8;
 dirtBus.connect(sh);sh.connect(dg);dg.connect(master);
 // suppressed bus: no distortion, everything above 900 Hz cut
 silBus=AC.createBiquadFilter();silBus.type='lowpass';silBus.frequency.value=900;silBus.Q.value=.5;const sg=AC.createGain();sg.gain.value=.9;silBus.connect(sg);sg.connect(master);
 const ss_=AC.createGain();ss_.gain.value=.25;sg.connect(ss_);ss_.connect(revSend);
 // range echo: two dark slapbacks off the berms (110 ms and 280 ms)
 echoIn=AC.createBiquadFilter();echoIn.type='lowpass';echoIn.frequency.value=1100;
 for(const [d,g] of [[.11,.32],[.28,.17]]){const dl=AC.createDelay(1);dl.delayTime.value=d;const eg=AC.createGain();eg.gain.value=g;const lp=AC.createBiquadFilter();lp.type='lowpass';lp.frequency.value=d>.2?600:850;echoIn.connect(dl);dl.connect(lp);lp.connect(eg);eg.connect(master)}
 // headshot crunch: hard clipper
 crunch=AC.createWaveShaper();crunch.curve=shaperCurve(9);crunch.oversample='4x';const cg=AC.createGain();cg.gain.value=.55;crunch.connect(cg);cg.gain.value=.75;cg.connect(master);
}
const chain=(...n)=>{for(let i=0;i<n.length-1;i++)n[i].connect(n[i+1]);return n[n.length-1]};
function nsrc(buf,t,dur){const s=AC.createBufferSource();s.buffer=buf;s.start(t,Math.random()*(buf.duration-dur-.05),dur+.02);return s}
function filt(type,f0,f1,t,ramp,q){const f=AC.createBiquadFilter();f.type=type;f.frequency.setValueAtTime(f0,t);if(f1)f.frequency.exponentialRampToValueAtTime(f1,t+ramp);f.Q.value=q;return f}
function genv(t,peak,att,dec){const g=AC.createGain();g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+att);g.gain.exponentialRampToValueAtTime(.0001,t+att+dec);return g}
function tone(type,f0,f1,t,ramp,dur){const o=AC.createOscillator();o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+ramp);o.start(t);o.stop(t+dur+.05);return o}
// per-model character: punch sweep p0→p1 over pd, blast filter b0→b1 over bd, blast length bl
// Each weapon is its own recipe, not a tweak of one sound:
// hp: highpass on the whole report (thin vs fat); lp0→lp1 over lpd: how fast the blast darkens; bl: blast length;
// b0→b1, bd, bgn, dr: the low boom; fm: noise formants [freq, Q, gain, length] that carry the timbre;
// cr: supersonic crack; rv/ec: room and berm echo; vol: overall loudness
const SND={
 ak:      {hp:70, lp0:3600,lp1:650, lpd:.12, bl:.30,bg:1,   sn:.5, b0:105,b1:42, bd:.1, bgn:.5, dr:3.4,fm:[[480,2.4,1.1,.12],[1900,3.5,1.25,.07],[3300,4,.5,.03]], cr:1.2, rv:.75,ec:.95,vol:1,   mech:'ak'},
 lr:      {hp:220,lp0:6500,lp1:1600,lpd:.07, bl:.17,bg:1,   sn:.85,b0:175,b1:70, bd:.05,bgn:.32,dr:1.6,fm:[[1300,4,.8,.06],[3900,4,.9,.04]],              cr:1.35,rv:.45,ec:.6, vol:1.15, mech:'lr'},
 mp5:     {hp:160,lp0:2400,lp1:700, lpd:.05, bl:.12,bg:.95, sn:.28,b0:200,b1:90, bd:.04,bgn:.32,dr:1.4,fm:[[950,4,1.3,.06],[480,3,.5,.05]],               cr:0,  rv:.3, ec:.35,vol:1.1,  mech:'roller'},
 m249:    {hp:40, lp0:2800,lp1:360, lpd:.15, bl:.40,bg:1.05,sn:.45,b0:85, b1:30, bd:.2, bgn:1.2,dr:4,  fm:[[300,2.4,1.2,.2],[1500,5,.45,.07]],              cr:.8, rv:.95,ec:1.3, vol:1.05,mech:'belt'},
 thompson:{hp:55, lp0:1700,lp1:380, lpd:.1,  bl:.24,bg:1,   sn:.22,b0:95, b1:36, bd:.12,bgn:1,  dr:2.8,fm:[[250,2.6,1.3,.15],[700,3.5,.8,.09]],             cr:0,  rv:.6, ec:.7, vol:.95, mech:'open'},
 smg:     {hp:320,lp0:4600,lp1:1600,lpd:.04, bl:.09,bg:.95, sn:.6, b0:240,b1:120,bd:.03,bgn:.2, dr:1.2,fm:[[2300,5,1.1,.05],[1150,4,.5,.04]],             cr:0,  rv:.25,ec:.3, vol:1.15, mech:'smg'},
 sar:     {hp:80, lp0:5200,lp1:700, lpd:.14, bl:.34,bg:1,   sn:.7, b0:115,b1:38, bd:.13,bgn:.6, dr:3,  fm:[[620,2.8,.8,.12],[2700,3.5,1.3,.07],[4500,4,.6,.03]], cr:2,rv:.9, ec:1.4, vol:1.02,mech:'sar'},
 p2:      {hp:260,lp0:7000,lp1:2000,lpd:.04, bl:.09,bg:.95, sn:.9, b0:225,b1:95, bd:.03,bgn:.22,dr:1.3,fm:[[3000,4,1.1,.035],[1600,4,.6,.04]],            cr:.5, rv:.35,ec:.45,vol:1.15, mech:'slide'},
};
// one metallic impact: band-passed white noise, highpassed so it stays a click, not a tone
function clank(t,f,g,d,dst=master){chain(nsrc(white,t,d+.01),filt('bandpass',f,0,t,0,2.4),filt('highpass',900,0,t,0,.7),genv(t,g,.0008,d),dst)}
const MECH={
 ak:t=>{clank(t+.012,1700,.17,.032);clank(t+.05,1250,.13,.036)},
 lr:t=>{clank(t+.01,3300,.08,.018);clank(t+.038,2600,.07,.02)},
 roller:t=>{clank(t+.007,2900,.15,.014);clank(t+.03,3600,.05,.01)},
 open:t=>{clank(t-.004,1050,.16,.04);clank(t+.03,1600,.07,.025)},
 smg:t=>{clank(t-.003,1800,.12,.022);clank(t+.025,2500,.05,.012)},
 sar:t=>{clank(t+.012,2100,.13,.03);clank(t+.056,1500,.11,.032)},
 slide:t=>{clank(t+.01,3600,.13,.016);clank(t+.034,2800,.11,.02)},
 belt:t=>{clank(t+.012,1500,.16,.035);for(let i=0;i<3;i++)clank(t+.03+i*.016+rnd(0,.006),rnd(3800,5200),.045,.008)}};
function sndShot(){if(!AC)return;
 const t=AC.currentTime+.002,p=SND[W_().model]||SND.lr,sil=S.muz==='sil',brk=S.muz==='brake',v=rnd(.94,1.05);
 const G=AC.createGain();G.gain.value=p.vol*(sil?.75:1);G.connect(sil?silBus:dirtBus);
 const rs=AC.createGain();rs.gain.value=p.rv*(sil?.3:1);G.connect(rs);rs.connect(revSend);
 const hp=AC.createBiquadFilter();hp.type='highpass';hp.frequency.value=p.hp;hp.Q.value=.6;hp.connect(G);
 const bl=p.bl*(sil?.6:1)*(brk?1.1:1);
 // 1. powder blast and its first millisecond
 chain(nsrc(pink,t,bl),filt('lowpass',p.lp0*(brk?1.3:1)*v,p.lp1,t,p.lpd,.7),genv(t,p.bg*v,.0012,bl),hp);
 chain(nsrc(white,t,.01),filt('lowpass',sil?1500:p.lp0*1.4,0,t,0,.6),genv(t,(sil?.1:p.sn)*v,.0004,.007),hp);
 // 2. formants: the part that makes one gun sound coarse and another hollow or sharp
 for(const [fq,q,g,dl] of p.fm)chain(nsrc(pink,t,dl),filt('bandpass',fq*v,fq*.8,t,dl,q),genv(t,g*(sil?.4:1)*v,.001,dl),hp);
 // 3. low boom, saturated; goes around the highpass so even thin guns keep a little weight
 {const sh=AC.createWaveShaper();sh.curve=shaperCurve(sil?1:p.dr);chain(tone(sil?'sine':'triangle',p.b0*v,p.b1,t,p.bd*.6,p.bd+.05),genv(t,p.bgn*(sil?.5:1),.001,p.bd),sh,G)}
 // 4. supersonic crack (rifle rounds only) and the echo off the berms
 if(p.cr&&!sil)chain(nsrc(white,t,.008),filt('highpass',3000,0,t,0,.8),genv(t,p.cr*v,.0003,.006),master);
 chain(nsrc(pink,t,bl),filt('lowpass',1400,350,t,.1,.7),genv(t,p.ec*(sil?.2:1),.002,bl),echoIn);
 // 5. action noise, unfiltered by the suppressor
 (MECH[p.mech]||MECH.lr)(t);if(sil)clank(t+.012,2400,.1,.02);
}
// reload: magazine out, magazine in, bolt or slide; belt-fed opens and slams the lid
function sndReload(){if(!AC)return;const t=AC.currentTime+.02,m=W_().model;
 if(m==='m249'){clank(t+.05,1400,.16,.04);clank(t+.32,4200,.06,.02);clank(t+.42,3800,.06,.02);clank(t+.62,1100,.2,.05);return}
 clank(t+.05,1300,.13,.035);clank(t+.09,2400,.05,.015);
 clank(t+.36,900,.2,.04);clank(t+.38,3200,.09,.012);
 if(m==='p2'){clank(t+.6,3400,.16,.02);return}
 clank(t+.56,1900,.13,.03);clank(t+.64,1300,.17,.035)}
function sndHit(head){if(!AC)return;const t=AC.currentTime;
 if(!head){ // dry body tick
  chain(nsrc(white,t,.025),filt('bandpass',2300,0,t,0,.9),genv(t,.6,.0008,.016),master);
  chain(tone('sine',380,140,t,.02,.04),genv(t,.4,.001,.028),master);
 }else{ // headshot: three distorted noise cracks over a hard impact
  for(const [d,g] of [[0,1],[.016,.75],[.031,.5]])chain(nsrc(white,t+d,.05),filt('bandpass',2000,650,t+d,.035,1.2),genv(t+d,g,.0008,.035),crunch);
  chain(nsrc(pink,t,.07),filt('lowpass',1400,220,t,.05,.8),genv(t,.9,.001,.06),master);
  chain(tone('sine',200,55,t,.05,.1),genv(t,.85,.001,.08),master);
 }
}
function sndPing(delay){if(!AC)return;const t=AC.currentTime+delay; // brass on dirt: two dull ticks, no ringing tones
 chain(nsrc(white,t,.03),filt('bandpass',rnd(2200,2900),0,t,0,2),genv(t,.07,.001,.03),master);
 chain(nsrc(white,t+.07,.02),filt('bandpass',rnd(1800,2400),0,t,0,2),genv(t+.07,.035,.001,.02),master)}
function sndDry(){if(!AC)return;const t=AC.currentTime; // hammer on empty chamber
 for(const [d,g] of [[0,.3],[.045,.18]])chain(nsrc(white,t+d,.015),filt('highpass',2500,0,t+d,0,.7),genv(t+d,g,.0005,.01),master);
 chain(tone('sine',300,150,t,.02,.04),genv(t,.15,.001,.025),master)}

/* ---------- game state ---------- */
const view={yaw:0,pitch:0},mouse={x:0,y:0},player={x:0,v:0,crouch:false,ctrl:false,eye:1.72,bob:0},keys={};
let locked=false,noLock=false,trig=false,ads=false,adsT=0,burstIdx=0,nextT=0,ammo=0,bloomV=0,lastShot=-1e9,reloadUntil=0,flashT=-1e9;
const tg={x:0,y:0},tgBase={x:0,y:0},recA={x:0,y:0};
const vj={x:0,y:0,z:0},punch={p:0,y:0},shake={p:0,y:0,r:0},lag={x:0,y:0},vk={k:0,v:0},bot={x:0,v:0,dir:1,next:0,ph:0},sway={p:0,y:0};
let sess=null,series=null,heat=0,smokeT=-1e9;const gh={y:0,p:0},GHOST=$('ghost');const tail={x:0,y:0};const proj=[];
const newSeries=()=>({t0:0,dmg:0,frags:0,ttk:0});
const ZOOM={holo:1.5,simple:1.15,'8x':8,iron:1.1},zoomOf=()=>ZOOM[S.sight]||1.1;
// aim-in speed (1/s) and scoped sway per sight: the 8x is slow to raise and drifts more
const ADSR={holo:7,simple:7.5,'8x':3.6,iron:8},SWAYK={holo:1,simple:1,'8x':1.7,iron:1};
const mods=()=>{const cr=player.crouch||player.ctrl,mv=Math.abs(player.v)>.6,a=adsT>.5;
 return{rec:(cr?.5:1)*(S.muz==='brake'?.5:1)*(S.sight==='8x'?1.5:1)*S.str,
  cone:(a?(S.sight==='holo'?.8:1)*(S.laser?.8:1):2.3*(S.laser?.5:1))*(cr?.6:1)*(mv?2.6:1),
  vel:S.muz==='sil'?.75:1,dmg:S.muz==='sil'?.75:S.muz==='brake'?.85:1,mv,cr,a}};
function falloff(d){const f=W_().fall;return 1-(1-f[2])*clamp((d-f[0])/(f[1]-f[0]),0,1)}
function placeTargets(){dummy.root.position.set(bot.x,S.drill==='sw'?-200:TY()-(S.drill==='react'?2.3:0),-S.dist);for(const k in NEST)NEST[k].position.z=-S.dist;sun.shadow.needsUpdate=true;wall.position.set(0,0,S.drill==='sw'?-70:-S.dist-7);PLATES.root.position.set(0,S.drill==='sw'?0:S.drill==='tr'?TY():-200,S.drill==='tr'?18-S.dist:0)}
function aimReset(){view.yaw=0;view.pitch=S.mode==='track'?Math.atan2(BALL_Y-(player.eye+.12),-BALL_Z):Math.atan2(1.3-(player.eye+.12),S.dist);tg.x=tg.y=tgBase.x=tgBase.y=recA.x=recA.y=0}
function newSession(t){sess={t0:t,tFirst:0,shots:[],dmg:0,ttk:0,kills:0,m0:{...mouse},tg0:{...tg},maxBurst:0,burst:0,w:S.w,d:S.dist}}
function reload(full){if(!full)sndReload();series=null;if(sess&&sess.shots.length)finalize();sess=null;ammo=W_().mag;trig=false;bloomV=0;reloadUntil=full?0:performance.now()+700;hud();msg()}
function fire(t){
 const w=W_(),md=mods(),p=pts(),TR=S.mode==='track';
 if(!TR){
 if(!sess)newSession(t);
 if(!sess.shots.length)sess.tFirst=t;
 if(!series)series=newSeries();if(!series.t0)series.t0=t;
 if((S.drill==='f8'||S.drill==='strafe'||S.drill==='burst')&&!DR.cur)DR.cur={sh:0,hd:0,hit:0,ov:0,ea:0,max:DRILL[S.drill].max};
 if(DR.cur){DR.cur.sh++;if(S.drill==='burst'&&burstIdx>=4)DR.cur.ov++;if(DR.cur.sh>=DR.cur.max)trig=false}
 if(S.drill==='react'&&DR.phase==='wait')DR.fs++;
 if((S.drill==='sw'||S.drill==='tr')&&!DR.t0){DR.t0=t;if(S.drill==='tr')DR.res=''}
 }
 if(!infOn())ammo--;lastShot=t;heat++;
 const cone=(w.cone+bloomV)*md.cone,r=cone*Math.sqrt(Math.random()),th=Math.random()*Math.PI*2;
 const yaw=view.yaw+sway.y*D2R+r*Math.cos(th)*D2R,pitch=view.pitch+sway.p*D2R+r*Math.sin(th)*D2R;
 const dir=new THREE.Vector3(-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));
 const o=cam.position.clone().addScaledVector(dir,.3);
 const shot=TR?{t,z:'m'}:{t,ideal:[-(tg.x-sess.tg0.x),-(tg.y-sess.tg0.y)],me:[mouse.x-sess.m0.x,mouse.y-sess.m0.y],mv:md.mv,cr:md.cr,a:md.a,z:'m',dmg:0,cross:null,botV:Math.sign(bot.v)};
 if(!TR){sess.shots.push(shot);sess.burst++;sess.maxBurst=Math.max(sess.maxBurst,sess.burst)}else if(TRK.st==='run')TRK.sh++;
 const tr=tracers.find(m=>!m.visible&&!m.userData.busy)||null;if(tr)tr.userData.busy=1;
 proj.push({p:o,v:dir.multiplyScalar(w.vel*md.vel),o:o.clone(),shot,tr,life:0,dm:md.dmg,sess:TR?null:sess,ser:TR?null:series,dr:TR?null:DR.cur,trk:TR&&TRK.st==='run'?TRK.id:0});
 bloomV=Math.min(w.bloomMax,bloomV+w.bloom);
 burstIdx++;const k=Math.min(burstIdx,p.length-1);
 // past the end of the pattern (infinite ammo): hold the last point and let it wander sideways
 if(burstIdx>p.length-1){tail.x=clamp(tail.x+rnd(-1.8,1.8)-tail.x*.08,-7,7);tail.y=rnd(-.8,.8)}else{tail.x=0;tail.y=0}
 tg.x=tgBase.x+(p[k][0]+tail.x)*DEG*md.rec;tg.y=tgBase.y+(p[k][1]+tail.y)*DEG*md.rec;
 if(w.semi)tg.x+=rnd(-3,3)*DEG*md.rec;
 {const K=S.kick,P=.6+.6*K,J=1+2*K;
 punch.p+=.45*md.rec*P;punch.y+=rnd(-.15,.15)*md.rec*P;
 shake.p+=rnd(-.08,.08)*J;shake.y+=rnd(-.08,.08)*J;shake.r+=rnd(-.4,.4)*D2R*(md.mv?2:1)*(1+1.2*K);
 vk.v+=(md.a?1.6:2.4)*P;vj.x+=rnd(.006,.012)*K;vj.y+=rnd(-.008,.008)*K;vj.z+=rnd(-.022,.022)*K}
 GUN.flash.visible=S.muz!=='sil'&&!(S.sight==='8x'&&adsT>.8);GUN.flash.rotation.z=rnd(0,6.28);GUN.flash.scale.setScalar(rnd(.8,1.2)*(S.muz==='brake'?1.4:1)*(1-.55*adsT));flashT=t;
 vmFlash.intensity=(S.muz==='sil'?.4:9)*(1-.65*adsT);camFlash.intensity=S.muz==='sil'?1:40;
 const mWorld=cam.localToWorld(gunRoot.localToWorld(new THREE.Vector3(0,0,GUN.muz)));
 const fw=new THREE.Vector3(0,0,-1).applyQuaternion(cam.quaternion);
 for(let i=0;i<3;i++)dust.add(mWorld.x+fw.x*.25,mWorld.y+fw.y*.25,mWorld.z+fw.z*.25,rnd(-.25,.25)+fw.x*.8,rnd(.25,.6),rnd(-.25,.25)+fw.z*.8,.07,rnd(.9,1.8),.55,.54,.52,S.muz==='sil'?.05:.085,-.18,1.4,.42);
 const c=casings[cIdx];cIdx=(cIdx+1)%casings.length;const e=GUN.eject;
 c.m.position.copy(gunRoot.localToWorld(new THREE.Vector3(e[0],e[1],e[2])));c.m.visible=true;c.l=0;
 c.v.set(rnd(.9,1.4),rnd(.6,1.1),rnd(.1,.4));if(W_().model==='m249')c.v.set(rnd(-.1,.1),-.6,.1);
 c.w.set(rnd(-20,20),rnd(-20,20),rnd(-20,20));sndPing(rnd(.35,.6));
 sndShot();if(w.semi)trig=false;
 if(!infOn()&&ammo<=0){trig=false;sndDry()}
 hud();
}
const ray=new THREE.Raycaster();
function updateProj(dt,t){
 for(let i=proj.length-1;i>=0;i--){
  const b=proj[i];b.life+=dt;const prev=b.p.clone();
  b.v.y-=9.81*dt;b.p.addScaledVector(b.v,dt);
  const seg=_v.subVectors(b.p,prev),len=seg.length(),tz=-S.dist;
  if(b.sess&&!b.shot.cross&&prev.z>tz&&b.p.z<=tz){const f=(prev.z-tz)/(prev.z-b.p.z);b.shot.cross=[lerp(prev.x,b.p.x,f)-dummy.root.position.x,lerp(prev.y,b.p.y,f)-dummy.root.position.y-1.3]}
  ray.set(prev,seg.clone().divideScalar(len));ray.far=len;
  const hit=ray.intersectObjects(ACT(),false)[0];
  let end=null,normal=null,obj=null;
  if(hit){end=hit.point;obj=hit.object;normal=hit.face?hit.face.normal.clone().transformDirection(obj.matrixWorld):new THREE.Vector3(0,1,0)}
  else if(b.p.y<=0&&prev.y>0){const f=prev.y/(prev.y-b.p.y);end=prev.clone().lerp(b.p,f);normal=new THREE.Vector3(0,1,0)}
  if(b.tr){const trav=b.p.distanceTo(b.o);if(trav>4&&!end){b.tr.visible=true;const L=Math.min(7,trav-3),d=b.v.clone().normalize();b.tr.position.copy(b.p).addScaledVector(d,-L/2);b.tr.quaternion.setFromUnitVectors(_v2.set(0,0,1),d);b.tr.scale.set(1,1,L)}else b.tr.visible=false}
  if(end){impact(b,end,normal,obj,t);if(b.tr){b.tr.visible=false;b.tr.userData.busy=0}proj.splice(i,1);continue}
  if(b.life>4||b.p.z<-1500){if(b.tr){b.tr.visible=false;b.tr.userData.busy=0}proj.splice(i,1)}
 }
}
function impact(b,pt,n,obj,t){
 const type=obj?obj.userData.mat:GTYPE[S.map]||'dirt';
 if(obj&&obj.userData.ball){ballHit(b,pt,n,t,obj);return}
 if(obj&&obj.userData.dummy){
  const z=obj.userData.zone,d=Math.hypot(pt.x-b.o.x,pt.z-b.o.z);
  const dmg=W_().dmg*(z==='h'?2:z==='b'?1:.5)*falloff(d)*b.dm*(1-kitP(z)),own=b.sess===sess&&sess,ser=b.ser;
  if(own){b.shot.z=z;b.shot.dmg=dmg;sess.dmg+=dmg}
  if(b.dr){b.dr.hit++;if(z==='h')b.dr.hd++}
  if(S.drill==='react')reactHit(t);
  if(ser){ser.dmg+=dmg;while(ser.dmg>=(ser.frags+1)*100){ser.frags++;if(!ser.ttk)ser.ttk=t-ser.t0;if(own){sess.kills++;if(!sess.ttk||ser.ttk<sess.ttk)sess.ttk=ser.ttk}killToast(ser)}if(S.drill==='tr'&&ser.frags&&DR.t0&&!DR.kill){DR.kill=t;sndPing(.9)}}
  hitmark(z==='h');sndHit(z==='h');dmgPop(pt,dmg,z,t);
  {const F=dummy.fl,side=Math.sign(pt.x-dummy.root.position.x)||1;F.vx-=(z==='h'?1:z==='b'?1.7:.8)*rnd(.8,1.15);F.vz+=side*(z==='l'?.5:1.1)*rnd(.6,1.2);if(z==='h')F.vh-=3.8}
  const mt=obj.userData.mat;
  if(mt==='armor'||mt==='metal')for(let i=0;i<16;i++)sparks.add(pt.x,pt.y,pt.z,n.x*rnd(1,4)+rnd(-2,2),n.y*rnd(1,4)+rnd(0,3),n.z*rnd(1,4)+rnd(-2,2),.025,rnd(.15,.4),1,.6,.25,1,9,1.5);
  else if(mt==='glass'){for(let i=0;i<14;i++)sparks.add(pt.x,pt.y,pt.z,n.x*rnd(1,3)+rnd(-1.5,1.5),rnd(0,2.5),n.z*rnd(1,3)+rnd(-1.5,1.5),.02,rnd(.2,.45),.9,.95,1,1,9,1);for(let i=0;i<6;i++)dust.add(pt.x,pt.y,pt.z,n.x*rnd(.5,1.5),rnd(.2,1),n.z*rnd(.5,1.5),.03,rnd(.4,.7),.85,.9,.92,.7,6,1,0)}
  else{const dc=mt==='flesh'?[.32,.05,.04]:mt==='rubber'?[.55,.48,.12]:[.3,.25,.2];
   for(let i=0;i<9;i++)dust.add(pt.x,pt.y,pt.z,n.x*rnd(.6,1.8)+rnd(-.4,.4),rnd(.3,1.4),n.z*rnd(.6,1.8)+rnd(-.4,.4),.028,rnd(.45,.85),dc[0],dc[1],dc[2],.95,9,.6,0);
   for(let i=0;i<3;i++)dust.add(pt.x,pt.y,pt.z,n.x*rnd(.2,.6),rnd(0,.4),n.z*rnd(.2,.6),.09,rnd(.4,.7),.5,.47,.4,.35,.3,2,.35)}
  decal(pt,n,obj,.035);
 }else{
  if(obj&&obj.userData.plate!=null)plateHit(obj.userData.plate,t);
  const colr={concrete:[.75,.73,.69],wood:[.55,.4,.26],metal:[.5,.5,.5],sand:[.62,.56,.42],dirt:[.5,.42,.32],snow:[.93,.95,.98],glass:[.85,.92,.95]}[type]||[.6,.6,.6],k=S.dist>60?1.6:1;
  for(let i=0;i<10;i++)dust.add(pt.x,pt.y,pt.z,n.x*rnd(.5,2)+rnd(-.5,.5),n.y*rnd(.5,2)+rnd(0,1),n.z*rnd(.5,2)+rnd(-.5,.5),.18*k,rnd(.6,1.4),colr[0],colr[1],colr[2],.6,1.5,2.5,.6*k);
  if(type==='metal'||type==='concrete')for(let i=0;i<(type==='metal'?14:6);i++)sparks.add(pt.x,pt.y,pt.z,n.x*rnd(2,5)+rnd(-2,2),n.y*rnd(2,5)+rnd(0,2),n.z*rnd(2,5)+rnd(-2,2),.03*k,rnd(.1,.3),1,.65,.3,1,9,1);
  if(type==='wood')for(let i=0;i<6;i++)sparks.add(pt.x,pt.y,pt.z,n.x*rnd(1,3)+rnd(-1,1),rnd(1,3),n.z*rnd(1,3),.03*k,rnd(.3,.6),.12,.08,.04,1,9,.5);
  if(obj&&type!=='dirt')decal(pt,n,obj,type==='metal'?.04:.06);
 }
}
function finalize(){const s=sess;if(!s||!s.shots.length)return;const st=stats(s);
 if(s.shots.length>=10){const D=dayRec();D.n++;D.sh+=st.n;D.hit+=st.hit;D.hd+=st.c.h;if(s.ttk&&(!D.ttk||s.ttk<D.ttk))D.ttk=Math.round(s.ttk);const ks=Object.keys(S.days).sort();while(ks.length>60)delete S.days[ks.shift()]}
 if(s.shots.length>=10){S.hist.unshift({w:G[s.w].n,d:s.d,a:st.acc,dmg:Math.round(s.dmg),ttk:s.ttk?Math.round(s.ttk):0});S.hist=S.hist.slice(0,10);const k=s.w+'@'+s.d+kitSuf();if(s.ttk&&(!S.best[k]||s.ttk<S.best[k]))S.best[k]=Math.round(s.ttk);save()}
 showStats(st,s);drawChart(s);renderHist();renderProg()}
function stats(s){
 const h=s.shots,n=h.length||1,c={h:0,b:0,l:0,m:0};h.forEach(q=>c[q.z]++);
 const hitN=a=>a.filter(q=>q.z!=='m').length,f8=h.slice(0,8),rs=h.slice(8),cr=h.filter(q=>q.cross),bv=cr.filter(q=>q.botV);
 return{n:h.length,c,hit:hitN(h),acc:Math.round(hitN(h)/n*100),f8:f8.length?Math.round(hitN(f8)/f8.length*100):null,rs:rs.length?Math.round(hitN(rs)/rs.length*100):null,
  mx:cr.reduce((a,q)=>a+q.cross[0],0)/(cr.length||1),my:cr.reduce((a,q)=>a+q.cross[1],0)/(cr.length||1),lag:bv.reduce((a,q)=>a+q.cross[0]*q.botV,0)/(bv.length||1),
  mv:h.filter(q=>q.mv).length/n,cr:h.filter(q=>q.cr).length/n,ads:h.filter(q=>q.a).length/n};
}
function showStats(st,s){
 $('lw').textContent='Последний зажим · '+G[s.w].n+' · '+s.d+' м';
 $('acc').innerHTML=st.acc+'<small>%</small>';$('sub').textContent='пуль в цель: '+st.hit+' из '+st.n;
 $('z-h').textContent=st.c.h;$('z-b').textContent=st.c.b;$('z-l').textContent=st.c.l;$('z-m').textContent=st.c.m;
 $('s-dmg').textContent=Math.round(s.dmg);$('s-ttk').textContent=s.ttk?Math.round(s.ttk)+' мс':'не набрано';
 $('s-k').textContent=s.kills;$('s-f8').textContent=st.f8==null?'—':st.f8+'%';$('s-rs').textContent=st.rs==null?'—':st.rs+'%';best();
 const t=[],th=.25,d=s.d;
 if(st.n<10)t.push('Нужно от 10 пуль.');
 else{
  if(st.ads<.5)t.push('Целься (ПКМ).');
  if(st.cr<.5)t.push('Присядь (C).');
  if(st.mv>.4)t.push('Не стреляй на ходу.');
  if(st.my>th)t.push('Уходит вверх — тяни сильнее.');
  else if(st.my<-th)t.push(d>=100?'Пули падают — целься выше.':'Перетягиваешь вниз.');
  if(S.bot&&st.lag<-.25)t.push('Бери упреждение.');
  else if(st.mx<-th)t.push('Уводит влево.');else if(st.mx>th)t.push('Уводит вправо.');
  if(d>=75&&s.maxBurst>10&&st.acc<60)t.push('Далеко — бей по 3–5 патронов.');
  if(st.f8!=null&&st.rs!=null&&st.f8<st.rs-20)t.push('Первые пули уходят — тяни сразу.');
  if(!t.length)t.push(st.acc>=85?'Чисто. Попробуй дальше.':'Почти. Ещё пару зажимов.');
 }
 $('tip').textContent=t.slice(0,3).join(' ');
}
function best(){const b=S.best[S.w+'@'+S.dist+kitSuf()];$('s-bs').textContent=b?b+' мс':'—'}

/* ---------- HUD ---------- */
function hud(){$('am').innerHTML=infOn()?W_().mag+'<small> / ∞</small>':ammo+'<small> / '+W_().mag+'</small>';const a=[{holo:'голо',simple:'простой прицел','8x':'8x',iron:'мушка'}[S.sight]];if(S.laser)a.push('лазер');if(S.muz!=='none')a.push(S.muz==='brake'?'тормоз':'глушитель');$('wn').textContent=W_().n+' · '+a.join(', ')+' · '+(S.mode==='track'?'арена':S.dist+' м')}
function msg(){const o=$('ov');let s='';if(!locked&&!noLock)s='Кликни по полю, чтобы захватить мышь';else if(performance.now()<reloadUntil)s='Перезарядка…';else if(ammo<=0)s='Магазин пуст — нажми R';o.textContent=s;o.hidden=!s}
function hitmark(head){const h=$('hm');h.classList.remove('on','hd');void h.offsetWidth;h.classList.add('on');if(head)h.classList.add('hd')}
let killTimer=0;function killToast(ser){const k=$('kill');k.textContent='Фраг'+(ser.frags>1?' ×'+ser.frags:'')+' · TTK '+Math.round(ser.ttk)+' мс';k.classList.add('on');clearTimeout(killTimer);killTimer=setTimeout(()=>k.classList.remove('on'),1600)}
const pops=[];{const box=$('dmgs');for(let i=0;i<32;i++){const e=document.createElement('i');e.hidden=true;box.appendChild(e);pops.push({e,p:new THREE.Vector3(),t0:-1e9,dx:0})}}
let popI=0;
function dmgPop(pt,dmg,z,t){const q=pops[popI];popI=(popI+1)%pops.length;q.p.copy(pt);q.t0=t;q.dx=rnd(-26,26);q.e.textContent='-'+Math.round(dmg);q.e.className=z==='h'?'h':z==='l'?'l':'';q.e.hidden=false}
function updPops(t){for(const q of pops){if(q.e.hidden)continue;const a=(t-q.t0)/850;if(a>=1){q.e.hidden=true;continue}const v=_v.copy(q.p).project(cam);if(v.z>1){q.e.hidden=true;continue}
 const x=(v.x*.5+.5)*VW+q.dx*a,y=(-v.y*.5+.5)*VH-16-a*48,sc=a<.12?1.4-a*3.3:1;q.e.style.transform='translate('+x.toFixed(1)+'px,'+y.toFixed(1)+'px) translate(-50%,-50%) scale('+sc.toFixed(2)+')';q.e.style.opacity=(1-a*a).toFixed(2)}}
const hc=$('hintc'),hx=hc.getContext('2d');
function drawHint(){hc.hidden=!S.hint;if(!S.hint)return;
 const md=mods(),p=pts().slice(0,W_().mag),bw=116,bh=156;hx.clearRect(0,0,bw,bh);hx.fillStyle='rgba(10,11,12,.62)';hx.fillRect(0,0,bw,bh);
 let a=0,b=0,c=0,d=0;for(const q of p){a=Math.min(a,-q[0]);b=Math.max(b,-q[0]);c=Math.min(c,-q[1]);d=Math.max(d,-q[1])}
 const sc=Math.min((bw-24)/Math.max(1,b-a),(bh-48)/Math.max(1,d-c)),tx=v=>12+(-v-a)*sc+((bw-24)-(b-a)*sc)/2,ty=v=>30+(-v-c)*sc;
 hx.fillStyle='#fff';hx.font='600 13px Barlow,sans-serif';hx.fillText('путь мыши',10,19);
 hx.fillStyle='rgba(255,255,255,.6)';hx.font='12px Barlow,sans-serif';hx.fillText(((d-c)*DEG*md.rec).toFixed(1)+'° вниз',10,bh-8);
 hx.strokeStyle='rgba(255,255,255,.75)';hx.lineWidth=1.5;hx.beginPath();p.forEach((q,i)=>i?hx.lineTo(tx(q[0]),ty(q[1])):hx.moveTo(tx(q[0]),ty(q[1])));hx.stroke();
 const i=Math.min(p.length-1,trig?burstIdx:0);hx.beginPath();hx.arc(tx(p[i][0]),ty(p[i][1]),4,0,7);hx.fillStyle='#E85D3F';hx.fill()}

/* ---------- drills ---------- */
const DRILL={free:{n:'Свободная стрельба'},f8:{n:'Первые 8 в голову',att:5,max:8,unit:'%',hi:true},strafe:{n:'Стрейф: точность',att:1,max:60,unit:'%',hi:true},react:{n:'Реакция',att:10,unit:' мс',hi:false},sw:{n:'Перевод между целями',att:10,unit:' с',hi:false},burst:{n:'Бёрст на 150 м',att:1,max:40,unit:'%',hi:true},tr:{n:'Перевод зажима',att:5,unit:' мс',hi:false}};
const DR={kill:0,n:0,sum:0,cur:null,phase:'',popAt:0,tUp:0,fs:0,plate:-1,t0:0,res:''};let drillUiT=0;
function drillReset(){Object.assign(DR,{kill:0,n:0,sum:0,cur:null,phase:'',popAt:0,tUp:0,fs:0,plate:-1,t0:0,res:''});
 if(S.drill==='react'){DR.phase='wait';DR.popAt=performance.now()+1500}
 litPlate(S.drill==='sw'?Math.floor(Math.random()*PLATES.list.length):S.drill==='tr'?1:-1);drillHud()}
function litPlate(i){DR.plate=i;PLATES.list.forEach((d,k)=>d.material.emissiveIntensity=k===i?1.8:0)}
function drillHud(){if(S.mode==='track'){trkHud();return}const el=$('drill'),D=DRILL[S.drill]||DRILL.free;
 if(S.drill==='free'){el.hidden=true;return}
 el.hidden=false;const rec=S.best['d:'+S.drill+':'+S.w];let t='<b>'+D.n+'</b> · ';
 if(S.drill==='f8')t+='попытка '+Math.min(DR.n+1,D.att)+' из '+D.att+(DR.n?' · в голову '+Math.round(DR.sum/DR.n*100)+'%':'')+(DR.cur?' · сейчас '+DR.cur.hd+' из '+DR.cur.sh:'');
 else if(S.drill==='strafe'){const c=DR.cur;t+=c?'выстрелов '+c.sh+' из 60 · попаданий '+Math.round(c.hit/Math.max(1,c.sh)*100)+'%':'60 патронов по движущейся цели'}
 else if(S.drill==='react')t+=(DR.phase==='up'?'СТРЕЛЯЙ!':'жди появления цели')+' · '+DR.n+' из '+D.att+(DR.n?' · среднее '+Math.round(DR.sum/DR.n)+' мс':'')+(DR.fs?' · фальстартов '+DR.fs:'');
 else if(S.drill==='burst'){const c=DR.cur,rd=!trig&&bloomV<.03&&performance.now()-lastShot>300;t+=(c?'выстрелов '+c.sh+' из 40 · попаданий '+Math.round(c.hit/Math.max(1,c.sh)*100)+'% · длинных очередей '+c.ov:'40 патронов очередями по 2–4')+' · <b>'+(rd?'сброс: стреляй':'жди сброса')+'</b>'}
 else if(S.drill==='tr')t+='убей манекен и, не отпуская ЛКМ, попади в горящий гонг · '+Math.min(DR.n+1,D.att)+' из '+D.att+(DR.n?' · среднее '+Math.round(DR.sum/DR.n)+' мс':'')+(DR.kill?' · <b>теперь гонг!</b>':'');
 else if(S.drill==='sw')t+='сбей подсвеченную · '+DR.n+' из '+D.att+(DR.t0?' · '+((performance.now()-DR.t0)/1000).toFixed(1)+' с':'');
 if(DR.res)t+='<br>'+DR.res;else if(rec!=null)t+=' · рекорд '+rec+D.unit;
 el.innerHTML=t}
function drillDone(v){const D=DRILL[S.drill],k='d:'+S.drill+':'+S.w,old=S.best[k],better=old==null||(D.hi?v>old:v<old);if(better)S.best[k]=v;save();
 const kk=$('kill');kk.textContent=D.n+': '+v+D.unit+(better?' · рекорд!':'');kk.classList.add('on');clearTimeout(killTimer);killTimer=setTimeout(()=>kk.classList.remove('on'),2600);
 const res='Итог '+v+D.unit+(better?' · новый рекорд':' · рекорд '+old+D.unit)+'.';drillReset();DR.res=res;drillHud();renderProg()}
function reactHit(t){if(DR.phase==='up')reactScore(t-DR.tUp,t)}
function reactScore(ms,t){DR.n++;DR.sum+=ms;DR.phase='wait';DR.popAt=t+rnd(1200,2800);if(DR.n>=DRILL.react.att)drillDone(Math.round(DR.sum/DR.n))}
function plateHit(i,t){if(S.drill==='tr'){if(i===DR.plate&&DR.kill&&DR.t0){const ms=Math.round(t-DR.t0);DR.n++;DR.sum+=ms;DR.t0=DR.kill=0;trig=false;ammo=W_().mag;hud();sndHit(true);hitmark(true);DR.res='Попытка: '+ms+' мс.';if(DR.n>=DRILL.tr.att)drillDone(Math.round(DR.sum/DR.n))}return}
 if(S.drill!=='sw'||i!==DR.plate)return;DR.n++;sndHit(false);hitmark(false);
 if(DR.n>=DRILL.sw.att){drillDone(+((t-DR.t0)/1000).toFixed(2));return}let j;do j=Math.floor(Math.random()*PLATES.list.length);while(j===i);litPlate(j)}
function drillTick(t,dt){
 if(DR.cur&&!trig&&t-lastShot>500&&!proj.some(b=>b.dr===DR.cur)){const c=DR.cur;
  if(S.drill==='f8'){DR.cur=null;DR.n++;DR.sum+=c.hd/8;if(DR.n>=DRILL.f8.att){drillDone(Math.round(DR.sum/DR.n*100));return}}
  else if((S.drill==='strafe'||S.drill==='burst')&&c.sh>=c.max){DR.cur=null;drillDone(Math.round(c.hit/c.sh*100));if(S.drill==='burst'){DR.res+=' Длинных очередей: '+c.ov+', без сброса: '+c.ea+'.';drillHud()}return}}
 if(S.drill==='tr'&&DR.t0&&!trig&&t-lastShot>400){DR.t0=DR.kill=0;DR.res='Отпустил ЛКМ до гонга — заново.'}
 if(S.drill==='react'){const Rt=dummy.root;
  if(DR.phase==='wait'){Rt.position.y+=(TY()-2.3-Rt.position.y)*Math.min(1,dt*14);if(t>=DR.popAt){DR.phase='up';DR.tUp=t;bot.x=rnd(-3.6,3.6);sun.shadow.needsUpdate=true}}
  else{Rt.position.y=Math.min(TY(),Rt.position.y+dt*22);if(t-DR.tUp>2500)reactScore(2500,t)}}
 if(t-drillUiT>150){drillUiT=t;drillHud()}}

/* ---------- progress by day ---------- */
const dayKey=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
function dayRec(){const k=dayKey();return S.days[k]||(S.days[k]={n:0,sh:0,hit:0,hd:0,ttk:0})}
function renderProg(){const sv=$('pg');if(!sv)return;const ks=Object.keys(S.days||{}).sort().slice(-14),w=sv.clientWidth||600,h=220;sv.setAttribute('viewBox','0 0 '+w+' '+h);
 const acc=k=>{const d=S.days[k];return Math.round(d.hit/Math.max(1,d.sh)*100)};
 if(!ks.length){sv.innerHTML='<text x="16" y="34" fill="#8B93A1" font-size="15">Пока пусто.</text>';$('pg-sum').textContent=''}
 else{const L=44,Rr=12,T=22,Bt=30,pw=w-L-Rr,ph=h-T-Bt,slot=pw/ks.length,bw=Math.max(6,Math.min(46,slot-8)),Y=v=>T+ph*(1-v/100);let o='';
  for(const g of [0,25,50,75,100])o+='<line x1="'+L+'" x2="'+(w-Rr)+'" y1="'+Y(g)+'" y2="'+Y(g)+'" stroke="#fff" stroke-opacity="'+(g?.06:.2)+'"/><text x="'+(L-8)+'" y="'+(Y(g)+4)+'" text-anchor="end" fill="#4A5160" font-size="12">'+g+'%</text>';
  ks.forEach((k,i)=>{const d=S.days[k],a=acc(k),x=L+i*slot+(slot-bw)/2,y=Math.min(Y(a),Y(0)-4),lab=k.slice(8)+'.'+k.slice(5,7),r=Math.min(4,bw/2);
   o+='<g class="pb"><rect x="'+(L+i*slot)+'" y="'+T+'" width="'+slot+'" height="'+ph+'" fill="transparent"/><path d="M'+x+' '+Y(0)+'V'+(y+r)+'Q'+x+' '+y+' '+(x+r)+' '+y+'H'+(x+bw-r)+'Q'+(x+bw)+' '+y+' '+(x+bw)+' '+(y+r)+'V'+Y(0)+'Z" fill="#E85D3F"/><title>'+lab+': точность '+a+'%, в голову '+Math.round(d.hd/Math.max(1,d.sh)*100)+'%, зажимов '+d.n+(d.ttk?', лучший TTK '+d.ttk+' мс':'')+'</title></g>';
   if(ks.length<=14&&(slot>34||i===ks.length-1))o+='<text x="'+(x+bw/2)+'" y="'+(h-10)+'" text-anchor="middle" fill="#8B93A1" font-size="12">'+lab+'</text>';
   if(i===ks.length-1)o+='<text x="'+(x+bw/2)+'" y="'+(y-7)+'" text-anchor="middle" fill="#E8EAEE" font-size="13" font-weight="700">'+a+'%</text>'});
  sv.innerHTML=o;const last=ks[ks.length-1],prev=ks[ks.length-2],today=last===dayKey();
  $('pg-sum').textContent=(today?'Сегодня':'Последняя тренировка')+': '+acc(last)+'% попаданий, зажимов: '+S.days[last].n+(prev?(acc(last)>=acc(prev)?', на '+(acc(last)-acc(prev))+' п. п. лучше':', на '+(acc(prev)-acc(last))+' п. п. хуже')+', чем в прошлый раз ('+acc(prev)+'%).':'.')}
 const rows=[];for(const dk of ['f8','strafe','react','sw','burst','tr'])for(const wk of WK){const v=S.best['d:'+dk+':'+wk];if(v!=null)rows.push('<div><span>'+esc(DRILL[dk].n)+' · '+esc(G[wk].n)+'</span><b>'+esc(v)+esc(DRILL[dk].unit)+'</b></div>')}
 for(const tm in TM)for(const len of [30,60])for(const wk of WK){const v=S.best['t:'+tm+':'+len+':'+wk];if(v!=null)rows.push('<div><span>Трекинг: '+esc(TM[tm])+', '+len+' с · '+esc(G[wk].n)+'</span><b>'+esc(v)+'</b></div>')}
 $('drec').innerHTML=rows.length?rows.join(''):'<p class="note" style="margin:0">Пока пусто.</p>'}

/* ---------- maps: ground, terrain shape, props ---------- */
// each map tints the shared range and adds its own props; props are built the first time the map is chosen
const MAPP={
 summer:{},
 winter:{g:'snow',gc:0xeef2f6,lc:0xdde3ea,lm:0,grass:0,snow:1,fog:0xc6cfd7,fd:1.4,hg:0xc4ccd4,hi:1.25,si:.9,ex:-.15,eg:0x9aa3ab},
 desert:{g:'sand',gc:0xf7d0a2,lc:0xe8c49a,lm:0,grass:0,pines:0,h:'dune',fog:0xdcc4a2,fd:1.1,hg:0x8a6a48,hi:1.1,si:1.15,ex:.03,eg:0x8a6a48},
 monument:{lm:'c',g:'slab',gc:0xa3a39e,lc:0xb8b6b0,grass:0,fog:0xa2a6a8,fd:1.25,hg:0x55534f,eg:0x4a4a48},
 forest:{gc:0x8c8670,lc:0x8a7a66,gt:0x86a070,fog:0x8a968a,fd:1.8,hg:0x2c3322,hi:.85,si:.8,ex:.03,eg:0x1f2418},
 beach:{g:'sand',gc:0xfff0dc,lc:0xe9d8bc,lm:0,grass:0,pines:0,h:'sea',fog:0xb6c6ce,fd:1.1,hg:0x8a8070,hi:1.1,si:1.05,eg:0x5d7480}};
function sandGen(s){return gen(s,(u,v,i,o)=>{const m=fbm(NZ[2],u,v,4,4,5),f=NZ[1](u*128,v*128,128,128),g=NZ[3](u*256,v*256,256,256),rip=Math.sin((v*40+fbm(NZ[4],u,v,3,3,3)*3)*Math.PI*2)*.5+.5;
 const k=.86+m*.14+f*.05;o.r=.8*k;o.g=.72*k;o.b=.58*k;o.h=rip*.35+f*.25+g*.15+m*.1;o.ro=.95;o.ao=.88+rip*.12;o.me=0},3)}
const GMAT={};
function groundMat(g){if(!g)return MT.ground;if(GMAT[g])return GMAT[g];
 if(g==='snow')GMAT[g]=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.85});
 else if(g==='sand'){if(!T.sand)T.sand=sandGen(512);GMAT[g]=M(T.sand,{rep:[700,700]})}
 else GMAT[g]=M(T.concrete,{rep:[600,600],ns:1.2});return GMAT[g]}
// terrain height for a map: dunes in the desert, the sea floor east of the range on the beach
const SHORE_A=20,SHORE_B=44,SEA_Y=-.3;
function hMap(k,x,z,b=hAt(x,z)){
 if(k==='dune'){const zc=clamp(z,-280,10),dl=Math.hypot(x,z-zc),kk=ss(16,70,dl);return b*.55+kk*(Math.pow(Math.sin(x*.05+Math.sin(z*.013)*2)*.5+.5,2)*7+Math.sin(x*.13+z*.09)*.7+.7)}
 if(k==='sea')return lerp(b,-2.4-Math.max(0,x-SHORE_B)*.02,ss(SHORE_A,SHORE_B,x));
 return b}
let terrK='';
function setTerrain(k){if(k===terrK)return;terrK=k;const p=TERR.geometry.attributes.position,h0=TERR.userData.h0;
 for(let i=0;i<p.count;i++)p.setY(i,hMap(k,p.getX(i),p.getZ(i),h0[i]));
 p.needsUpdate=true;TERR.geometry.computeVertexNormals();TERR.geometry.computeBoundingSphere()}
// shared prop helpers
const ROCKG=[1,2,3,4].map(seed=>{const g=new THREE.IcosahedronGeometry(1,3),p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),d=1+.22*Math.sin(x*3.1+seed)*Math.cos(y*2.7-seed)+.12*Math.sin(z*5.3+y*4.1+seed*2)+.05*Math.sin(x*11+z*9);p.setXYZ(i,x*d,Math.max(-.35,y)*d,z*d)}g.computeVertexNormals();return g});
function rock(par,m,x,y,z,sx,sy,sz){const r=MESH(ROCKG[Math.floor(Math.random()*4)],m,x,y,z,par);r.scale.set(sx,sy,sz);r.rotation.y=rnd(0,6.28);return r}
const sideX=(a,b)=>(Math.random()<.5?-1:1)*rnd(a,b);
function inst(par,geo,mat,n,place){const im=new THREE.InstancedMesh(geo,mat,n),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),s=new THREE.Vector3();
 for(let i=0;i<n;i++){const o=place(i);e.set(o.rx||0,o.ry??rnd(0,6.28),o.rz||0);q.setFromEuler(e);m4.compose(p.set(o.x,o.y,o.z),q,s.set(o.s||1,o.sy||o.s||1,o.s||1));im.setMatrixAt(i,m4);if(o.c!=null)im.setColorAt(i,new THREE.Color(o.c))}
 par.add(im);return im}
let WATER=null;
const DECO={},BUILD={
 desert(g){const rk=M(T.concrete,{rep:[2,2],color:0xc8774a}),k='dune';
  for(let i=0;i<16;i++){const x=sideX(140,520),z=rnd(-950,-120),s=rnd(30,70);rock(g,rk,x,hMap(k,x,z)-4,z,s,rnd(.35,.7)*s,s*rnd(.6,1))}
  for(let i=0;i<46;i++){const x=sideX(14,95),z=rnd(8,-290),s=rnd(.5,3.2);rock(g,rk,x,hMap(k,x,z)+s*.2,z,s*rnd(.8,1.4),s*rnd(.5,1),s)}
  const cm=new THREE.MeshStandardMaterial({color:0x56763c,roughness:.72});
  const cg=[0,1,2].map(v=>{const h=rnd(2.2,3.6),parts=[new THREE.CapsuleGeometry(.17,h,6,14).translate(0,h/2+.17,0)];
   for(let a=0;a<v+1;a++){const sx=a%2?1:-1,y=h*rnd(.35,.6),L=rnd(.5,1.1);parts.push(new THREE.CapsuleGeometry(.11,.32,4,10).rotateZ(Math.PI/2).translate(sx*.3,y,0),new THREE.CapsuleGeometry(.11,L,4,10).translate(sx*.5,y+L/2,0))}
   const m=mergeGeometries(parts.map(p=>p.toNonIndexed()));m.computeVertexNormals();return m});
  cg.forEach((geo,j)=>inst(g,geo,cm,16,()=>{const x=sideX(14,120),z=rnd(8,-320);return{x,y:hMap(k,x,z)-.1,z,s:rnd(.8,1.3)}}));
  const tw=[];for(let i=0;i<14;i++){const l=rnd(.35,.8),c=new THREE.CylinderGeometry(.008,.016,l,5).translate(0,l/2,0);c.rotateZ(rnd(.3,1.2));c.rotateY(rnd(0,6.28));tw.push(c.toNonIndexed())}
  const bush=mergeGeometries(tw);inst(g,bush,new THREE.MeshStandardMaterial({color:0x6e5434,roughness:1}),220,()=>{const x=sideX(13.5,80),z=rnd(8,-300);return{x,y:hMap(k,x,z),z,s:rnd(.7,1.6),c:Math.random()<.5?0xffffff:0xc8b08a}})},
 monument(g){const cols=[0x8a3a24,0x2c4f73,0x3f5a35,0xb0602a,0x6b6f72],cm=cols.map(c=>M(T.corr,{rep:[3,1],color:c})),cg=new THREE.BoxGeometry(2.44,2.59,6.06);
  for(let z=-8;z>-240;z-=rnd(9,16)){const sx=Math.random()<.5?-1:1,x=sx*rnd(15,30),ry=Math.random()<.3?Math.PI/2+rnd(-.1,.1):rnd(-.08,.08),c=MESH(cg,cm[Math.floor(Math.random()*5)],x,1.295,z,g);c.rotation.y=ry;
   if(Math.random()<.45){const c2=MESH(cg,cm[Math.floor(Math.random()*5)],x+rnd(-.3,.3),3.885,z+rnd(-.5,.5),g);c2.rotation.y=ry+rnd(-.06,.06)}}
  const hm=M(T.corr,{rep:[8,3],color:0x8a9096,side:THREE.DoubleSide});
  for(const [x,z] of [[-46,-70],[50,-175]]){const a=MESH(new THREE.CylinderGeometry(10,10,26,36,1,true,Math.PI/2,Math.PI),hm,x,0,z,g);a.rotation.x=Math.PI/2;MESH(new THREE.CircleGeometry(10,36,0,Math.PI),hm,x,0,z-13,g)}
  const pm=M(T.tank,{rep:[1,8],color:0x9c927e});
  for(const sx of [-1,1]){const x=sx*19.5,p=MESH(new THREE.CylinderGeometry(.38,.38,90,20),pm,x,1.4,-60,g);p.rotation.x=Math.PI/2;for(let z=-15;z>=-105;z-=10)MESH(B(.25,1.1,.25),MT.barrel,x,.55,z,g);
   const p2=MESH(new THREE.CylinderGeometry(.25,.25,40,16),pm,x+sx*1.2,.9,-150,g);p2.rotation.x=Math.PI/2}
  inst(g,new THREE.CylinderGeometry(.3,.3,.9,24),MT.barrel,40,i=>{const cx=sideX(14,28),cz=-20-Math.floor(i/8)*45;return{x:cx+rnd(-1.4,1.4),y:.45,z:cz+rnd(-1.4,1.4),c:[0xffffff,0xd06048,0x5a86c0,0xd8b040][i%4]}});
  inst(g,B(3,.5,1.5),MT.concrete,28,()=>({x:sideX(13.5,45),y:.25,z:rnd(5,-260),rz:Math.random()<.3?rnd(-.3,.3):0}));
  const tm=new THREE.MeshStandardMaterial({color:0xa0442a,roughness:.6,metalness:.4}),T0=new THREE.Group();T0.position.set(-95,0,-330);g.add(T0);
  for(const [x,z] of [[-3,-3],[3,-3],[-3,3],[3,3]])MESH(new THREE.BoxGeometry(.6,46,.6),tm,x,23,z,T0);
  for(let y=4;y<46;y+=5){MESH(new THREE.BoxGeometry(6.6,.35,.35),tm,0,y,-3,T0);MESH(new THREE.BoxGeometry(6.6,.35,.35),tm,0,y,3,T0);MESH(new THREE.BoxGeometry(.35,.35,6.6),tm,-3,y,0,T0);MESH(new THREE.BoxGeometry(.35,.35,6.6),tm,3,y,0,T0)}
  const rm=new THREE.MeshStandardMaterial({color:0xd9d8d0,roughness:.5,metalness:.2});MESH(new THREE.CylinderGeometry(3,3,36,32),rm,10,18,0,T0);MESH(new THREE.ConeGeometry(3,8,32),rm,10,40,0,T0);
  for(let i=0;i<4;i++){const s=MESH(new THREE.CylinderGeometry(5.5,5.5,24,32),M(T.tank,{rep:[3,2]}),60+i*13,12,-260,g)}},
 forest(g){const N=110;for(const k of PINEK.kinds){const tr=new THREE.InstancedMesh(k.trunk,MT.bark,N),fo=new THREE.InstancedMesh(k.fol,PINEK.needle,N),m4=new THREE.Matrix4(),q=new THREE.Quaternion(),e=new THREE.Euler(),p=new THREE.Vector3(),s=new THREE.Vector3();
   for(let i=0;i<N;i++){const x=sideX(15,150),z=rnd(15,-330);e.set(rnd(-.03,.03),rnd(0,6.28),rnd(-.03,.03));q.setFromEuler(e);const sc=rnd(.8,1.4);m4.compose(p.set(x,hAt(x,z)-.2,z),q,s.set(sc,sc*rnd(.9,1.2),sc));tr.setMatrixAt(i,m4);fo.setMatrixAt(i,m4)}
   g.add(tr,fo);FOLIAGE.push(fo)}
  const rk=M(T.concrete,{rep:[2,2],color:0x7a8470});for(let i=0;i<40;i++){const x=sideX(13.5,70),z=rnd(8,-280),s=rnd(.4,2.2);rock(g,rk,x,hAt(x,z)+s*.15,z,s*rnd(.9,1.4),s*rnd(.5,.9),s)}
  for(let i=0;i<16;i++){const x=sideX(14,60),z=rnd(5,-260),l=rnd(4,8),lg=MESH(new THREE.CylinderGeometry(.24,.3,l,14),MT.bark,x,.26,z,g);lg.rotation.set(0,rnd(0,6.28),Math.PI/2);lg.rotation.order='YXZ'}
  for(let i=0;i<14;i++){const x=sideX(13.5,50),z=rnd(5,-260);MESH(new THREE.CylinderGeometry(.3,.38,rnd(.3,.6),14),MT.bark,x,.2,z,g)}
  const logWall=(x,z,ry,L=3.6,n=3)=>{const w=new THREE.Group();w.position.set(x,0,z);w.rotation.y=ry;g.add(w);for(let i=0;i<n;i++){const l=MESH(new THREE.CylinderGeometry(.19,.21,L,14),MT.bark,0,.2+i*.36,0,w);l.rotation.z=Math.PI/2}for(const sx of [-1,1])MESH(new THREE.CylinderGeometry(.09,.09,n*.36+.3,8),MT.bark,sx*(L/2-.25),(n*.36+.3)/2,.25,w)};
  for(const [x,z,r] of [[-15,-20,.2],[16,-48,-.3],[-17,-78,.1],[15,-110,.4],[-16,-150,-.2],[17,-185,.1]])logWall(x,z,r);
  {const c=new THREE.Group();c.position.set(-34,0,-62);c.rotation.y=.4;g.add(c);for(const [x,z,ry,L] of [[0,-2.5,0,6],[0,2.5,0,6],[-3,0,Math.PI/2,5],[3,0,Math.PI/2,5]])for(let i=0;i<7;i++){const l=MESH(new THREE.CylinderGeometry(.2,.22,L+.5,14),MT.bark,x,.2+i*.38,z,c);l.rotation.set(0,ry,Math.PI/2);l.rotation.order='YXZ'}
   for(const sx of [-1,1]){const r=MESH(new THREE.BoxGeometry(3.6,.08,7),MT.plank,sx*1.55,3.4,0,c);r.rotation.z=-sx*.5}}},
 beach(g){const k='sea',cs=3200/220;let shore=SHORE_A;for(let x=0;x<SHORE_B+cs;x+=cs){const a=hMap(k,x,-100,0),b=hMap(k,x+cs,-100,0);if(a>SEA_Y&&b<=SEA_Y){shore=x+cs*(a-SEA_Y)/(a-b);break}}
  const wn=gen(256,(u,v,i,o)=>{o.h=fbm(NZ[1],u,v,6,6,4)*.5+fbm(NZ[4],u,v,14,14,3)*.3;o.r=o.g=o.b=0},2.2).nrm;wn.repeat.set(220,220);
  WATER=MESH(new THREE.PlaneGeometry(2000,3200),new THREE.MeshPhysicalMaterial({color:0x1d5a66,roughness:.08,metalness:0,clearcoat:1,clearcoatRoughness:.06,normalMap:wn,normalScale:new THREE.Vector2(.35,.35),transparent:true,opacity:.9}),shore+1000-.5,SEA_Y,-300,g);WATER.userData.shore=shore;WATER.rotation.x=-Math.PI/2;WATER.userData.noShadow=1;
  const fm=MESH(new THREE.PlaneGeometry(1.6,320),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,transparent:true,opacity:.42,depthWrite:false}),shore+.4,SEA_Y+.02,-130,g);fm.rotation.x=-Math.PI/2;fm.userData.noShadow=1;
  const dw=MT.bark.clone();dw.color=new THREE.Color(0xd8cfbf);
  for(let i=0;i<18;i++){const x=Math.random()<.5?rnd(13,shore-.5):-rnd(13,45),z=rnd(5,-260),l=rnd(2,6),r=rnd(.12,.28),lg=MESH(new THREE.CylinderGeometry(r*.8,r,l,12),dw,x,hMap(k,x,z)+r*.7,z,g);lg.rotation.set(0,rnd(0,6.28),Math.PI/2+rnd(-.08,.08));lg.rotation.order='YXZ'}
  const rk=M(T.concrete,{rep:[2,2],color:0x8f9295});for(let i=0;i<34;i++){const x=Math.random()<.65?rnd(shore-2,shore+14):-rnd(14,60),z=rnd(5,-280),s=rnd(.4,2.4);rock(g,rk,x,hMap(k,x,z)+s*.1,z,s*rnd(.9,1.5),s*rnd(.5,.9),s)}
  const shack=(x,z,ry)=>{const s=new THREE.Group();s.position.set(x,0,z);s.rotation.y=ry;g.add(s);
   MESH(B(4,2.6,.12,.05),MT.plank,0,1.3,-2,s);MESH(B(.12,2.6,4,.05),MT.plank,-2,1.3,0,s);MESH(B(.12,2.6,4,.05),MT.plank,2,1.3,0,s);MESH(B(1.4,2.6,.12,.05),MT.plank,-1.3,1.3,2,s);MESH(B(1.4,2.6,.12,.05),MT.plank,1.3,1.3,2,s);MESH(B(1.2,.5,.12,.05),MT.plank,0,2.35,2,s);
   const r=MESH(new THREE.BoxGeometry(4.6,.06,4.8),MT.corr,0,2.85,0,s);r.rotation.x=.12};
  shack(-24,-26,.3);shack(-30,-112,-.2);
  for(let x=shore-3;x<shore+26;x+=.45){const p=MESH(B(.42,.07,2.4,.1),MT.plank,x,.42,-60,g);p.rotation.y=rnd(-.02,.02)}
  for(let x=shore-2;x<shore+26;x+=3)for(const z of [-61.1,-58.9])MESH(new THREE.CylinderGeometry(.1,.12,3.4,10),MT.bark,x,-1.3,z,g)}};
/* ---------- level design: each map has its own cover, relief and target spot ---------- */
// level meshes are colliders only while their map is on; a map's NEST group stands at the target and moves with it
const LVC=[],NEST={},TYM={desert:.75,monument:1.2},GTYPE={winter:'snow',desert:'sand',beach:'sand',monument:'concrete'};
const TY=()=>TYM[S.map]||0;
function claim(g,k){g.traverse(o=>{if(o.isMesh&&o.userData.mat&&!o.userData.lv){o.userData.lv=k;LVC.push(o);const i=colliders.indexOf(o);if(i>=0)colliders.splice(i,1)}})}
function lvSync(){for(let i=colliders.length-1;i>=0;i--)if(colliders[i].userData.lv)colliders.splice(i,1);for(const m of LVC)if(m.userData.lv===S.map)colliders.push(m)}
claim(SUMR,'summer');DECO.summer=SUMR;
// relief: a smooth bump; f>0 flattens the top so a target can stand on it
const bump=f=>{const g=new THREE.PlaneGeometry(2,2,40,40).rotateX(-Math.PI/2),p=g.attributes.position;
 for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),k=ss(1,f,Math.min(1,Math.hypot(x,z)));p.setY(i,k*(1+(1-k*k*.8)*(.1*Math.sin(x*7+z*5)+.06*Math.sin(x*13-z*11))))}
 g.computeVertexNormals();return g},BUMP=bump(0),MESA=bump(.55);
function mound(g,m,x,z,w,h,d,type='dirt',geo=BUMP,ry=0){const o=col(MESH(geo,m,x,-.03,z,g),type);o.scale.set(w,h,d);o.rotation.y=ry;return o}
const pick1=a=>a[Math.floor(Math.random()*a.length)];
// half-buried hull of a wrecked boat: half a lathed spindle with ribs
function boat(g,m,x,z,ry,L=6){const w=new THREE.Group();w.position.set(x,-.25,z);w.rotation.set(0,ry,.35);g.add(w);
 const pr=[[0,-.5],[.45,-.42],[.8,-.25],[1,0],[.95,.3],[.7,.45],[0,.5]].map(([r,y])=>new THREE.Vector2(r*1.1,y*L));
 const h=col(MESH(new THREE.LatheGeometry(pr,24,Math.PI/2,Math.PI).rotateX(-Math.PI/2),m,0,.9,0,w),'wood');h.scale.y=.7;
 for(let i=-2;i<=2;i++){const r=1.05*Math.cos(i*.33),t=MESH(new THREE.TorusGeometry(r,.05,6,16,Math.PI),MT.bark,0,.9,i*L*.17,w);t.rotation.z=Math.PI;t.scale.y=.7}}
// rusty car wreck: side profile extruded across, windows cut through, some wheels missing
const CARG=(()=>{const s=new THREE.Shape([[-2.1,.35],[2.1,.35],[2.15,.8],[1.2,.95],[.6,1.45],[-1.1,1.45],[-1.7,.95],[-2.15,.85]].map(p=>new THREE.Vector2(...p)));
 s.holes.push(new THREE.Path([[-.95,1],[-.05,1],[-.05,1.35],[-.95,1.35]].map(p=>new THREE.Vector2(...p))),new THREE.Path([[.05,1],[.95,1],[.55,1.36],[.05,1.36]].map(p=>new THREE.Vector2(...p))));
 return new THREE.ExtrudeGeometry(s,{depth:1.7,bevelThickness:.04,bevelSize:.04,bevelSegments:2}).translate(0,0,-.85)})();
function car(g,m,x,z,ry){const w=new THREE.Group();w.position.set(x,-.12,z);w.rotation.set(rnd(-.04,.04),ry,rnd(-.06,.06));g.add(w);col(MESH(CARG,m,0,0,0,w),'metal');
 for(const [wx,wz] of [[-1.35,-.8],[1.35,-.8],[-1.35,.8],[1.35,.8]])if(Math.random()<.7)MESH(new THREE.TorusGeometry(.3,.13,8,20),MT.dark,wx,.38,wz,w)}
// bush: a few lumpy blobs; not a collider, bullets go through leaves
const BUSHG=(()=>{const parts=[];for(let i=0;i<5;i++){const s=rnd(.45,.7),g=new THREE.IcosahedronGeometry(s,2),p=g.attributes.position;
 for(let k=0;k<p.count;k++)p.setXYZ(k,p.getX(k)*(1+.15*Math.sin(p.getY(k)*13+i)),p.getY(k),p.getZ(k)*(1+.15*Math.cos(p.getX(k)*11)));
 parts.push(g.translate(rnd(-.55,.55),s*.8+rnd(0,.25),rnd(-.3,.3)).toNonIndexed())}const m=mergeGeometries(parts);m.computeVertexNormals();return m})();
const SURF=[];
const LVB={
 // Полигон: earth berms, barricades and sandbags; sandbag walls at the target, steel gongs at three heights
 summer(g,n){const dm=M(T.ground,{rep:[5,5]});
  for(let z=-18;z>-250;z-=rnd(26,36))for(const sx of [-1,1])mound(g,dm,sx*rnd(15.5,19),z,rnd(3,4.5),rnd(1.6,2.6),rnd(8,13));
  for(const sx of [-1,1])mound(g,dm,sx*5.2,-28+sx*20,1.4,.7,4,'dirt',BUMP,.1*sx);
  sandbags(-5.7,0,.05,3,2,n);sandbags(5.7,0,-.05,3,2,n);
  for(const [x,z,h] of [[-7.6,1,.8],[-9.2,.4,1.7],[8,.8,2.5],[9.8,-.4,1.2]]){MESH(B(.1,h+.35,.1),MT.plank,x,(h+.35)/2,z-.06,n);
   const d=col(MESH(new THREE.CylinderGeometry(.28,.28,.025,28),MT.steel,x,h,z,n),'metal');d.rotation.x=Math.PI/2}},
 // Арктика: a trench of snow walls, ice blocks, containers under snow; ice blocks and a drift at the target
 winter(g,n){const sm=groundMat('snow'),im=new THREE.MeshPhysicalMaterial({color:0xb8dcec,roughness:.12,clearcoat:1,transparent:true,opacity:.85}),cm=[0x8a3a24,0x2c4f73,0x3f5a35].map(c=>M(T.corr,{rep:[3,1],color:c}));
  for(let z=-19;z>-260;z-=26)for(const sx of [-1,1])mound(g,sm,sx*rnd(7.2,7.8),z,2.6,rnd(1.1,1.5),15,'snow');
  for(let i=0;i<30;i++)mound(g,sm,sideX(11,40),rnd(0,-260),rnd(2,6),rnd(.4,1.4),rnd(2,6),'snow',BUMP,rnd(0,3));
  for(let i=0;i<16;i++){const h=rnd(.7,1.3),b=col(MESH(B(rnd(.8,1.4),h,rnd(.7,1.1),.1),im,sideX(5.6,9),h/2,rnd(-8,-240),g),'glass');b.rotation.y=rnd(-.5,.5)}
  for(let i=0;i<8;i++){const x=sideX(11,17),z=rnd(-15,-230),ry=rnd(-.12,.12)+(i%3?0:Math.PI/2);col(MESH(new THREE.BoxGeometry(2.44,2.59,6.06),cm[i%3],x,1.295,z,g),'metal').rotation.y=ry;MESH(B(2.6,.2,6.2,.45),sm,x,2.66,z,g).rotation.y=ry}
  for(const sx of [-1,1])col(MESH(B(1.3,1.1,1,.08),im,sx*5.5,.55,.3,n),'glass').rotation.y=sx*.2;
  mound(n,sm,0,1.8,6,.38,.9,'snow')},
 // Каньон: dunes, broken stone walls, rusty car wrecks, cliffs on both sides; the target stands on a dune crest
 desert(g,n){if(!T.sand)T.sand=sandGen(512);const sd=M(T.sand,{rep:[8,8]}),st=M(T.concrete,{rep:[2,2],color:0xd8b088}),ru=M(T.barrel,{color:0x9a5a3a}),rk=M(T.concrete,{rep:[2,2],color:0xc8774a});
  for(let i=0;i<22;i++)mound(g,sd,sideX(9,30),rnd(-5,-260),rnd(5,14),rnd(1.2,4),rnd(4,9),'sand',BUMP,rnd(-.4,.4));
  for(let z=10;z>-300;z-=rnd(14,22))for(const sx of [-1,1])rock(g,rk,sx*rnd(30,38),-2,z,rnd(8,13),rnd(9,16),rnd(8,12));
  const ruin=(p,x,z,ry,L)=>{const w=new THREE.Group();w.position.set(x,0,z);w.rotation.y=ry;p.add(w);
   for(let i=0;i<L;i++){const h=rnd(.5,2.4)*(Math.random()<.25?.35:1);col(MESH(B(.92,h,.5,.06),st,-L*.46+i*.92,h/2,rnd(-.04,.04),w),'concrete').rotation.z=rnd(-.03,.03)}};
  for(const [x,z,ry,L] of [[-7.5,-22,.1,4],[8,-50,-.2,5],[-8.5,-90,.05,3],[7.6,-135,.15,4],[-8,-185,-.1,5]])ruin(g,x,z,ry,L);
  for(const [x,z,ry] of [[7.8,-30,.5],[-9,-68,-2.1],[9.5,-118,2.6],[-8.6,-160,.3]])car(g,ru,x,z,ry);
  mound(n,sd,0,0,8.6,.75,3.4,'sand',MESA);ruin(n,-6.4,.4,.1,3);car(n,ru,7.4,-.6,1.4)},
 // Промзона: concrete pad with markings, loading ramps, containers, pipes and barrels; the target on a raised dock
 monument(g,n){const mk=new THREE.MeshStandardMaterial({color:0xd8b032,roughness:.7,polygonOffset:true,polygonOffsetFactor:-3}),cm=[0x8a3a24,0x2c4f73,0x6b6f72].map(c=>M(T.corr,{rep:[3,1],color:c}));
  const flat=(w,d,x,z,ry=0)=>{const m=MESH(new THREE.PlaneGeometry(w,d),mk,x,.016,z,g);m.rotation.set(-Math.PI/2,0,ry)};
  for(const sx of [-1,1])flat(.16,250,sx*4.85,-122);for(let z=-25;z>-250;z-=25)flat(9.5,.22,0,z);for(let z=-8;z>-240;z-=40)for(let i=0;i<5;i++)flat(.3,2.4,-7+i*.7,z,.6);
  const ramp=new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(4,0),new THREE.Vector2(4,1.1),new THREE.Vector2(3.2,1.1)]),{depth:3,bevelEnabled:false}).translate(-2,0,-1.5);
  for(const [x,z,ry] of [[-8.5,-35,Math.PI/2],[8.5,-95,-Math.PI/2],[-8.5,-150,Math.PI/2]])col(MESH(ramp,MT.concrete,x,0,z,g),'concrete').rotation.y=ry;
  for(let z=-15;z>-240;z-=rnd(18,30)){const x=sideX(8.6,10.5),ry=rnd(-.06,.06),c=pick1(cm);col(MESH(new THREE.BoxGeometry(2.44,2.59,6.06),c,x,1.295,z,g),'metal').rotation.y=ry;
   if(Math.random()<.4)col(MESH(new THREE.BoxGeometry(2.44,2.59,6.06),pick1(cm),x,3.885,z+rnd(-.4,.4),g),'metal').rotation.y=ry+rnd(-.05,.05)}
  for(const sx of [-1,1]){const x=sx*6.4;for(let z=-60;z>-200;z-=10)MESH(B(.5,1,.3),MT.steel,x,.5,z,g);col(MESH(new THREE.CylinderGeometry(.3,.3,150,20),M(T.tank,{rep:[1,12],color:0x9c927e}),x,1.3,-130,g),'metal').rotation.x=Math.PI/2}
  for(const [x,z] of [[-6.6,-18],[6.8,-48],[-7,-110],[7,-170]])for(let i=0;i<3;i++)barrel(x+rnd(-.5,.5),z+i*.65,g);
  col(MESH(B(11.5,1.2,3.2,.02),MT.concrete,0,.6,0,n),'concrete');MESH(B(11.6,.08,.1,.3),MT.steel,0,1.2,1.6,n);
  col(MESH(ramp,MT.concrete,0,0,-3.6,n),'concrete').rotation.y=Math.PI/2;
  for(const sx of [-1,1])col(MESH(new THREE.CylinderGeometry(.3,.3,.9,24),MT.barrel,sx*5.3,1.65,.5,n),'metal')},
 // Лес: rough ground, fallen trees, stumps, rocks and bushes; the target moves behind bushes
 forest(g,n){const mo=M(T.ground,{rep:[4,4],color:0x8a9468}),lf=new THREE.MeshStandardMaterial({color:0x4a6a32,roughness:.9}),rk=M(T.concrete,{rep:[2,2],color:0x7a8470});
  for(let i=0;i<44;i++)mound(g,mo,sideX(5.6,30),rnd(4,-260),rnd(2,7),rnd(.2,.9),rnd(2,7),'dirt',BUMP,rnd(0,3));
  for(let i=0;i<12;i++){const w=new THREE.Group(),L=rnd(6,11);w.position.set(sideX(6.5,13),.3,rnd(-6,-240));w.rotation.y=rnd(-.9,.9);g.add(w);
   col(MESH(new THREE.CylinderGeometry(.26,.34,L,14),MT.bark,0,0,0,w),'wood').rotation.x=Math.PI/2;col(MESH(new THREE.CylinderGeometry(.9,.6,.4,12),MT.bark,0,.2,L/2,w),'wood').rotation.x=Math.PI/2}
  for(let i=0;i<14;i++){const h=rnd(.4,.8);col(MESH(new THREE.CylinderGeometry(.32,.42,h,14),MT.bark,sideX(5.8,12),h/2,rnd(-5,-240),g),'wood')}
  for(let i=0;i<16;i++){const s=rnd(.5,1.4);col(rock(g,rk,sideX(6,14),s*.2,rnd(-5,-250),s*rnd(1,1.5),s*rnd(.6,.9),s),'concrete')}
  for(let i=0;i<40;i++){const s=rnd(.8,1.5);MESH(BUSHG,lf,sideX(5.6,16),0,rnd(0,-250),g).scale.set(s,s*rnd(.8,1.1),s)}
  for(const x of [-5.8,-2.6,2.6,5.8])MESH(BUSHG,lf,x+rnd(-.3,.3),0,1.4,n).scale.setScalar(rnd(1,1.2))},
 // Пляж: surf at the shore, rocks, boat wrecks, plank walls; rocks beside the target
 beach(g,n){const sh=WATER?WATER.userData.shore:30,rk=M(T.concrete,{rep:[2,2],color:0x8f9295}),pl=MT.plank.clone();pl.side=THREE.DoubleSide;
  for(let i=0;i<3;i++){const f=MESH(new THREE.PlaneGeometry(2.2,330),new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,transparent:true,opacity:0,depthWrite:false}),sh,SEA_Y+.03,-130,g);f.rotation.x=-Math.PI/2;f.userData.noShadow=1;SURF.push(f)}
  for(let i=0;i<18;i++){const s=rnd(.6,1.6);col(rock(g,rk,sideX(6.2,14),s*.15,rnd(-5,-250),s*rnd(1,1.6),s*rnd(.5,.9),s),'concrete')}
  for(const [x,z,ry] of [[-9,-40,.4],[10.5,-95,-.3],[-10,-160,2.8]])boat(g,pl,x,z,ry);
  for(const [x,z,ry] of [[-7.4,-20,.1],[7.8,-65,-.2],[-7.6,-125,.15],[7.4,-200,0]])woodBarricade(x,z,ry,g);
  for(const sx of [-1,1])col(rock(n,rk,sx*5.9,.2,.3,1.3,1,1.1),'concrete');boat(n,pl,-9,-1.5,.2,5)}};
function mapTick(dt){if(WATER&&WATER.parent.visible){const n=WATER.material.normalMap;n.offset.x+=dt*.004;n.offset.y+=dt*.0025;
 SURF.forEach((f,i)=>{const ph=(clock*.11+i/3)%1;f.position.x=WATER.userData.shore+3-ph*5;f.material.opacity=Math.sin(ph*Math.PI)**2*.6;f.scale.x=.5+ph})}}

/* ---------- map and time of day ---------- */
const TOD={day:{el:40,az:50,sc:0xffc08a,si:3.4,tu:4.5,ra:1.6,mc:.005,hs:0xc9a58f,hg:0x4a3a2a,hi:.55,ex:1.1,fog:0xa9b3b8,fd:.0007,sg:.5,vm:0xffb27a,vi:2.8,sr:2.5},
 eve:{el:9,az:62,sc:0xff9050,si:2.7,tu:7,ra:2.6,mc:.008,hs:0xc79a85,hg:0x3a2c22,hi:.4,ex:1.18,fog:0xc4a48c,fd:.0009,sg:.55,vm:0xff9a60,vi:2.3,sr:2.5},
 cloud:{el:58,az:50,sc:0xdfe4ea,si:.9,tu:18,ra:.4,mc:.02,hs:0xc3c9cf,hg:0x5a5650,hi:1.25,ex:1.12,fog:0xa3aab0,fd:.0016,sg:.42,vm:0xdfe4ea,vi:1.2,sr:7}};
const GM0={gm:MT.ground.map,gc:MT.ground.color.clone(),lm:MT.lane.map,lc:MT.lane.color.clone()};
const SNOW=(()=>{const n=2600,p=new Float32Array(n*3);for(let i=0;i<n;i++){p[i*3]=rnd(-30,30);p[i*3+1]=rnd(0,22);p[i*3+2]=rnd(-40,8)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
 const pt=new THREE.Points(g,new THREE.PointsMaterial({map:T.soft,size:.07,transparent:true,depthWrite:false,opacity:.85}));pt.frustumCulled=false;pt.userData.fx=1;pt.visible=false;scene.add(pt);return pt})();
const AIRD=(()=>{const n=1400,p=new Float32Array(n*3);for(let i=0;i<n;i++){p[i*3]=rnd(-30,30);p[i*3+1]=rnd(0,9);p[i*3+2]=rnd(-70,8)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(p,3));
 const pt=new THREE.Points(g,new THREE.PointsMaterial({map:T.soft,size:.065,color:0xd2b88c,transparent:true,depthWrite:false,opacity:.6}));pt.frustumCulled=false;pt.userData.fx=1;pt.visible=false;scene.add(pt);return pt})();
function airTick(dt){if(!AIRD.visible)return;const a=AIRD.geometry.attributes.position,p=a.array;
 for(let i=0;i<p.length;i+=3){p[i]+=dt*(.5+(i%5)*.15);p[i+1]+=Math.sin(clock*.6+i)*dt*.08;if(p[i]>30){p[i]=-30;p[i+1]=rnd(0,9)}}a.needsUpdate=true}
function snowTick(dt){if(!SNOW.visible)return;const a=SNOW.geometry.attributes.position,p=a.array;
 for(let i=0;i<p.length;i+=3){p[i+1]-=dt*(.9+(i%7)*.12);p[i]+=Math.sin(clock*.8+i)*dt*.25;if(p[i+1]<0){p[i+1]=22;p[i]=rnd(-30,30);p[i+2]=rnd(-40,8)}}a.needsUpdate=true}
function applyWorld(){const P=TOD[S.tod]||TOD.day,MP=MAPP[S.map]||MAPP.summer;scene.background=null;
 sunDir.setFromSphericalCoords(1,THREE.MathUtils.degToRad(90-P.el),THREE.MathUtils.degToRad(P.az));
 su.sunPosition.value.copy(sunDir);su.turbidity.value=P.tu;su.rayleigh.value=P.ra;su.mieCoefficient.value=P.mc;sky.material.uniforms.skyGain.value=P.sg;
 for(const k in su)if(sky2.material.uniforms[k])sky2.material.uniforms[k].value=su[k].value;
 envGround.material.color.set(MP.eg??0x2e241b);
 const old=scene.environment,e=pmrem.fromScene(envScene,0,.1,2000).texture;scene.environment=vmScene.environment=e;if(old&&old!==e)old.dispose();
 sun.color.set(P.sc);sun.intensity=P.si*(MP.si||1);sun.shadow.radius=P.sr;sun.position.copy(sun.target.position).addScaledVector(sunDir,400);sun.shadow.needsUpdate=true;
 hemi.color.set(P.hs);hemi.groundColor.set(P.hg);if(MP.hg!=null)hemi.groundColor.lerp(new THREE.Color(MP.hg),.7);hemi.intensity=P.hi*(MP.hi||1);
 vmSun.color.set(P.vm);vmSun.intensity=P.vi;renderer.toneMappingExposure=P.ex+(MP.ex||0);
 scene.fog.color.set(P.fog);if(MP.fog!=null)scene.fog.color.lerp(new THREE.Color(MP.fog),.65);scene.fog.density=P.fd*(MP.fd||1);
 const gm=groundMat(MP.g);if(!MP.g)MT.ground.color.copy(MP.gc!=null?new THREE.Color(MP.gc):GM0.gc);else gm.color.set(MP.gc);TERR.material=gm;
 MT.lane.map=MP.lm===0?null:MP.lm==='c'?(GM0.cm||(GM0.cm=(()=>{const x=T.concrete.map.clone();x.repeat.set(2,50);x.needsUpdate=true;return x})())):GM0.lm;MT.lane.color.copy(MP.lc!=null?new THREE.Color(MP.lc):GM0.lc);MT.lane.needsUpdate=true;
 GRASS.mesh.visible=MP.grass!==0;GRASS.mesh.material.color.set(MP.gt??0xffffff);
 PINES.forEach(o=>o.visible=MP.pines!==0);SNOW.visible=!!MP.snow;AIRD.visible=S.map==='desert'||S.map==='monument';setTerrain(MP.h||'');
 if(!DECO[S.map]){const g=new THREE.Group();RW.add(g);if(BUILD[S.map])BUILD[S.map](g);g.traverse(o=>{if(o.isMesh){o.castShadow=!o.userData.noShadow;o.receiveShadow=true}});DECO[S.map]=g}
 if(!NEST[S.map]&&LVB[S.map]){const g=new THREE.Group(),n=new THREE.Group();NEST[S.map]=n;DECO[S.map].add(g,n);LVB[S.map](g,n);
  for(const x of [g,n]){x.traverse(o=>{if(o.isMesh){o.castShadow=!o.userData.noShadow;o.receiveShadow=true}});claim(x,S.map)}}
 for(const k in DECO)DECO[k].visible=k===S.map;lvSync();placeTargets()}

/* ---------- tracking arena: grid room and a moving ball ---------- */
const TM={smooth:'Плавный стрейф',reactive:'Резкий AD-стрейф',sphere:'Объёмный полёт',speed:'Ускорение',flick:'Флики'};
const ARENA=new THREE.Group();ARENA.visible=false;scene.add(ARENA);const ACOL=[],ARP=[];
const BALL_Z=-14,BALL_Y=1.75,BALL_R=.5;
function gridTex(base,minor,major,rx,ry){const t=ctex(512,512,(g,w,h)=>{g.fillStyle=base;g.fillRect(0,0,w,h);g.fillStyle=minor;for(let i=1;i<4;i++){g.fillRect(i*128-1,0,2,h);g.fillRect(0,i*128-1,w,2)}g.fillStyle=major;g.fillRect(0,0,3,h);g.fillRect(0,0,w,3)});t.repeat.set(rx,ry);return t}
{
 const W=50,D=56,H=16,zc=6-D/2;
 // floor, wall, ceiling colours for the dark grid and the light studio
 const PAL={grid:['#363c46','#454c58','#76808f','#2e333c','#3a404b','#636c7b','#262a31','#2f343c','#454c58'],studio:['#d2d5da','#c2c6cc','#a1a7b1','#e3e5e9','#d4d7dc','#b6bbc3','#eff0f2','#e3e5e8','#cfd2d7']};
 const pl=(w,h,k,x,y,z,rx,ry)=>{const o=MESH(new THREE.PlaneGeometry(w,h),undefined,x,y,z,ARENA);o.rotation.set(rx,ry,0);o.userData.mat='concrete';o.receiveShadow=true;o.userData.th={};
  for(const t in PAL)o.userData.th[t]=new THREE.MeshStandardMaterial({map:gridTex(...PAL[t].slice(k*3,k*3+3),w/4,h/4),roughness:.92,metalness:0});o.material=o.userData.th.grid;ACOL.push(o);ARP.push(o)};
 pl(W,D,0,0,0,zc,-Math.PI/2,0);
 pl(W,H,1,0,H/2,6-D,0,0);pl(W,H,1,0,H/2,6,0,Math.PI);
 pl(D,H,1,-W/2,H/2,zc,0,Math.PI/2);pl(D,H,1,W/2,H/2,zc,0,-Math.PI/2);
 pl(W,D,2,0,H,zc,Math.PI/2,0);
 // floor marks: where the player stands and the ball's lane
 const mk=new THREE.MeshBasicMaterial({color:0xE85D3F,transparent:true,opacity:.55,depthWrite:false});
 for(const [w,d,x,z] of [[9,.06,0,1.3],[9,.06,0,-1.3],[14,.05,0,BALL_Z+3.2],[14,.05,0,BALL_Z-3.2]]){const m=MESH(new THREE.PlaneGeometry(w,d),mk,x,.01,z,ARENA);m.rotation.x=-Math.PI/2}
}
const OPENG=MESH(new THREE.PlaneGeometry(3000,3000),M(T.ground,{rep:[650,650]}),0,0,-200,ARENA);OPENG.rotation.x=-Math.PI/2;OPENG.receiveShadow=true;OPENG.userData.mat='dirt';OPENG.visible=false;
// open range backdrop: calm gradient sky, low hills, pines, perimeter fence (visual only, no colliders)
const OPENX=new THREE.Group();OPENX.visible=false;ARENA.add(OPENX);for(const o of ARP)o.userData.th.studio.color.set(0xaeb9c4);
{const R=(a,b)=>a+Math.random()*(b-a),mx=new THREE.Matrix4(),q=new THREE.Quaternion(),v=new THREE.Vector3(),s=new THREE.Vector3();
 const sky=MESH(new THREE.SphereGeometry(1500,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,
  vertexShader:'varying float h;void main(){h=normalize(position).y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'varying float h;void main(){gl_FragColor=vec4(mix(vec3(.36,.45,.53),vec3(.1,.2,.38),pow(clamp(h,0.,1.),.55)),1.);}'}),0,0,0,OPENX);sky.renderOrder=-1;
 const inst=(g,m,n,f,sh)=>{const o=new THREE.InstancedMesh(g,m,n);for(let i=0;i<n;i++){const [x,y,z,a,b,c]=f(i);o.setMatrixAt(i,mx.compose(v.set(x,y,z),q,s.set(a,b,c)))}o.castShadow=!!sh;o.receiveShadow=true;OPENX.add(o)};
 inst(new THREE.SphereGeometry(1,24,8,0,Math.PI*2,0,Math.PI/2),new THREE.MeshStandardMaterial({color:0x5f6e52,roughness:1}),40,i=>{const a=(i+R(0,.6))/40*Math.PI*2,r=R(230,330);return[Math.sin(a)*r,-3,Math.cos(a)*r-60,R(40,85),R(10,28),R(30,55)]});
 inst(new THREE.ConeGeometry(2.4,10,7).translate(0,5,0),new THREE.MeshStandardMaterial({color:0x2f4229,roughness:.95}),110,i=>{const a=R(0,Math.PI*2),r=R(80,200),k=R(.7,1.5);return[Math.sin(a)*r,0,Math.cos(a)*r-40,k,k*R(.9,1.3),k]});
 const wd=new THREE.MeshStandardMaterial({color:0x7a6248,roughness:.9}),P=[];
 for(let x=-24;x<=24;x+=3)P.push([x,-40],[x,6]);for(let z=-37;z<6;z+=3)P.push([-24,z],[24,z]);
 inst(new THREE.BoxGeometry(.14,1.3,.14).translate(0,.65,0),wd,P.length,i=>[P[i][0],0,P[i][1],1,1,1],1);
 for(const y of [.5,1.1])for(const [w,d,x,z] of [[48,.07,0,-40],[48,.07,0,6],[.07,46,-24,-17],[.07,46,24,-17]])MESH(new THREE.BoxGeometry(w,.09,d),wd,x,y,z,OPENX).castShadow=true}
const TAR={grid:'Тёмная сетка',studio:'Светлая студия',open:'Открытый полигон'},TBALL={std:'Стандартный',micro:'Мелкий',jump:'Прыгающий'},BR=()=>S.tball==='micro'?.2:BALL_R;
const C_BALL=new THREE.Color(0xE85D3F),C_HOV=new THREE.Color(0xffb49e);
const BALLM=new THREE.MeshStandardMaterial({color:0xE85D3F,emissive:0xE85D3F,emissiveIntensity:.3,roughness:.3,metalness:0});
const ball=MESH(new THREE.SphereGeometry(BALL_R,48,32),BALLM,0,BALL_Y,BALL_Z,ARENA);ball.castShadow=true;ball.userData.ball=1;ball.userData.mat='ball';ACOL.push(ball);
// flick mode: three static balls, each hit respawns the ball elsewhere
const FLB=[0,1].map(()=>{const b=MESH(ball.geometry,BALLM,0,BALL_Y,BALL_Z,ARENA);b.castShadow=true;b.userData.ball=1;b.userData.mat='ball';b.visible=false;return b});
function flPlace(b){for(let k=0;k<12;k++){b.position.set(rnd(-6,6),rnd(.9,4),rnd(-10,-18));if([ball,...FLB].every(o=>o===b||o.position.distanceTo(b.position)>2.2))break}}
const BL={hy:0,hv:0,hs:1,hop:0,v:new THREE.Vector3(),seg:null,dir:1,next:0,spd:5,tgt:new THREE.Vector3(),mult:1,on:false,hov:0,flash:0};
const TRK={st:'idle',id:0,t0:0,dur:30,on:0,tot:0,sh:0,hit:0,dmg:0,mx:1,lastHit:-1e9,res:'',ui:0};
function ballReset(){ball.position.set(0,BALL_Y,BALL_Z);ball.scale.setScalar(BR()/BALL_R);BL.hy=BL.hv=BL.hop=0;BL.v.set(0,0,0);BL.seg=null;BL.dir=Math.random()<.5?-1:1;BL.next=0;BL.mult=1;BL.tgt.set(rnd(-5,5),rnd(1,3.8),rnd(-10,-19));
 const fl=S.tm==='flick';for(const b of FLB){b.visible=fl;b.scale.copy(ball.scale);const i=ACOL.indexOf(b);if(i>=0)ACOL.splice(i,1);if(fl)ACOL.push(b)}if(fl)[ball,...FLB].forEach(flPlace)}
// four movement patterns; all keep the ball inside about ±23° of the lane centre
function trkMove(t,dt){if(S.tm==='flick')return;const p=ball.position,m=S.tm;p.y-=BL.hy;
 if(m==='smooth'){let s=BL.seg;
  if(!s||s.u>=1){const side=p.x>.3?-1:p.x<-.3?1:BL.dir,x1=side*rnd(1.2,6.4),v=rnd(2.6,6.4);BL.dir=-side;BL.seg=s={x0:p.x,x1,T:Math.max(.35,Math.abs(x1-p.x)/v*1.5),u:0}}
  s.u=Math.min(1,s.u+dt/s.T);p.x=lerp(s.x0,s.x1,ss(0,1,s.u));p.y=BALL_Y+Math.sin(t*.0011)*.22;p.z=BALL_Z}
 else if(m==='reactive'){
  if(t>=BL.next||Math.abs(p.x)>6.4){BL.dir=Math.abs(p.x)>6.4?-Math.sign(p.x):Math.random()<.82?-BL.dir:BL.dir;BL.spd=rnd(4,7.2);BL.next=t+rnd(170,850)}
  BL.v.x+=(BL.dir*BL.spd-BL.v.x)*Math.min(1,dt*24);p.x=clamp(p.x+BL.v.x*dt,-6.8,6.8);p.y=BALL_Y;p.z=BALL_Z}
 else if(m==='sphere'){
  if(p.distanceTo(BL.tgt)<1.3||t>=BL.next){BL.tgt.set(rnd(-6,6),rnd(.8,4.4),rnd(-9,-21));BL.next=t+rnd(1500,3200)}
  const des=_v.subVectors(BL.tgt,p).normalize().multiplyScalar(4.2);BL.v.lerp(des,Math.min(1,dt*1.9));p.addScaledVector(BL.v,dt);p.y=Math.max(.6,p.y)}
 else{const gain=BL.on&&trig&&t-TRK.lastHit<300;BL.mult=clamp(BL.mult+(gain?.32:-.5)*dt,1,4);
  if(t>=BL.next||Math.abs(p.x)>6){BL.dir=Math.abs(p.x)>6?-Math.sign(p.x):Math.random()<.6?-BL.dir:BL.dir;BL.next=t+rnd(600,1600)}
  BL.v.x+=(BL.dir*2.3*BL.mult-BL.v.x)*Math.min(1,dt*7);p.x=clamp(p.x+BL.v.x*dt,-6.8,6.8);p.y=BALL_Y+Math.sin(t*.0013)*.3;p.z=BALL_Z;
  if(TRK.st==='run')TRK.mx=Math.max(TRK.mx,BL.mult)}
 // jumping ball: hops up or dips down in arcs on top of the pattern
 if(S.tball==='jump'){if(!BL.hv&&!BL.hy&&t>=BL.hop){BL.hs=Math.random()<.7?1:-1;BL.hv=BL.hs>0?rnd(4.2,6):rnd(2.6,3.4)}
  if(BL.hv){BL.hv-=14*dt;BL.hy+=BL.hs*BL.hv*dt;if(BL.hv<0&&BL.hs*BL.hy<=0){BL.hy=BL.hv=0;BL.hop=t+rnd(250,1100)}}}
 p.y+=BL.hy}
// time on target: the aim ray against the ball, every frame
function trkTick(t,dt,aim){const o=cam.position,on=p=>{const wx=p.x-o.x,wy=p.y-o.y,wz=p.z-o.z,tc=wx*aim.x+wy*aim.y+wz*aim.z;return tc>0&&wx*wx+wy*wy+wz*wz-tc*tc<=BR()*BR()};
 BL.on=on(ball.position)||S.tm==='flick'&&FLB.some(b=>on(b.position));
 if(TRK.st==='run'){TRK.tot+=dt;if(BL.on)TRK.on+=dt;if(TRK.dur&&t-TRK.t0>=TRK.dur*1000)trkEnd(t)}
 BL.hov+=((BL.on?1:0)-BL.hov)*Math.min(1,dt*14);BL.flash*=Math.exp(-dt*12);
 BALLM.emissive.copy(C_BALL).lerp(C_HOV,BL.hov);BALLM.color.copy(BALLM.emissive);BALLM.emissiveIntensity=.3+BL.hov*1.1+BL.flash*2.2;
 if(!infOn()&&ammo<=0&&!trig&&t-lastShot>250&&t>=reloadUntil){reloadUntil=t+900;ammo=W_().mag;hud();sndReload()}
 if(t-TRK.ui>120){TRK.ui=t;trkHud()}}
function ballHit(b,pt,n,t,obj){TRK.lastHit=t;BL.flash=1;hitmark(false);sndHit(false);
 if(b.trk&&b.trk===TRK.id&&TRK.st==='run'){TRK.hit++;TRK.dmg+=W_().dmg*falloff(Math.hypot(pt.x-b.o.x,pt.z-b.o.z))*b.dm}
 for(let i=0;i<8;i++)sparks.add(pt.x,pt.y,pt.z,n.x*rnd(1,3)+rnd(-1.5,1.5),n.y*rnd(1,3)+rnd(0,2),n.z*rnd(1,3)+rnd(-1.5,1.5),.02,rnd(.1,.25),1,.55,.35,1,9,1.5);if(S.tm==='flick'&&obj)flPlace(obj)}
function trkStart(t){$('again').hidden=true;Object.assign(TRK,{st:'run',id:TRK.id+1,t0:t,dur:S.tlen,on:0,tot:0,sh:0,hit:0,dmg:0,mx:1,res:''});BL.mult=1;trkHud()}
function trkReset(){$('again').hidden=true;if(TRK.st==='run')TRK.res='';TRK.st='idle';TRK.id++}
function trkKeyR(){if(TRK.st==='run'&&!TRK.dur)trkEnd(performance.now());else{trkReset();ballReset()}
 ammo=W_().mag;bloomV=0;trig=false;reloadUntil=0;aimReset();hud();msg();trkHud()}
const fmtT=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'),pct=(a,b)=>b?Math.round(a/b*100)+'%':'—';
function trkEnd(t){if(TRK.st!=='run')return;TRK.st='done';trig=false;
 const r={on:TRK.tot?TRK.on/TRK.tot:0,acc:TRK.sh?TRK.hit/TRK.sh:0,dmg:Math.round(TRK.dmg),sh:TRK.sh,hit:TRK.hit,mx:TRK.mx,time:TRK.tot};
 let rec='',old=null;
 if(TRK.dur){const k='t:'+S.tm+':'+TRK.dur+':'+S.w+(S.tball==='std'?'':':'+S.tball);old=S.best[k];if(old==null||r.dmg>old){S.best[k]=r.dmg;rec='new';save()}}
 TRK.last={...r,tm:TM[S.tm],w:G[S.w].n};$('ag-t').textContent='Урон '+r.dmg+' · '+(S.tm==='flick'?'сбито '+r.hit:'на шаре '+Math.round(r.on*100)+'%')+(rec?' · рекорд!':'');$('again').hidden=false;
 TRK.res='Итог: урон '+r.dmg+', '+(S.tm==='flick'?'сбито '+r.hit:'на шаре '+Math.round(r.on*100)+'%')+(rec?' · новый рекорд':old!=null?' · рекорд '+old:'');
 const kk=$('kill');kk.textContent='Раунд: урон '+r.dmg+(rec?' · рекорд!':'');kk.classList.add('on');clearTimeout(killTimer);killTimer=setTimeout(()=>kk.classList.remove('on'),2600);
 $('tr-lw').textContent='Раунд · '+TM[S.tm]+' · '+G[S.w].n;
 $('tr-on').innerHTML=Math.round(r.on*100)+'<small>%</small>';$('tr-bar').style.width=Math.round(r.on*100)+'%';
 $('tr-sub').textContent='времени на шаре · '+fmtT(r.time);
 $('tr-sc').textContent=r.dmg;$('tr-hit').textContent=r.sh?Math.round(r.acc*100)+'%':'—';$('tr-hn').textContent=r.hit+' из '+r.sh+' пуль';
 const tp=[];
 if(r.on<.5)tp.push('Прицел отстаёт — веди плавнее, без рывков.');
 if(r.sh>=20&&r.acc<r.on-.2)tp.push('На шаре держишься, но пули уходят — тяни против отдачи.');
 if(r.sh<10)tp.push('Стреляй, пока ведёшь: так считается урон.');
 if(S.tm==='speed')tp.push('Макс. скорость ×'+r.mx.toFixed(1)+'.');
 if(S.tm==='flick'){tp.length=0;tp.push('Сбито '+r.hit+', точность '+Math.round(r.acc*100)+'%. Сначала точность, потом скорость.')}
 if(!tp.length)tp.push(r.on>=.8?'Чисто. Попробуй другой режим или ствол.':'Неплохо. Ещё пара раундов.');
 $('tr-tip').textContent=tp.join(' ');
 trkRecs();renderProg();trkHud()}
function trkHud(){const el=$('drill');el.hidden=false;const nm='<b>'+TM[S.tm]+'</b> · ';
 if(TRK.st==='run'){const e=(performance.now()-TRK.t0)/1000;
  el.innerHTML=nm+fmtT(TRK.dur?Math.max(0,TRK.dur-e):e)+(S.tm==='flick'?' · сбито '+TRK.hit:' · на шаре '+pct(TRK.on,TRK.tot))+' · попадания '+pct(TRK.hit,TRK.sh)+' · урон '+Math.round(TRK.dmg)+(S.tm==='speed'?' · скорость ×'+BL.mult.toFixed(1):'')+(TRK.dur?'':' · R — закончить')}
 else el.innerHTML=nm+(S.tlen?S.tlen+' с':'без лимита')+' · зажми ЛКМ на шаре'+(TRK.res?'<br>'+TRK.res:'')}
function trkRecs(){$('tr-rl').textContent='Рекорды урона · '+G[S.w].n;
 $('tr-rec').innerHTML=Object.keys(TM).map(k=>{const a=S.best['t:'+k+':30:'+S.w],b=S.best['t:'+k+':60:'+S.w];return'<dt>'+TM[k]+'</dt><dd>'+(a??'—')+' / '+(b??'—')+'</dd>'}).join('')}
function applyArena(){sunDir.setFromSphericalCoords(1,THREE.MathUtils.degToRad(90-62),THREE.MathUtils.degToRad(35));
 sun.color.set(0xffffff);sun.intensity=1.9;sun.shadow.radius=4;sun.position.copy(sun.target.position).addScaledVector(sunDir,400);sun.shadow.needsUpdate=true;
 hemi.color.set(0xe3e9f2);hemi.groundColor.set(0x3a3f48);hemi.intensity=1.5;vmSun.color.set(0xffffff);vmSun.intensity=2;
 renderer.toneMappingExposure=1;scene.fog.color.set(0x14171c);scene.fog.density=.0022;scene.background=new THREE.Color(0x14171c);SNOW.visible=false;
 const th=S.tar,op=th==='open';for(const o of ARP){o.visible=!op;o.material=o.userData.th[th==='studio'?'studio':'grid']}OPENG.visible=OPENX.visible=op;ACOL.length=0;ACOL.push(ball,...FLB.filter(b=>b.visible),...(op?[OPENG]:ARP));AIRD.visible=false;
 bloom.strength=th==='grid'?.25:.06;bloom.threshold=th==='grid'?.92:.98;
 if(op){scene.background=null;scene.fog.color.set(0x9fb0c0);scene.fog.density=.0014;hemi.color.set(0xb8c8d8);hemi.groundColor.set(0x4a4232);hemi.intensity=.9;sun.color.set(0xfff1dc);sun.intensity=1.8;renderer.toneMappingExposure=.85}
 if(th==='studio'){hemi.color.set(0xe8edf3);hemi.groundColor.set(0xaab2bc);hemi.intensity=.9;sun.intensity=.7;sun.shadow.radius=10;scene.background=new THREE.Color(0xaebbc7);scene.fog.color.set(0xaebbc7);scene.fog.density=.003;renderer.toneMappingExposure=.7}}
function setMode(m,boot){if(m!=='rust'&&m!=='track')return;S.mode=m;const tr=m==='track';
 document.body.classList.toggle('m-track',tr);RW.visible=!tr;ARENA.visible=tr;ballReset();$('again').hidden=true;if(!tr){bloom.strength=.25;bloom.threshold=.92}
 if(tr)applyArena();else if(!boot)applyWorld();
 if(boot){save();return}changed(false)}

/* ---------- input ---------- */
host.addEventListener('mousedown',e=>{
 e.preventDefault();audioInit();
 if(!locked&&!noLock){reqLock().catch(()=>{noLock=true;msg()});return}
 if(e.button===2){ads=true;return}
 if(e.button!==0)return;
 const t=performance.now();if(t<reloadUntil)return;
 if(!infOn()&&ammo<=0){sndDry();msg();return}
 if(S.mode==='track'&&TRK.st!=='run')trkStart(t);
 const cont=W_().semi&&t-lastShot<1500;
 if(S.drill==='burst'&&DR.cur&&bloomV>.12)DR.cur.ea++;gh.y=view.yaw;gh.p=view.pitch;
 trig=true;burstIdx=0;if(!cont||!series)series=newSeries();tgBase.x=tg.x;tgBase.y=tg.y;if(sess)sess.burst=0;
 nextT=Math.max(t,lastShot+60000/W_().rpm);
});
document.addEventListener('mouseup',e=>{if(e.button===0&&!W_().semi)trig=false; // semi-auto: the click stays queued until its shot fires
if(e.button===2)ads=false});
host.addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('mousemove',e=>{
 if(!(locked||(noLock&&(trig||ads))))return;
 const k=(S.gs?RUST_K*S.rs*S.fov:.022*S.sens)*cam.fov/S.fov*(1+adsT*(S.ads-1)),dx=e.movementX*k,dy=e.movementY*k;
 view.yaw-=dx*D2R;view.pitch=clamp(view.pitch-dy*D2R,-1.2,1.2);mouse.x+=dx;mouse.y+=dy;
 lag.x=clamp(lag.x-dx*.012,-.06,.06);lag.y=clamp(lag.y-dy*.012,-.06,.06);
});
document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;if(!locked){trig=false;ads=false;for(const k in keys)keys[k]=false;player.ctrl=false}msg()});
document.addEventListener('pointerlockerror',()=>{noLock=true;msg()});
document.addEventListener('keydown',e=>{
 const active=locked||isFS()||host.matches(':hover');
 if(!active||/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName))return;
 if(locked)e.preventDefault();
 keys[e.code]=true;
 if(e.code==='KeyC'&&!e.repeat)player.crouch=!player.crouch;
 if(e.code==='ControlLeft'||e.code==='ControlRight')player.ctrl=true;
 if(e.code==='KeyR'&&!e.repeat){if(S.mode==='track')trkKeyR();else{reload(false);aimReset()}}
 if(e.code==='KeyF'&&!e.repeat)toggleFS();
 const i=/^Digit[1-9]$/.test(e.code)?+e.code.slice(5)-1:-1;if(i>=0&&i<WK.length)setW(WK[i]);
});
document.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='ControlLeft'||e.code==='ControlRight')player.ctrl=false});
window.addEventListener('blur',()=>{for(const k in keys)keys[k]=false;trig=false;ads=false;player.ctrl=false});

/* ---------- fullscreen ---------- */
// native fullscreen when the browser allows it, otherwise the range is stretched over the whole window
let fsMode=null;const isFS=()=>fsMode!==null;
function lockMouse(){if(locked)return;reqLock().catch(()=>{})}
// raw input: unadjustedMovement skips Windows pointer acceleration; fall back to a plain lock where unsupported
// some embedded viewers never settle the request: treat 800 ms without a lock as a refusal
function reqLock(){return Promise.race([reqLock0(),new Promise((_,no)=>setTimeout(()=>locked?0:no(new Error('timeout')),800))])}
function reqLock0(){const plain=()=>{try{const r=canvas.requestPointerLock();return r&&r.then?r:Promise.resolve()}catch(e){return Promise.reject(e)}};
 if(!S.raw)return plain();try{const r=canvas.requestPointerLock({unadjustedMovement:true});return r&&r.then?r.catch(()=>plain()):Promise.resolve()}catch(e){return plain()}}
function setFS(mode){fsMode=mode;const on=mode!==null;host.classList.toggle('fs',on);document.body.classList.toggle('fs-on',on);
 $('fsl').textContent=on?'Выйти':'На весь экран';$('fsb').setAttribute('aria-label',on?'Выйти из полноэкранного режима':'На весь экран');
 requestAnimationFrame(()=>{gfxReset();fitView();drawChart();gfxNote()});if(!on&&locked)document.exitPointerLock()}
function toggleFS(){
 if(isFS()){if(fsMode==='native'&&document.fullscreenElement)document.exitFullscreen().catch(()=>setFS(null));else setFS(null);return}
 audioInit();
 const css=()=>{setFS('css');lockMouse()};
 if(!host.requestFullscreen||document.fullscreenEnabled===false){css();return}
 // some embedded viewers leave the promise pending forever: fall back to the in-window mode after 700 ms
 let done=false;const fb=setTimeout(()=>{if(!done){done=true;css()}},700);
 host.requestFullscreen({navigationUI:'hide'}).then(()=>{clearTimeout(fb);if(!done){done=true;setFS('native');lockMouse()}},()=>{clearTimeout(fb);if(!done){done=true;css()}});
}
function fitView(){VW=host.clientWidth;VH=host.clientHeight;if(!VW||!VH)return;
 const L=curLevel();let pr=Math.min(devicePixelRatio,2)*L.scale;pr=Math.min(pr,Math.sqrt(L.pix/(VW*VH)));renderer.setPixelRatio(Math.max(.4,pr));renderer.setSize(VW,VH,false);composer.setPixelRatio(renderer.getPixelRatio());composer.setSize(VW,VH);renderer.getDrawingBufferSize(grade.uniforms.res.value);cam.aspect=vmCam.aspect=VW/VH;cam.updateProjectionMatrix();vmCam.updateProjectionMatrix()}
document.addEventListener('fullscreenchange',()=>{if(document.fullscreenElement===host){if(fsMode!=='native')setFS('native')}else if(fsMode==='native')setFS(null)});
document.addEventListener('keydown',e=>{if(e.code==='Escape'&&fsMode==='css'&&!locked)setFS(null)});
$('fsb').addEventListener('mousedown',e=>e.stopPropagation());
$('fsb').addEventListener('click',e=>{e.stopPropagation();e.currentTarget.blur();toggleFS()});

/* ---------- controls ---------- */
$('wpns').innerHTML=WK.map(k=>{const g=G[k];return'<button type="button" class="wpn" data-w="'+k+'"><svg viewBox="0 0 200 64" aria-hidden="true">'+g.svg+'</svg><b>'+g.n+'</b><small>'+(k==='custom'?'из редактора':g.mag+' патр. · '+g.rpm+'/мин')+'</small></button>'}).join('');
$('dist').innerHTML=DISTS.map(d=>'<button type="button" data-v="'+d+'">'+d+' м</button>').join('');
function syncAll(){
 document.querySelectorAll('.wpn').forEach(b=>b.setAttribute('aria-pressed',b.dataset.w===S.w));
 const set=(id,v)=>$(id).querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===String(v)));
 set('dist',S.dist);set('o-sight',S.sight);set('o-laser',S.laser?1:0);set('o-muz',S.muz);set('o-bot',S.bot?1:0);set('o-drill',S.drill);set('o-map',S.map);set('o-tar',S.tar);set('o-tball',S.tball);set('o-tod',S.tod);set('o-arm',S.kit);set('o-inf',S.inf?1:0);set('o-gfx',S.gfx);set('o-ret',S.ret);set('mode',S.mode);set('o-tm',S.tm);set('o-tlen',S.tlen);set('o-tinf',S.tinf?1:0);
 const md=mods(),w=W_();
 $('att').textContent=w.n+': урон '+w.dmg+', пуля '+Math.round(w.vel*md.vel)+' м/с, отдача ×'+(md.rec/(md.cr?.5:1)/S.str).toFixed(2)+({holo:' · голо: разброс в прицеле −20%, зум ×1.5',simple:' · простой: зум ×1.15','8x':' · 8x: отдача +50%, зум ×8, мышь в прицеле ×8 медленнее',iron:''}[S.sight])+(w.semi?' · полуавтомат':'')+(S.laser?' · лазер: разброс −20%, от бедра −50%, качание −90%':'')+(S.muz==='brake'?' · тормоз: отдача −50%, урон −15%, без качания':S.muz==='sil'?' · глушитель: урон −25%, пуля −25% (больше падение), без вспышки':'')+(S.mode!=='track'?(()=>{const K=KIT[S.kit]||KIT.hazmat,p=K.p;return' · цель: '+K.n+(p.b?' (голова −'+Math.round(p.h*100)+'%, тело −'+Math.round(p.b*100)+'%, ноги −'+Math.round(p.l*100)+'%)':' (без защиты)')})():'')+(infOn()?' · бесконечные патроны':'');
}
function changed(rebuild){sun.shadow.needsUpdate=true;trkReset();drillReset();save();if(rebuild)rebuildGun();sess=null;reload(true);clearDecals();placeTargets();aimReset();series=null;syncAll();hud();best();drawChart(null);edStatus();trkRecs()}
function setW(k){if(!G[k])return;S.w=k;changed(true)}
$('wpns').addEventListener('click',e=>{const b=e.target.closest('.wpn');if(b)setW(b.dataset.w)});
$('dist').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.dist=+b.dataset.v;changed(false)}});
$('o-ret').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.ret=b.dataset.v;save();drawRet();syncAll()}});
$('o-sight').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.sight=b.dataset.v;changed(true)}});
$('o-drill').addEventListener('click',e=>{const b=e.target.closest('button');if(b){const v=b.dataset.v;S.drill=v;if(v!=='free')S.bot=v==='strafe';if(v==='burst')S.dist=150;bot.x=0;bot.v=0;changed(false)}});
$('o-map').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.map=b.dataset.v;save();clearDecals();applyWorld();syncAll()}});
$('o-tod').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.tod=b.dataset.v;save();applyWorld();syncAll()}});
$('o-laser').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.laser=b.dataset.v==='1';changed(true)}});
$('o-muz').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.muz=b.dataset.v;changed(true)}});
$('o-gfx').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.gfx=b.dataset.v;save();gLevel=0;perf.slow=0;perf.warm=0;applyGfx();syncAll()}});
$('o-tm').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&TM[b.dataset.v]){S.tm=b.dataset.v;ballReset();changed(false)}});
$('o-tar').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&TAR[b.dataset.v]){S.tar=b.dataset.v;save();if(S.mode==='track')applyArena();syncAll()}});
$('o-tball').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&TBALL[b.dataset.v]){S.tball=b.dataset.v;ballReset();changed(false)}});
$('o-tlen').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&[30,60,0].includes(+b.dataset.v)){S.tlen=+b.dataset.v;changed(false)}});
$('o-tinf').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.tinf=b.dataset.v==='1';changed(false)}});
addEventListener('rt-mode',e=>setMode(e.detail));
$('o-inf').addEventListener('click',e=>{const b=e.target.closest('button');if(b){S.inf=b.dataset.v==='1';changed(false)}});
$('o-arm').addEventListener('click',e=>{const b=e.target.closest('button');if(b&&KIT[b.dataset.v]){S.kit=b.dataset.v;kitSync();changed(false)}});
$('o-bot').addEventListener('click',e=>{const b=e.target.closest('button');if(b){const v=b.dataset.v;S.bot=v==='1';if(S.drill==='strafe'&&!S.bot)S.drill='free';bot.x=0;bot.v=0;changed(false)}});
const fmt={sens:v=>(+v).toFixed(2),str:v=>'×'+(+v).toFixed(2),fov:v=>v+'°',kick:v=>'×'+(+v).toFixed(2),vol:v=>Math.round(v*100)+'%'};
for(const k of ['sens','str','kick','fov','vol']){const el=$(k);el.value=S[k];$('o-'+k).textContent=fmt[k](S[k]);el.addEventListener('input',()=>{S[k]=+el.value;$('o-'+k).textContent=fmt[k](el.value);save();if(k==='vol'&&master)master.gain.value=S.vol;if(k==='str')syncAll();if(k==='fov')gsSync()})}
// Rust turns the view by sens x FOV: 0.0015° per count per unit, 0.135° at FOV 90 (sens 0.2, 800 DPI, FOV 90 = 42.3 cm)
const RUST_K=.0015,cmOf=()=>360/(RUST_K*S.rs*S.fov*S.dpi)*2.54;
// older saves kept a typed cm/360 apart from the sens: turn it back into a sens
if(!S.gv){if(Math.abs(S.cm-360/(.1125*S.rs*S.dpi)*2.54)>.05)S.rs=+(360*2.54/(S.cm*RUST_K*S.fov*S.dpi)).toFixed(3);S.gv=1}
function gsSync(){S.cm=cmOf();$('gs').checked=S.gs;$('gsb').hidden=!S.gs;$('g-rs').value=+S.rs.toFixed(3);$('g-ads').value=S.ads;$('g-dpi').value=S.dpi;$('g-cm').value=S.cm.toFixed(1);$('sens').disabled=S.gs;$('raw').checked=S.raw;
 $('gs-st').textContent=S.gs?'Оборот 360° за '+S.cm.toFixed(1)+' см при '+S.dpi+' DPI и FOV '+S.fov+'. Ставь FOV как в Rust: сенса там зависит от него.':'Работает ползунок выше.'}
$('gs').addEventListener('change',()=>{S.gs=$('gs').checked;save();gsSync()});
$('raw').addEventListener('change',()=>{S.raw=$('raw').checked;save();if(locked)document.exitPointerLock()});
for(const id of ['g-rs','g-ads','g-dpi','g-cm'])$(id).addEventListener('change',()=>{const rs=+$('g-rs').value,ad=+$('g-ads').value,dpi=+$('g-dpi').value,cm=+$('g-cm').value;
 if(dpi>=100)S.dpi=Math.round(Math.min(dpi,32000));if(ad>=.1)S.ads=Math.min(ad,3);if(id==='g-cm'&&cm>=3)S.rs=Math.min(10,Math.max(.01,360*2.54/(cm*RUST_K*S.fov*S.dpi)));else if(rs>0)S.rs=Math.min(rs,10);save();gsSync()});
gsSync();
$('snd-test').addEventListener('click',()=>{audioInit();const w=W_(),n=w.semi?3:5,gap=w.semi?380:60000/w.rpm;for(let i=0;i<n;i++)setTimeout(sndShot,120+i*gap)});
$('ghost').checked=S.ghost;$('ghost').addEventListener('change',()=>{S.ghost=$('ghost').checked;save()});
$('share').addEventListener('click',shareCard);
$('hint').checked=S.hint;$('hint').addEventListener('change',()=>{S.hint=$('hint').checked;save()});

/* ---------- chart, history, editor ---------- */
let lastSess=null;
function drawChart(s){
 if(s!==undefined)lastSess=s;s=lastSess;
 const sv=$('ch'),w=sv.clientWidth||600,h=290;sv.setAttribute('viewBox','0 0 '+w+' '+h);
 let ideal,me=[];
 if(s&&s.shots.length){ideal=s.shots.map(q=>q.ideal);me=s.shots.map(q=>q.me)}else{const md=mods();ideal=pts().slice(0,W_().mag).map(q=>[-q[0]*DEG*md.rec,-q[1]*DEG*md.rec])}
 let a=1e9,b=-1e9,c=1e9,d=-1e9;for(const q of ideal.concat(me)){a=Math.min(a,q[0]);b=Math.max(b,q[0]);c=Math.min(c,q[1]);d=Math.max(d,q[1])}
 const pad=30,sc=Math.min((w-2*pad-60)/Math.max(.8,b-a),(h-2*pad)/Math.max(.8,d-c)),offx=(w-60-(b-a)*sc)/2,X=v=>offx+(v-a)*sc,Y=v=>pad+(v-c)*sc;
 const line=arr=>arr.map(q=>X(q[0]).toFixed(1)+','+Y(q[1]).toFixed(1)).join(' ');
 let o='';
 for(let g=Math.ceil(c);g<=d;g++)o+='<line x1="0" x2="'+w+'" y1="'+Y(g).toFixed(1)+'" y2="'+Y(g).toFixed(1)+'" stroke="#ffffff" stroke-opacity=".06"/><text x="6" y="'+(Y(g)-4).toFixed(1)+'" fill="#4A5160" font-size="12">'+g+'°</text>';
 o+='<polyline points="'+line(ideal)+'" fill="none" stroke="#8B93A1" stroke-width="2" stroke-dasharray="6 5"/>';
 const li=ideal[ideal.length-1];o+='<text x="'+(X(li[0])+8)+'" y="'+(Y(li[1])+5)+'" fill="#8B93A1" font-size="14" font-weight="600">нужно</text>';
 if(me.length){o+='<polyline points="'+line(me)+'" fill="none" stroke="#E85D3F" stroke-width="2.5"/>'+me.map((q,i)=>'<circle cx="'+X(q[0]).toFixed(1)+'" cy="'+Y(q[1]).toFixed(1)+'" r="2.4" fill="'+(s.shots[i].z==='m'?'#4A5160':'#E85D3F')+'"/>').join('');const lm=me[me.length-1];o+='<text x="'+(X(lm[0])+8)+'" y="'+(Y(lm[1])-6)+'" fill="#E85D3F" font-size="14" font-weight="700">ты</text>'}
 o+='<circle cx="'+X(0)+'" cy="'+Y(0)+'" r="4" fill="#E8EAEE"/>';sv.innerHTML=o;
}
// share card: a 1200x630 PNG with the last spray or tracking round, copied to the clipboard or saved
function toast(s){const k=$('kill');k.textContent=s;k.classList.add('on');clearTimeout(killTimer);killTimer=setTimeout(()=>k.classList.remove('on'),2200)}
function shareCard(){const tr=S.mode==='track',s=lastSess,R=TRK.last;if(tr?!R:!(s&&s.shots.length)){toast(tr?'Сначала сыграй раунд':'Сначала отстреляй очередь');return}
 const c=document.createElement('canvas');c.width=1200;c.height=630;const g=c.getContext('2d');g.fillStyle='#0b0d11';g.fillRect(0,0,1200,630);
 const box=(x,y,w,h)=>{g.fillStyle='#151922';g.beginPath();g.roundRect(x,y,w,h,22);g.fill();g.strokeStyle='rgba(255,255,255,.08)';g.lineWidth=1;g.stroke()};
 const tx=(t,x,y,f,col,al='left')=>{g.font=f;g.fillStyle=col;g.textAlign=al;g.fillText(t,x,y)};
 box(32,32,1136,92);tx('Тренажёр отдачи',64,90,'700 32px Inter,sans-serif','#fff');tx(location.host+location.pathname,1136,88,'500 20px Inter,sans-serif','#8B93A1','right');
 const st=tr?null:stats(s),tiles=tr?[[R.tm,R.w],[R.dmg,'урон за раунд'],[S.tm==='flick'?R.hit:Math.round(R.on*100)+'%',S.tm==='flick'?'шаров сбито':'времени на шаре'],[R.sh?Math.round(R.acc*100)+'%':'—','попадания']]
  :[[G[s.w].n,s.d+' м'],[st.acc+'%','пуль в цель · '+st.hit+'/'+st.n],[s.ttk?Math.round(s.ttk)+' мс':'—','TTK'],[st.c.h,'в голову']];
 tiles.forEach(([v,l],i)=>{const x=32+(i%2)*284,y=148+Math.floor(i/2)*226;box(x,y,268,210);tx(String(v),x+28,y+112,'700 '+(String(v).length>8?38:56)+'px Inter,sans-serif',i===1?'#E85D3F':'#fff');tx(l,x+28,y+160,'500 22px Inter,sans-serif','#8B93A1')});
 box(600,148,568,450);
 if(tr){tx(R.tm,632,200,'700 26px Inter,sans-serif','#fff');tx(fmtT(R.time)+' · '+R.hit+' из '+R.sh+' пуль',632,240,'500 22px Inter,sans-serif','#8B93A1')}
 else{tx('Движение мыши',632,196,'700 24px Inter,sans-serif','#fff');const id=s.shots.map(q=>q.ideal),me=s.shots.map(q=>q.me);let a=1e9,b=-1e9,cc=1e9,d=-1e9;for(const q of id.concat(me)){a=Math.min(a,q[0]);b=Math.max(b,q[0]);cc=Math.min(cc,q[1]);d=Math.max(d,q[1])}
  const k=Math.min(480/Math.max(.8,b-a),330/Math.max(.8,d-cc)),X=v=>884-(b-a)*k/2+(v-a)*k,Y=v=>228+(v-cc)*k,pl=(arr,col,w,dash)=>{g.setLineDash(dash);g.strokeStyle=col;g.lineWidth=w;g.beginPath();arr.forEach((q,i)=>i?g.lineTo(X(q[0]),Y(q[1])):g.moveTo(X(q[0]),Y(q[1])));g.stroke();g.setLineDash([])};
  pl(id,'#8B93A1',3,[10,8]);pl(me,'#E85D3F',4,[]);tx('пунктир — нужно, линия — ты',632,578,'500 18px Inter,sans-serif','#8B93A1')}
 c.toBlob(async bl=>{try{await navigator.clipboard.write([new ClipboardItem({'image/png':bl})]);toast('Картинка скопирована')}catch{const a=document.createElement('a');a.href=URL.createObjectURL(bl);a.download='recoil-card.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);toast('Картинка сохранена')}},'image/png')}
const roc=new ResizeObserver(()=>drawChart());roc.observe($('ch'));
const esc=v=>String(v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
function renderHist(){const hs=$('hs');if(!S.hist.length){hs.innerHTML='<p class="note" style="margin:0">Пока пусто.</p>';return}
 hs.innerHTML=S.hist.map(q=>'<div><span>'+esc(q.w)+' · '+esc(q.d||25)+' м · '+esc(q.dmg!=null?q.dmg+' урона':(q.s||0)+' очк.')+(q.ttk?' · '+esc(q.ttk)+' мс':'')+'</span><i style="width:'+Math.max(2,+q.a||0)+'%"></i><em>'+esc(q.a)+'%</em></div>').join('')}
const ed=$('ed');
function edDraw(){let s='';
 for(let y=0;y>=-200;y-=20)s+='<line x1="-110" x2="110" y1="'+y+'" y2="'+y+'" stroke="currentColor" stroke-opacity=".1"/>';
 for(let x=-100;x<=100;x+=20)s+='<line y1="-200" y2="20" x1="'+x+'" x2="'+x+'" stroke="currentColor" stroke-opacity="'+(x?'.1':'.28')+'"/>';
 const a=[[0,0]].concat(S.custom||[]);s+='<polyline points="'+a.map(q=>q.join(',')).join(' ')+'" fill="none" stroke="currentColor" stroke-width="1.5"/>';
 s+=a.map((q,i)=>'<circle cx="'+q[0]+'" cy="'+q[1]+'" r="'+(i?3:4.5)+'" fill="'+(i?'currentColor':'#E85D3F')+'"/>').join('');ed.innerHTML=s}
function edStatus(){const n=(S.custom||[]).length;$('e-st').textContent=n<2?'Поставь хотя бы 2 точки.':'Точек: '+n+'. '+(S.w==='custom'?'Сейчас тренируешь свой паттерн.':'Нажми «Тренировать свой», чтобы стрелять с ним.')}
function edChanged(){save();edDraw();edStatus();if(S.w==='custom')drawChart(null)}
ed.addEventListener('pointerdown',e=>{const m=ed.getScreenCTM();if(!m||S.custom.length>=29)return;const pt=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse());S.custom.push([Math.round(clamp(pt.x,-108,108)),Math.round(clamp(pt.y,-198,18))]);edChanged()});
$('e-undo').addEventListener('click',()=>{S.custom.pop();edChanged()});
$('e-clr').addEventListener('click',()=>{S.custom=[];edChanged()});
$('e-copy').addEventListener('click',()=>{const p=(S.w==='custom'?G.ak:G[S.w]).p.slice(0,30);S.custom=[];for(let i=3;i<30;i+=3)S.custom.push([Math.round(p[i][0]),Math.round(p[i][1])]);edChanged()});
$('e-use').addEventListener('click',()=>{if(!hasCustom()){edStatus();return}setW('custom');$('rg').scrollIntoView({block:'center'})});

/* ---------- resize ---------- */
let VW=1,VH=1;
const ro=new ResizeObserver(()=>fitView());
ro.observe(host);

/* ---------- loop ---------- */
let last=performance.now(),clock=0,uiT=0,scopeOn=false;
const adsPose=new THREE.Vector3(),hipPose=new THREE.Vector3(),tmpQ=new THREE.Quaternion(),camQi=new THREE.Quaternion();
function frame(t){
 const dt=Math.min(.05,(t-last)/1000);last=t;clock+=dt;const w=W_();
 if(trig&&t>=reloadUntil){let n=0;while(trig&&t>=nextT&&ammo>0&&n++<4){fire(t);nextT+=60000/w.rpm}}
 if(!trig&&sess)sess.burst=0;
 if(!trig||t-lastShot>60000/w.rpm*1.5)bloomV=Math.max(0,bloomV-dt*3.2);
 const k=1-Math.exp(-dt/.05),dx=(tg.x-recA.x)*k,dy=(tg.y-recA.y)*k;recA.x+=dx;recA.y+=dy;
 view.yaw-=dx*D2R;view.pitch=clamp(view.pitch-dy*D2R,-1.2,1.2);
 const crouch=player.crouch||player.ctrl,spd=crouch?1.5:3,want=((keys.KeyD?1:0)-(keys.KeyA?1:0))*spd;
 player.v+=(want-player.v)*Math.min(1,dt*12);player.x=clamp(player.x+player.v*dt,-4,4);if(Math.abs(player.x)>=4)player.v*=.5;
 player.eye=lerp(player.eye,crouch?1.12:1.72,Math.min(1,dt*12));
 const moving=Math.abs(player.v)>.6;if(moving)player.bob+=dt*(crouch?7:10);
 adsT=clamp(adsT+(ads?1:-1)*dt*(ADSR[S.sight]||7),0,1);const ae=adsT*adsT*(3-2*adsT);
 const sa=(ae>.5?.05*(SWAYK[S.sight]||1):.12)*(S.laser?.1:1)*(S.muz==='brake'?0:1)*(crouch?.6:1)*(moving?2.2:1);
 sway.p=sa*(Math.sin(clock*1.1)*.7+Math.sin(clock*2.3)*.3);sway.y=sa*(Math.cos(clock*.8)*.7+Math.sin(clock*1.9)*.3);
 punch.p*=Math.exp(-dt*16);punch.y*=Math.exp(-dt*16);shake.p*=Math.exp(-dt*22);shake.y*=Math.exp(-dt*22);shake.r*=Math.exp(-dt*14);
 if(moving){shake.p+=rnd(-.02,.02);shake.y+=rnd(-.02,.02)}
 const bobY=moving?Math.abs(Math.sin(player.bob))*.035:0;
 cam.position.set(player.x,player.eye+.12+bobY,0);
 cam.rotation.set(view.pitch+(sway.p+punch.p+shake.p)*D2R,view.yaw+(sway.y+punch.y+shake.y)*D2R,shake.r);
 cam.fov=S.fov/(1+ae*(zoomOf()-1));cam.updateProjectionMatrix();cam.updateMatrixWorld();
 camQi.copy(cam.quaternion).invert();
 // bot & dummy
 if(S.bot){if(t>bot.next||Math.abs(bot.x)>4.4){bot.dir=Math.abs(bot.x)>4.4?-Math.sign(bot.x):(Math.random()<.5?-1:1);bot.next=t+rnd(250,1100)}bot.v+=(bot.dir*5.5-bot.v)*Math.min(1,dt*14);bot.x=clamp(bot.x+bot.v*dt,-4.6,4.6)}else if(!S.bot)bot.v=0;
 bot.ph+=dt*Math.abs(bot.v)*2.2;
 dummy.legs.forEach((l,i)=>l.rotation.x=Math.sin(bot.ph+(i?Math.PI:0))*Math.min(.6,Math.abs(bot.v)*.12));
 dummy.arms.forEach((l,i)=>l.rotation.x=-Math.sin(bot.ph+(i?Math.PI:0))*Math.min(.4,Math.abs(bot.v)*.08));
 dummy.root.position.x=bot.x;
 {const F=dummy.fl;F.vx+=(-170*F.x-13*F.vx)*dt;F.x+=F.vx*dt;F.vz+=(-170*F.z-13*F.vz)*dt;F.z+=F.vz*dt;F.vh+=(-230*F.h-15*F.vh)*dt;F.h+=F.vh*dt;
  F.x=clamp(F.x,-.35,.2);F.z=clamp(F.z,-.25,.25);F.h=clamp(F.h,-.5,.3);dummy.upper.rotation.set(F.x,0,F.z);dummy.head.rotation.set(F.h,0,F.z*.6)}
 if(S.mode==='track')trkMove(t,dt);
 scene.updateMatrixWorld();
 updateProj(dt,t);sparks.update(dt);dust.update(dt);if(S.mode!=='track')drillTick(t,dt);snowTick(dt);airTick(dt);mapTick(dt);
 if(sess&&!trig&&!proj.some(b=>b.sess===sess)&&sess.shots.length&&(S.inf||ammo<=0||t-lastShot>2600)){const wasEmpty=ammo<=0;finalize();sess=null;if(wasEmpty){reloadUntil=t+900;ammo=w.mag;hud();sndReload()}}
 // viewmodel pose
 const g=GUN;
 hipPose.set(g.hip[0],g.hip[1],g.hip[2]);adsPose.set(-g.sight[0],-g.sight[1],-g.adsD-g.sight[2]);
 gunRoot.position.lerpVectors(hipPose,adsPose,ae);
 vk.v+=(-vk.k*220-vk.v*18)*dt;vk.k+=vk.v*dt;const kk=vk.k*(ae>.5?.9:1);const vjd=Math.exp(-dt*20);vj.x*=vjd;vj.y*=vjd;vj.z*=vjd;
 gunRoot.position.z+=kk*.035;gunRoot.position.y+=kk*.006;
 lag.x*=Math.exp(-dt*9);lag.y*=Math.exp(-dt*9);
 const bx=moving?Math.sin(player.bob)*.008*(1-ae*.7):0,by=moving?Math.abs(Math.cos(player.bob))*.006*(1-ae*.7):0;
 gunRoot.position.x+=bx+lag.x*.15*(1-ae*.6);gunRoot.position.y+=by-lag.y*.1*(1-ae*.6)+Math.sin(clock*1.4)*.0012*(1-ae);
 gunRoot.position.x+=vj.y*.12;gunRoot.rotation.set(kk*.05+lag.y*.4+vj.x,lag.x*.6+(1-ae)*.03+vj.y,(1-ae)*.02+lag.x*.3+vj.z);
 gunRoot.updateMatrix();gunRoot.updateMatrixWorld(true);
 if(g.bolt){const bt=(t-flashT)/1000;g.bolt.position.z=(bt<.018?bt/.018:bt<.075?1-(bt-.018)/.057:0)*.048}
 if(t-flashT>32)g.flash.visible=false;
 vmFlash.position.set(0,0,g.muz-.05).applyMatrix4(gunRoot.matrix);
 const fl=t-flashT<20?1:0;vmFlash.intensity=fl?vmFlash.intensity:vmFlash.intensity*Math.exp(-dt*60);camFlash.intensity=fl?camFlash.intensity:camFlash.intensity*Math.exp(-dt*60);
 camFlash.position.copy(cam.position).add(_v.set(.1,-.25,-1.2).applyQuaternion(cam.quaternion));
 _v2.set(0,-1,0).applyQuaternion(camQi);
 for(const c of casings){if(!c.m.visible)continue;c.l+=dt;if(c.l>1.1){c.m.visible=false;continue}c.v.addScaledVector(_v2,9.8*dt*.5);c.m.position.addScaledVector(c.v,dt);c.m.rotation.x+=c.w.x*dt;c.m.rotation.y+=c.w.y*dt}
 if(!trig&&heat){if(heat>=10)smokeT=t;heat=0}
 if(t-smokeT<1800&&Math.random()<dt*30){const m=cam.localToWorld(gunRoot.localToWorld(_v.set(0,0,g.muz)));dust.add(m.x,m.y,m.z,rnd(-.03,.03),rnd(.12,.3),rnd(-.03,.03),.03,rnd(1,1.6),.75,.75,.75,.12*(1-(t-smokeT)/1800),0,.3,.06)}
 vmSun.position.copy(sunDir).applyQuaternion(camQi).multiplyScalar(2).add(vmSun.target.position);vmSun.target.updateMatrixWorld();
 // aim and reticle (reticle lives in viewmodel scene at the main camera's aim pixel)
 const ay=view.yaw+sway.y*D2R,ap=view.pitch+sway.p*D2R,aim=_n.set(-Math.sin(ay)*Math.cos(ap),Math.sin(ap),-Math.cos(ay)*Math.cos(ap));
 if(S.mode==='track')trkTick(t,dt,aim);
 if(g.glass){
  const dc=_v.copy(aim).applyQuaternion(camQi).multiplyScalar(10).applyMatrix4(cam.projectionMatrix);
  const pv=_v2.set(dc.x,dc.y,.5).applyMatrix4(vmCam.projectionMatrixInverse).normalize().multiplyScalar(15);
  reticle.position.copy(pv);reticle.quaternion.identity();reticle.material.map=g.ret==='s'?T.reticleS:T.reticle;
  const rs=2*15*Math.tan(vmCam.fov/2*D2R)*Math.tan(1.5*D2R)/Math.tan(S.fov/2*D2R)*(1+ae*.3);reticle.scale.set(rs*(g.ret==='s'?.6:1),rs*(g.ret==='s'?.6:1),1);reticle.visible=true;
 }else reticle.visible=false;
 {const sc=S.sight==='8x'&&ae>.85;gunRoot.visible=!sc;if(sc!==scopeOn){scopeOn=sc;$('scope').hidden=!sc}}
 if(S.laser){ray.set(cam.position,aim);ray.far=600;const h=ray.intersectObjects(ACT(),false)[0];let p=h?h.point:null;if(!p&&aim.y<0)p=cam.position.clone().addScaledVector(aim,-cam.position.y/aim.y);if(p){laserDot.visible=true;laserDot.position.copy(p).addScaledVector(aim,-.02);laserDot.quaternion.copy(cam.quaternion);laserDot.scale.setScalar(.05+cam.position.distanceTo(p)*.004)}else laserDot.visible=false}else laserDot.visible=false;
 const db=renderer.getDrawingBufferSize(_v2);sparks.mat.uniforms.scale.value=dust.mat.uniforms.scale.value=db.y/(2*Math.tan(cam.fov/2*D2R));
 grassU.value=clock;
 // HUD
 const md=mods(),cone=(w.cone+bloomV)*md.cone,gpx=Math.tan(cone*D2R)/Math.tan(cam.fov/2*D2R)*VH/2;
 const xh=$('xh');xh.hidden=ae>.4;xh.style.setProperty('--g',(4+gpx).toFixed(1)+'px');
 $('c-bl').style.width=clamp(cone/2.5*100,3,100)+'%';
 const cst=$('c-st');cst.textContent=crouch?'Сидя':'Стоя';cst.className=crouch?'on':'';
 const cmv=$('c-mv');cmv.textContent=moving?'Движение':'Стоит';cmv.className=moving?'on':'';
 const cad=$('c-ads');cad.textContent=ae>.5?'Прицел':'От бедра';cad.className=ae>.5?'on':'';
 {const sd=series?series.dmg:0,tb=$('t-bar');$('t-dmg').textContent=Math.round(sd);tb.style.width=clamp(sd,0,100)+'%';tb.classList.toggle('full',sd>=100);
  $('t-k').textContent=series?series.frags:0;$('t-ttk').textContent=series&&series.ttk?'TTK '+Math.round(series.ttk)+' мс':'TTK —'}
 updPops(t);
 {const sh=S.ghost&&S.mode!=='track'&&burstIdx>0&&(trig||t-lastShot<350);if(sh){const cp=Math.cos(gh.p),v=_v.set(-Math.sin(gh.y)*cp,Math.sin(gh.p),-Math.cos(gh.y)*cp).multiplyScalar(10).add(cam.position).project(cam);GHOST.style.transform='translate('+((v.x*.5+.5)*VW).toFixed(1)+'px,'+((-v.y*.5+.5)*VH).toFixed(1)+'px)'}if(GHOST.hidden===sh)GHOST.hidden=!sh}
 if(t-uiT>200){uiT=t;msg();drawHint();
  const ca=$('c-acc');if(S.mode==='track')ca.textContent='На шаре '+(TRK.tot?Math.round(TRK.on/TRK.tot*100)+'%':'—');else if(sess&&sess.shots.length){const n=sess.shots.length,h=sess.shots.filter(q=>q.z!=='m').length;ca.textContent='Точность '+Math.round(h/n*100)+'% · '+h+'/'+n}else if(lastSess&&lastSess.shots.length){const n=lastSess.shots.length,h=lastSess.shots.filter(q=>q.z!=='m').length;ca.textContent='Точность '+Math.round(h/n*100)+'%'}else ca.textContent='Точность —'}
 if(S.mode==='track'||S.drill==='react'||S.bot&&Math.abs(bot.v)>.05||Math.abs(dummy.fl.x)+Math.abs(dummy.fl.z)+Math.abs(dummy.fl.vx)+Math.abs(dummy.fl.vz)>.004)sun.shadow.needsUpdate=true;
 composer.render(dt);perfTick(t);
 requestAnimationFrame(frame);
}

/* ---------- boot ---------- */
rebuildGun();ammo=W_().mag;kitSync();applyWorld();setMode(window.__mode||S.mode,true);placeTargets();drillReset();aimReset();applyGfx();syncAll();renderProg();new ResizeObserver(()=>renderProg()).observe($('pg'));hud();msg();renderHist();edDraw();edStatus();drawChart(null);best();drawHint();
setLoad('Компилирую шейдеры…');await tick();
try{renderer.compile(scene,cam);renderer.compile(vmScene,vmCam)}catch(e){}
$("load").hidden=true;
if(matchMedia('(pointer: coarse)').matches&&!matchMedia('(pointer: fine)').matches){$('ov').hidden=false;$('ov').textContent='Для тренажёра нужны мышь и клавиатура: открой страницу на компьютере'}
requestAnimationFrame(frame);
