// Renders every sound to WAV and prints its character: node tools/sound-check.mjs [out dir]
// centroid = brightness in Hz, early = first 12 ms, d20 = ms until the level falls by 20 dB
import fs from 'fs';import path from 'path';
const src=fs.readFileSync(new URL('../src/synth.js',import.meta.url),'utf8');
const {SR,SHOT,PLACE,synthShot,synthIR,synthHit,synthClick}=new Function(src+';return{SR,SHOT,PLACE,synthShot,synthIR,synthHit,synthClick}')();
const dir=process.argv[2];if(dir)fs.mkdirSync(dir,{recursive:true});
function wav(name,ch){if(!dir)return;const n=ch[0].length,c=ch.length,b=Buffer.alloc(44+n*c*2);b.write('RIFF');b.writeUInt32LE(36+n*c*2,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16);b.writeUInt16LE(1,20);b.writeUInt16LE(c,22);b.writeUInt32LE(SR,24);b.writeUInt32LE(SR*c*2,28);b.writeUInt16LE(c*2,32);b.writeUInt16LE(16,34);b.write('data',36);b.writeUInt32LE(n*c*2,40);
 for(let i=0;i<n;i++)for(let k=0;k<c;k++)b.writeInt16LE(Math.max(-1,Math.min(1,ch[k][i]))*32767|0,44+(i*c+k)*2);fs.writeFileSync(path.join(dir,name+'.wav'),b)}
function spec(x,a,len){const N=1024,out=new Float64Array(N/2);let cnt=0;for(let s=a;s<a+len&&s<x.length;s+=N/2){for(let k=1;k<N/2;k++){let re=0,im=0;for(let i=0;i<N;i+=1){const v=(x[s+i]||0)*(s===a?1:.5-.5*Math.cos(2*Math.PI*i/N));re+=v*Math.cos(2*Math.PI*k*i/N);im-=v*Math.sin(2*Math.PI*k*i/N)}out[k]+=re*re+im*im}cnt++}return out}
function info(x){const hz=SR/1024,cen=s=>{let a=0,b=0;s.forEach((v,k)=>{a+=v*k*hz;b+=v});return Math.round(a/b)},band=(s,l,h)=>{let a=0,b=0;s.forEach((v,k)=>{b+=v;if(k*hz>=l&&k*hz<h)a+=v});return Math.round(a/b*100)};
 const e=spec(x,0,600),f=spec(x,0,SR*.12|0);let pk=0,w=SR*.004|0,env=[];for(let i=0;i+w<x.length;i+=w){let s=0;for(let j=0;j<w;j++)s+=x[i+j]**2;env.push(Math.sqrt(s/w));}pk=Math.max(...env);
 const last=env.reduce((m,v,i)=>v>pk*.1?i:m,0);return{early:cen(e),centroid:cen(f),'<150':band(f,0,150),'150-600':band(f,150,600),'600-2.5k':band(f,600,2500),'>2.5k':band(f,2500,24000),d20:last*4,rms120:+Math.sqrt(x.subarray(0,SR*.12).reduce((a,v)=>a+v*v,0)/(SR*.12)).toFixed(3),peak:+x.reduce((a,v)=>Math.max(a,Math.abs(v)),0).toFixed(2),nan:x.some(Number.isNaN)}}
const T={};
for(const k in SHOT){const t0=performance.now(),s=synthShot(SHOT[k],1);const ms=performance.now()-t0;T[k]={...info(s[0]),ms:Math.round(ms)};wav(k,s)}
for(const k of ['ak','mp5']){const s=synthShot(SHOT[k],1,true);T[k+' sil']=info(s[0]);wav(k+'-sil',s)}
for(const h of [0,1]){const s=synthHit(!!h,1);T[h?'head':'body']=info(s);wav(h?'head':'body',[s])}
{const s=synthClick(1);T.click=info(s);wav('click',[s])}
console.table(T);
const P={};for(const k in PLACE){const t0=performance.now(),ir=synthIR(PLACE[k]);const x=ir[0];let e=0,E=x.reduce((a,v)=>a+v*v,0),t60=0,t20=0,e50=0;for(let i=0;i<x.length;i++){e+=x[i]*x[i];if(i<SR*.05)e50=e;if(e<E*.99)t20=i;if(e<E*.999)t60=i}
 P[k]={ms:Math.round(performance.now()-t0),t20:Math.round(t20/SR*1000),t30:Math.round(t60/SR*1000),'first50ms%':Math.round(e50/E*100),centroid:info(x).centroid};
 if(dir){const s=synthShot(SHOT.ak,2),n=x.length+s[0].length,out=[0,1].map(c=>{const o=new Float32Array(n);s[c].forEach((v,i)=>o[i]+=v*.6);for(let i=0;i<s[c].length;i+=1){const v=(s[0][i]+s[1][i])*.3;if(Math.abs(v)<.002)continue;const h=ir[c];for(let j=0;j<h.length;j+=1)o[i+j]+=v*h[j]}return o});if(k==='monument'||k==='desert'||k==='forest')wav('ak-'+k,out)}}
console.table(P);
