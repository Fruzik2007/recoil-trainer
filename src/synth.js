/* ---------- gunfire synthesis ----------
   Pure functions: numbers in, Float32Array out. No WebAudio here, so shots can be rendered ahead of time
   and checked from node (tools/sound-check.mjs). tools/build.mjs puts this file in front of game.js. */
const SR=48000;
function srng(seed){let s=(seed*2654435761)>>>0||1;return()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}}
const lpK=f=>1-Math.exp(-2*Math.PI*Math.min(f,SR*.45)/SR);
// ringing body driven by a burst of noise: a dull knock at low q, a metallic clack at high q
function reson(out,at,f,dec,g,R,burst=.0006){const i0=Math.max(0,Math.round(at*SR)),r=Math.exp(-1/(dec*SR)),c=2*r*Math.cos(2*Math.PI*f/SR),nb=Math.max(2,burst*SR|0),n=Math.min(out.length-i0,dec*7*SR|0);
 const k=g*Math.min(1,2*Math.PI*f/SR)*1.6/Math.sqrt(nb/24);let a=0,b=0;
 for(let i=0;i<n;i++){const x=i<nb?(R()*2-1)*(1-i/nb):0,y=x+c*a-r*r*b;b=a;a=y;out[i0+i]+=y*k}}
// steel on steel: a handful of unrelated partials that die within a few milliseconds, plus the contact click
const PART=[1,1.52,2.17,2.94,4.1];
function metal(out,at,f,g,dec,R){
 for(let j=0;j<PART.length;j++)if(f*PART[j]<15000)reson(out,at,f*PART[j]*(.97+R()*.06),dec/(1+j*.55),g*[1,.8,.75,.5,.35][j],R);
 const i0=Math.max(0,Math.round(at*SR)),n=SR*.004|0;let lp=0;for(let i=0;i<n&&i0+i<out.length;i++){const x=R()*2-1;lp+=(x-lp)*.35;out[i0+i]+=(x-lp)*g*.5*Math.exp(-i/(SR*.0007))}}
/* One recipe per gun.
   pw: length of the muzzle pressure pulse, ms (bigger bore, longer pulse); pg: its level
   crk: supersonic crack level (rifles); body: noise blast, filter falls f0→f1 with time constant fd;
   a1/t1 fast part, a2/t2 slow part of the blast; sub: [from Hz, to Hz, length s, level] gas thump;
   fm: [Hz, decay s, level] resonances of barrel and receiver; mech: [delay ms, Hz, level, decay ms] action parts;
   cst: low-mid slam [level, decay s, centre Hz]; hp: low cut; drv: saturation; len: seconds; vol; wet: how much goes to the echo */
const SHOT={
 ak:      {pw:.62,pg:1,  crk:.75,f0:7200, f1:420,fd:.028,a1:1,  t1:.016,a2:.42,t2:.085,cst:[1,.045,330],sub:[128,46,.15,1.05],fm:[[410,.03,.55],[980,.016,.5],[2150,.009,.45]],mech:[[7,1150,.5,13],[41,820,.46,16],[47,2300,.2,7]],hp:35, drv:2.6,len:.62,vol:1,   wet:1},
 lr:      {pw:.42,pg:.9, crk:1,  f0:10500,f1:900,fd:.018,a1:1,  t1:.011,a2:.28,t2:.055,cst:[.75,.026,470],sub:[165,66,.09,.62], fm:[[760,.014,.4],[1900,.01,.5],[3600,.006,.45]],mech:[[6,2400,.24,8],[34,1900,.24,9]],hp:70, drv:2,  len:.46,vol:.96,wet:.8},
 mp5:     {pw:.36,pg:.6, crk:.12,f0:5200, f1:820,fd:.012,a1:1,  t1:.009,a2:.2, t2:.036,cst:[.8,.02,430],sub:[190,88,.06,.55], fm:[[620,.011,.6],[1350,.009,.6],[2600,.005,.3]],mech:[[4,2700,.42,7],[27,1750,.34,9]],hp:95, drv:1.7,len:.3, vol:.92,wet:.5},
 m249:    {pw:.6, pg:1,  crk:.7, f0:6800, f1:340,fd:.034,a1:1,  t1:.018,a2:.5, t2:.1,  cst:[1.1,.055,270],sub:[112,38,.2,1.2],  fm:[[300,.04,.6],[830,.02,.5],[1700,.01,.4]],mech:[[7,980,.4,15],[30,3300,.14,5],[44,3900,.13,5],[59,3500,.12,5]],hp:30,drv:2.8,len:.7,vol:1,wet:1.1},
 thompson:{pw:.8, pg:.85,crk:0,  f0:3600, f1:360,fd:.022,a1:1,  t1:.014,a2:.34,t2:.07, cst:[1,.036,290],sub:[122,48,.13,1.05],fm:[[260,.03,.7],[640,.018,.6],[1250,.009,.3]],mech:[[0,900,.36,15],[36,1300,.26,11]],hp:35,drv:2.2,len:.48,vol:.95,wet:.65},
 smg:     {pw:.34,pg:.55,crk:.05,f0:6800, f1:1300,fd:.01,a1:1,  t1:.007,a2:.16,t2:.03, cst:[.6,.014,620],sub:[215,105,.045,.4],fm:[[1150,.008,.5],[2350,.006,.6],[4100,.004,.3]],mech:[[0,1700,.44,9],[25,2200,.28,8]],hp:140,drv:1.8,len:.26,vol:.92,wet:.42},
 sar:     {pw:.6, pg:1.1,crk:1.1,f0:9000, f1:460,fd:.03, a1:1,  t1:.015,a2:.4, t2:.095,cst:[.95,.042,360],sub:[135,44,.16,.95], fm:[[520,.026,.45],[1500,.012,.5],[3100,.007,.5]],mech:[[9,1450,.36,12],[52,1050,.36,14]],hp:40, drv:2.3,len:.62,vol:1,wet:1.1},
 p2:      {pw:.38,pg:.8, crk:.3, f0:9500, f1:1050,fd:.011,a1:1, t1:.008,a2:.18,t2:.036,cst:[.75,.017,560],sub:[200,86,.06,.5],  fm:[[900,.01,.4],[2700,.007,.6],[4800,.004,.35]],mech:[[7,3000,.36,8],[33,2500,.32,8]],hp:110,drv:1.8,len:.3,vol:.94,wet:.55},
};
// one shot, two channels: the hit itself is shared, the hiss of the blast differs left and right
function synthShot(p,seed,sil){
 const R=srng(seed+11),n=(sil?.32:p.len)*SR|0,v=1+(R()-.5)*.07,mid=new Float32Array(n),act=new Float32Array(n),ch=[new Float32Array(n),new Float32Array(n)];
 const tp=p.pw*(sil?2.6:1)*1e-3*SR,pg=p.pg*(sil?.3:1);
 // pressure pulse (Friedlander wave): steep front, then suction
 for(let i=0;i<Math.min(n,tp*9);i++){const x=i/tp;mid[i]+=1.5*pg*(1-x)*Math.exp(-1.15*x)*Math.min(1,(i+1)/(sil?14:2))}
 // ground bounce of the same pulse, softer and a little later
 {const d=.0052*SR|0;for(let i=0;i<Math.min(n-d,tp*12);i++){const x=i/(tp*1.7);mid[i+d]+=.42*pg*(1-x)*Math.exp(-1.1*x)*Math.min(1,i/9)}}
 // gas thump
 {const [f0,f1,d,g]=p.sub;let ph=0;for(let i=0;i<n;i++){const t=i/SR,f=(f1+(f0-f1)*Math.exp(-t/(d*.28)))*v;ph+=2*Math.PI*f/SR;const e=Math.min(1,t/.0012)*Math.exp(-t/(d*.42));if(e<1e-4&&t>d)break;mid[i]+=Math.sin(ph)*e*g*(sil?.75:1.05)}}
 for(const [f,d,g] of p.fm)if(!sil||f<900)reson(mid,.0002,f*v,d,g*(sil?.25:.45),R,.0035);
 // blast noise: falling three-pole filter; pink-ish source
 for(let c=0;c<2;c++){const N=srng(seed*7+c+3),o=ch[c];let a=0,b=0,d=0,q=0,hs=0,c1=0,c2=0,c3=0;const kc=lpK(sil?420:p.cst[2]*1.5),kh=lpK(sil?110:p.cst[2]*.45),cg=p.cst[0]*(sil?.8:1),ct=p.cst[1];const f0=(sil?1500:p.f0)*v,f1=sil?260:p.f1,fd=sil?.02:p.fd,t1=sil?.02:p.t1,t2=sil?.045:p.t2,a1=sil?.5:p.a1,a2=sil?.16:p.a2;let k=lpK(f0);
  for(let i=0;i<n;i++){const t=i/SR;if(!(i&15))k=lpK(f1+(f0-f1)*Math.exp(-t/fd));
   const w=N()*2-1;q+=(w-q)*.16;const x=w*.55+q*1.5;a+=(x-a)*k;b+=(a-b)*k;d+=(b-d)*Math.min(1,k*1.6);
   const e=Math.min(1,t/.0005)*(a1*Math.exp(-t/t1)+a2*Math.exp(-t/t2));o[i]+=d*e*1.7;
   // chest: the low-mid slam between the thump and the crack
   c1+=(w-c1)*kc;c2+=(c1-c2)*kc;c3+=(c2-c3)*kh;o[i]+=(c2-c3)*cg*9*Math.min(1,t/.0008)*Math.exp(-t/ct);
   // crack: a few milliseconds of bright noise on top
   if(!sil&&t<.03){hs+=(w-hs)*.42;o[i]+=(w-hs)*p.crk*.95*Math.exp(-t/.0034)}
   // suppressor: gas hiss leaving the can
   if(sil&&t<.12){hs+=(w-hs)*.3;o[i]+=(w-hs)*.035*Math.min(1,t/.004)*Math.exp(-t/.022)}}}
 // action: heard as clearly as ever through a suppressor
 for(const [ms,f,g,d] of p.mech)metal(act,(ms*(1+(R()-.5)*.1)+.6)*1e-3,f*v,g*(sil?.3:.42),d*1e-3,R);
 // saturate the blast, keep the steel clean, cut the rumble below hp, fade out
 const D=sil?1.1:p.drv,kd=1/Math.tanh(D),hk=lpK(p.hp);let pk=0;
 for(let c=0;c<2;c++){const o=ch[c];let l=0;for(let i=0;i<n;i++){let x=Math.tanh((mid[i]*.62+o[i]*.62)*D)*kd*.86+act[i];l+=(x-l)*hk;x-=l;const e=n-i;if(e<2400)x*=e/2400;o[i]=x;pk=Math.max(pk,Math.abs(x))}}
 const g=(sil?.5:.97)*p.vol/pk;for(const o of ch)for(let i=0;i<n;i++)o[i]*=g;
 return ch}
/* Echo of the place. er: single reflections [ms, level, lowpass Hz, smear ms]; bands: diffuse tail [low Hz, high Hz, RT60 s, level];
   den: how grainy the tail is (1 smooth, below 1 separate scatterers); pre: ms of silence before the tail; wet: overall level */
const PLACE={
 summer:  {len:1.5,pre:26,wet:.62,den:.35,er:[[21,.3,3000,3],[96,.34,1500,12],[210,.2,900,26]],bands:[[60,500,1.25,.75],[500,2400,.8,.5],[2400,7000,.35,.14]]},
 winter:  {len:1.1,pre:22,wet:.42,den:.3, er:[[19,.18,1500,4],[120,.2,800,20]],bands:[[60,420,.95,.8],[420,1700,.5,.32]]},
 desert:  {len:2.6,pre:60,wet:.6, den:.12,er:[[150,.38,1800,14],[330,.28,1100,30],[610,.17,700,55],[980,.1,450,90]],bands:[[50,380,2.3,.62],[380,1500,1.3,.24]]},
 monument:{len:2.6,pre:7, wet:1.05,den:1, er:[[9,.62,5200,.6],[17,.55,4800,.8],[28,.5,4300,1],[43,.42,3800,1.4],[67,.36,3200,2],[104,.28,2700,3]],bands:[[70,500,2.3,1],[500,2600,1.9,.8],[2600,7000,.9,.22]]},
 forest:  {len:.9, pre:9, wet:.46,den:.16,er:[[13,.22,2200,3],[24,.2,1700,5],[39,.18,1300,7],[62,.14,1000,10]],bands:[[60,450,.7,.85],[450,1700,.42,.45],[1700,4200,.16,.1]]},
 beach:   {len:2,  pre:48,wet:.46,den:.14,er:[[170,.26,1300,24],[420,.16,800,50]],bands:[[50,400,1.7,.66],[400,1600,.8,.22]]},
 grid:    {len:1.1,pre:5, wet:.6, den:1,  er:[[8,.42,5000,.8],[15,.36,4500,1],[26,.3,3800,1.6]],bands:[[80,500,.9,.7],[500,2600,.75,.6],[2600,8000,.4,.22]]},
 studio:  {len:.6, pre:4, wet:.45,den:1,  er:[[6,.4,6000,.6],[11,.34,5000,.8],[19,.26,4200,1.2]],bands:[[90,600,.42,.7],[600,3000,.36,.55],[3000,9000,.22,.25]]},
 open:    {len:1.9,pre:40,wet:.52,den:.15,er:[[130,.3,1500,16],[290,.2,950,34]],bands:[[50,420,1.6,.7],[420,1700,.9,.28]]},
};
function synthIR(p,seed=1){const n=p.len*SR|0,out=[new Float32Array(n),new Float32Array(n)];
 for(let c=0;c<2;c++){const R=srng(seed*31+c*7+5),o=out[c],pre=p.pre*1e-3*SR|0;
  for(const [lo,hi,rt,g] of p.bands){const kh=lpK(hi),kl=lpK(lo),dc=Math.exp(-6.91/(rt*SR)),amp=g/Math.sqrt(hi-lo)*30;let a=0,b=0,l=0,e=1,gr=1,gt=0;
   for(let i=pre;i<n;i++){if(p.den<1&&i>=gt){gr=R()<p.den?1.7:.45;gt=i+(.002+R()*.02)*SR}
    a+=(((R()*2-1)*gr)-a)*kh;b+=(a-b)*kh;l+=(b-l)*kl;o[i]+=(b-l)*e*amp*Math.min(1,(i-pre)/(SR*.006));e*=dc}}
  // single reflections: short smeared noise bursts, darker with distance, uneven between the ears
  for(const [ms,g,f,sm] of p.er){const i0=ms*(1+(R()-.5)*.09)*1e-3*SR|0,m=Math.max(4,sm*1e-3*SR|0),k=lpK(f),gg=g*(.75+R()*.5)*14/Math.sqrt(m)/Math.sqrt(k);let a=0,b=0;
   for(let i=0;i<m*3&&i0+i<n;i++){a+=((i<m?R()*2-1:0)*Math.min(1,i/3+.3)-a)*k;b+=(a-b)*k;o[i0+i]+=b*gg}}}
 let s=0;for(const o of out)for(let i=0;i<n;i++){const e=n-i;if(e<4800)o[i]*=e/4800;s+=o[i]*o[i]}
 const g=p.wet/Math.sqrt(s/2);for(const o of out)for(let i=0;i<n;i++)o[i]*=g;return out}
// head: helmet knock, then a run of small dry cracks over a wet thud; body: a short dull slap
function synthHit(head,seed){const R=srng(seed+77),n=(head?.24:.09)*SR|0,o=new Float32Array(n);
 if(head){metal(o,.0005,1500,.5,.01,R);
  let at=.001;for(let j=0;j<13;j++){reson(o,at,700+R()*2300,.0016+R()*.0035,(1-j/16)*(.75+R()*.6),R,.0012);at+=.0022+R()*(.004+j*.0006)}
  let ph=0,a=0,b=0;for(let i=0;i<n;i++){const t=i/SR;ph+=2*Math.PI*(62+130*Math.exp(-t/.014))/SR;const x=R()*2-1,k=lpK(500+2600*Math.exp(-t/.02));a+=(x-a)*k;b+=(a-b)*k;o[i]+=Math.sin(ph)*Math.exp(-t/.034)*.95+b*Math.exp(-t/.03)*1.5}
 }else{reson(o,.0002,330,.007,.9,R,.002);reson(o,.0002,1450,.0025,.7,R,.001);let a=0,ph=0;for(let i=0;i<n;i++){const t=i/SR;ph+=2*Math.PI*(95+120*Math.exp(-t/.008))/SR;a+=((R()*2-1)-a)*lpK(1900);o[i]+=Math.sin(ph)*Math.exp(-t/.014)*.8+a*Math.exp(-t/.009)*.9}}
 let pk=0;const D=head?2.6:1.5;for(let i=0;i<n;i++){o[i]=Math.tanh(o[i]*D);const e=n-i;if(e<480)o[i]*=e/480;pk=Math.max(pk,Math.abs(o[i]))}
 for(let i=0;i<n;i++)o[i]*=.95/pk;return o}
// one steel click for reloading, played back at different speeds for different parts
function synthClick(seed){const R=srng(seed+5),o=new Float32Array(.12*SR|0);metal(o,.0002,1500,1,.013,R);reson(o,.0002,420,.012,.8,R,.002);
 let pk=0;for(let i=0;i<o.length;i++){const e=o.length-i;if(e<480)o[i]*=e/480;pk=Math.max(pk,Math.abs(o[i]))}for(let i=0;i<o.length;i++)o[i]/=pk;return o}
