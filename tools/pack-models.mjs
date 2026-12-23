// Shrinks models/*.glb in place (KHR_mesh_quantization: 16-bit positions and UVs, 8-bit normals and colours)
// and writes models/<name>.js with the same bytes in base64: the page's CSP forbids fetch, but allows its own scripts.
//   node tools/pack-models.mjs
import fs from 'fs';import path from 'path';
const dir=new URL('../models/',import.meta.url);
const kb=n=>Math.round(n/1024)+' KB';
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.glb')).sort()){
 const u=new URL(f,dir);let raw=fs.readFileSync(u);const was=raw.length,jl=raw.readUInt32LE(12),J=JSON.parse(raw.toString('utf8',20,20+jl)),bin=raw.subarray(20+jl+8);
 if(!(J.extensionsUsed||[]).includes('KHR_mesh_quantization')){
  const CT={5126:[4,(b,o)=>b.readFloatLE(o)],5123:[2,(b,o)=>b.readUInt16LE(o)/65535],5121:[1,(b,o)=>b[o]/255]},N={SCALAR:1,VEC2:2,VEC3:3,VEC4:4};
  const get=i=>{const a=J.accessors[i],v=J.bufferViews[a.bufferView],[s,rd]=CT[a.componentType],n=N[a.type],st=v.byteStride||s*n,o0=(v.byteOffset||0)+(a.byteOffset||0),o=new Float64Array(a.count*n);
   for(let k=0;k<a.count;k++)for(let c=0;c<n;c++)o[k*n+c]=rd(bin,o0+k*st+c*s);return o};
  const chunks=[],acc=[],views=[];let at=0;const push=(buf,target,stride)=>{const pad=(4-buf.length%4)%4;views.push({buffer:0,byteOffset:at,byteLength:buf.length,target,...(stride?{byteStride:stride}:{})});chunks.push(buf,Buffer.alloc(pad));at+=buf.length+pad;return views.length-1};
  J.meshes.forEach((m,mi)=>{if(m.primitives.length!==1)throw new Error(f+': one primitive per mesh expected');const p=m.primitives[0],A=p.attributes,P=get(A.POSITION),Nn=get(A.NORMAL),T=get(A.TEXCOORD_0),C=get(A.COLOR_0),cn=N[J.accessors[A.COLOR_0].type],n=P.length/3;
   const lo=[0,1,2].map(c=>{let v=1e9;for(let i=c;i<P.length;i+=3)v=Math.min(v,P[i]);return v}),hi=[0,1,2].map(c=>{let v=-1e9;for(let i=c;i<P.length;i+=3)v=Math.max(v,P[i]);return v}),ce=lo.map((v,c)=>(v+hi[c])/2),sc=Math.max(...lo.map((v,c)=>(hi[c]-v)/2))||1;
   const b=Buffer.alloc(n*20),mn=[9e9,9e9,9e9],mx=[-9e9,-9e9,-9e9];
   for(let i=0;i<n;i++){const o=i*20;for(let c=0;c<3;c++){const q=Math.round((P[i*3+c]-ce[c])/sc*32767);b.writeInt16LE(q,o+c*2);mn[c]=Math.min(mn[c],q);mx[c]=Math.max(mx[c],q);b.writeInt8(Math.round(Math.max(-1,Math.min(1,Nn[i*3+c]))*127),o+8+c)}
    for(let c=0;c<2;c++)b.writeUInt16LE(Math.round(Math.max(0,Math.min(1,T[i*2+c]))*65535),o+12+c*2);for(let c=0;c<4;c++)b[o+16+c]=c<cn?Math.round(C[i*cn+c]*255):255}
   // vertices that became identical after rounding are stored once
   const key=new Map(),re=new Uint32Array(n),keep=[];for(let i=0;i<n;i++){const k=b.toString('latin1',i*20,i*20+20);if(!key.has(k)){key.set(k,keep.length);keep.push(i)}re[i]=key.get(k)}
   const un=keep.length,ub=Buffer.alloc(un*20);keep.forEach((i,j)=>b.copy(ub,j*20,i*20,i*20+20));
   const vb=push(ub,34962,20),ia=J.accessors[p.indices],iv=J.bufferViews[ia.bufferView],io=(iv.byteOffset||0)+(ia.byteOffset||0),big=un>65535,ib=Buffer.alloc(ia.count*(big?4:2));
   for(let k=0;k<ia.count;k++){const v=re[ia.componentType===5125?bin.readUInt32LE(io+k*4):ia.componentType===5123?bin.readUInt16LE(io+k*2):bin[io+k]];big?ib.writeUInt32LE(v,k*4):ib.writeUInt16LE(v,k*2)}
   const add=x=>acc.push(x)-1;
   p.attributes={POSITION:add({bufferView:vb,componentType:5122,normalized:true,count:un,type:'VEC3',min:mn,max:mx}),NORMAL:add({bufferView:vb,byteOffset:8,componentType:5120,normalized:true,count:un,type:'VEC3'}),
    TEXCOORD_0:add({bufferView:vb,byteOffset:12,componentType:5123,normalized:true,count:un,type:'VEC2'}),COLOR_0:add({bufferView:vb,byteOffset:16,componentType:5121,normalized:true,count:un,type:'VEC4'})};
   p.indices=add({bufferView:push(ib,34963),componentType:big?5125:5123,count:ia.count,type:'SCALAR'});
   for(const nd of J.nodes)if(nd.mesh===mi){if(nd.translation||nd.rotation||nd.scale||nd.matrix)throw new Error(f+': mesh node must have no transform');nd.translation=ce;nd.scale=[sc,sc,sc]}});
  J.accessors=acc;J.bufferViews=views;J.buffers=[{byteLength:at}];for(const k of ['extensionsUsed','extensionsRequired'])J[k]=[...(J[k]||[]),'KHR_mesh_quantization'];
  let js=Buffer.from(JSON.stringify(J));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);const B=Buffer.concat(chunks),h=Buffer.alloc(20),bh=Buffer.alloc(8);
  h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+B.length,8);h.writeUInt32LE(js.length,12);h.write('JSON',16);bh.writeUInt32LE(B.length);bh.write('BIN\0',4);
  raw=Buffer.concat([h,js,bh,B]);fs.writeFileSync(u,raw)}
 fs.writeFileSync(new URL(f.replace('.glb','.js'),dir),'export default "'+raw.toString('base64')+'";\n');
 const tr=J.meshes.reduce((a,m)=>a+J.accessors[m.primitives[0].indices].count/3,0);console.log(f.padEnd(12),tr+' tris, '+J.meshes.length+' meshes, '+(was===raw.length?'':kb(was)+' -> ')+kb(raw.length))}
