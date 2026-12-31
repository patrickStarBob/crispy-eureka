// Scientific diagrams rendered in engine: double-slit, Bohr atom, spacetime curvature
import {writeFileSync} from 'fs';
import * as engine from '../src/engine';
async function save(name:string,scene:any){
 const frames=engine.renderFrames(scene);
 writeFileSync(new URL(`./${name}.apng`,import.meta.url),Buffer.from(await engine.encodeAPNG(frames,24)));
 writeFileSync(new URL(`./${name}.png`,import.meta.url),Buffer.from(await engine.encodePNG(engine.renderScene(scene,2.5))));
 console.log(name,'nodes',scene.nodes.length);
}
// 1 Double-slit interference: wavefront arcs through two slits, fringe pattern screen
{
 const nodes:any[]=[],tracks:any[]=[];
 nodes.push({id:'bg',shape:{type:'rect',w:1400,h:800,paint:{type:'linear',x0:0,y0:-360,x1:0,y1:360,stops:[{t:0,color:'#0a1428'},{t:1,color:'#16284a'}]}},x:0,y:0,z:100});
 nodes.push({id:'source',shape:{type:'circle',r:16,paint:{type:'radial',cx:0,cy:0,r:24,stops:[{t:0,color:'#ffffff'},{t:1,color:'#ffd93d'}]}},x:-420,y:0,z:60});
 for(let i=0;i<9;i++){const r=40+i*38,pts:any[]=[];
  for(let k=0;k<=28;k++){const a=-1.05+k*(2.1/28);pts.push([Math.cos(a)*r,Math.sin(a)*r]);}
  nodes.push({id:'waveL'+i,shape:{type:'line',points:pts,width:3,paint:'#7ee8fa'},x:-420,y:0,z:70,opacity:0.75-i*0.06});
  tracks.push({target:'waveL'+i,property:'scale',keys:[{t:0,v:0.25+i*0.09},{t:4,v:1.05+i*0.09,ease:'linear'}]});
  tracks.push({target:'waveL'+i,property:'opacity',keys:[{t:0,v:0.8-i*0.06},{t:4,v:0.25,ease:'linear'}]});}
 // barrier with two slits
 nodes.push({id:'barrierT',shape:{type:'rect',w:18,h:250,paint:'#c8d4e4'},x:-90,y:-205,z:55});
 nodes.push({id:'barrierM',shape:{type:'rect',w:18,h:92,paint:'#c8d4e4'},x:-90,y:0,z:55});
 nodes.push({id:'barrierB',shape:{type:'rect',w:18,h:250,paint:'#c8d4e4'},x:-90,y:205,z:55});
 for(const sy of[-72,72])for(let i=0;i<8;i++){const r=34+i*52,pts:any[]=[];
  for(let k=0;k<=30;k++){const a=-1.15+k*(2.3/30);pts.push([Math.cos(a)*r,Math.sin(a)*r]);}
  nodes.push({id:`wave${sy}-${i}`,shape:{type:'line',points:pts,width:2.8,paint:sy<0?'#8ad0ff':'#ffb0d8'},x:-82,y:sy,z:68,opacity:0.7-i*0.07});
  tracks.push({target:`wave${sy}-${i}`,property:'scale',keys:[{t:0,v:0.08},{t:1.1,v:0.1,ease:'linear'},{t:4,v:0.72+i*0.11,ease:'linear'}]}); tracks.push({target:`wave${sy}-${i}`,property:'opacity',keys:[{t:0,v:0},{t:1.1,v:0,ease:'linear'},{t:1.7,v:0.92-i*0.08,ease:'linear'},{t:4,v:0.55,ease:'linear'}]});}
 // screen fringe pattern: bright bands cos^2
 nodes.push({id:'screen',shape:{type:'rect',w:26,h:620,paint:'#101c34'},x:430,y:0,z:55});
 for(let i=0;i<90;i++){const y=-300+i*(600/89),bright=Math.pow(Math.cos(y/300*Math.PI*7),2);
  nodes.push({id:'fringe'+i,shape:{type:'rect',w:22,h:7,paint:bright>0.55?'#fff3a8':bright>0.25?'#7ee8fa':'#24365e'},x:430,y,z:54,opacity:0.08}); tracks.push({target:'fringe'+i,property:'opacity',keys:[{t:0,v:0.08},{t:2.8,v:0.1,ease:'linear'},{t:3.8,v:0.35+bright*0.65,ease:'easeInOut'}]});}
 const scene:any={width:960,height:640,fps:24,duration:4,background:'#0a1428',camera:{x:0,y:0,z:0,focal:640},nodes,tracks,post:{glow:0.38,vignette:0.4,grain:2,warm:0.02}};
 await save('double-slit',scene);
}
// 2 Bohr atom: nucleus, tilted elliptical orbits, electrons moving
{
 const nodes:any[]=[],tracks:any[]=[];
 nodes.push({id:'bg',shape:{type:'rect',w:1200,h:900,paint:{type:'radial',cx:0,cy:0,r:560,stops:[{t:0,color:'#16284a'},{t:1,color:'#060c1c'}]}},x:0,y:0,z:100});
 nodes.push({id:'stars',shape:{type:'particles',count:220,spread:1000,seed:8,paint:'#cfe8ff'},x:0,y:0,z:90,opacity:0.8});
 const orbits=[{rx:150,ry:56,rot:0.4,color:'#7ee8fa',speed:1.6},{rx:215,ry:80,rot:-0.55,color:'#ffb0d8',speed:-1.1},{rx:285,ry:106,rot:1.05,color:'#a8ffb0',speed:0.8}];
 orbits.forEach((o,oi)=>{
  const pts:any[]=[];for(let i=0;i<=72;i++){const a=i/72*Math.PI*2;const x=Math.cos(a)*o.rx,y=Math.sin(a)*o.ry;
   pts.push([x*Math.cos(o.rot)-y*Math.sin(o.rot),x*Math.sin(o.rot)+y*Math.cos(o.rot)]);}
  nodes.push({id:'orbit'+oi,shape:{type:'line',points:pts,width:2.6,paint:o.color},x:0,y:0,z:70,opacity:0.75});
  for(let e=0;e<2;e++){const phase=e*Math.PI+oi;
   nodes.push({id:`electron${oi}-${e}`,shape:{type:'circle',r:11,paint:{type:'radial',cx:-3,cy:-3,r:16,stops:[{t:0,color:'#ffffff'},{t:1,color:o.color}]},shade:{light:[0.45,-0.6,0.7],ambient:0.42,diffuse:0.7,specular:0.6,shininess:28}},x:0,y:0,z:60});
   const kx:any[]=[],ky:any[]=[];
   for(let k=0;k<=16;k++){const t=k/16*4,a=phase+o.speed*t;const x=Math.cos(a)*o.rx,y=Math.sin(a)*o.ry;
    kx.push({t,v:x*Math.cos(o.rot)-y*Math.sin(o.rot),ease:'linear'});ky.push({t,v:x*Math.sin(o.rot)+y*Math.cos(o.rot),ease:'linear'});}
   tracks.push({target:`electron${oi}-${e}`,property:'x',keys:kx});
   tracks.push({target:`electron${oi}-${e}`,property:'y',keys:ky});}
 });
 // nucleus cluster protons/neutrons
 for(let i=0;i<14;i++){const a=i/14*Math.PI*2,r=i%3*15;
  nodes.push({id:'nucleon'+i,shape:{type:'circle',r:17,paint:{type:'radial',cx:-5,cy:-5,r:24,stops:[{t:0,color:'#ffffff'},{t:1,color:i%2?'#e85a5a':'#5a8ae8'}]},shade:{light:[0.45,-0.6,0.7],ambient:0.4,diffuse:0.75,specular:0.55,shininess:26}},x:Math.cos(a)*r,y:Math.sin(a)*r,z:58});}
 tracks.push({target:'__camera__',property:'x',keys:[{t:0,v:-16},{t:4,v:16,ease:'easeInOut'}]});
 const scene:any={width:860,height:720,fps:24,duration:4,background:'#060c1c',camera:{x:0,y:0,z:0,focal:640},nodes,tracks,post:{glow:0.4,vignette:0.44,grain:2,warm:0.02}};
 await save('atom',scene);
}
// 3 Spacetime curvature: grid warped by mass, orbiting body
{
 const nodes:any[]=[],tracks:any[]=[];
 nodes.push({id:'bg',shape:{type:'rect',w:1400,h:900,paint:{type:'linear',x0:0,y0:-380,x1:0,y1:380,stops:[{t:0,color:'#060c1c'},{t:1,color:'#16284a'}]}},x:0,y:0,z:100});
 nodes.push({id:'stars',shape:{type:'particles',count:260,spread:1100,seed:12,paint:'#ffffff'},x:0,y:-120,z:90,opacity:0.85});
 const warp=(x:number,z:number)=>{const d=Math.hypot(x,z);return 150*Math.exp(-(d*d)/(2*150*150));};
 for(let gx=-8;gx<=8;gx++){const pts:any[]=[];
  for(let k=0;k<=36;k++){const z=-320+k*(640/36),x=gx*56;
   const sx=x*(1+z/900),sy=110+z*0.34+warp(x,z);pts.push([sx,sy]);}
  nodes.push({id:'gridX'+gx,shape:{type:'line',points:pts,width:2.2,paint:'#7ee8fa'},x:0,y:0,z:70,opacity:0.72});}
 for(let gz=-8;gz<=8;gz++){const pts:any[]=[];
  for(let k=0;k<=36;k++){const x=-448+k*(896/36),z=gz*40;
   const sx=x*(1+z/900),sy=110+z*0.34+warp(x,z);pts.push([sx,sy]);}
  nodes.push({id:'gridZ'+gz,shape:{type:'line',points:pts,width:2.2,paint:'#8ad0ff'},x:0,y:0,z:69,opacity:0.66});}
 nodes.push({id:'mass',shape:{type:'circle',r:54,paint:{type:'radial',cx:-16,cy:-16,r:76,stops:[{t:0,color:'#fff3a8'},{t:0.55,color:'#f28a4a'},{t:1,color:'#a83a2a'}]},shade:{light:[0.45,-0.6,0.7],ambient:0.4,diffuse:0.78,specular:0.5,shininess:24},shadow:{dx:0,dy:70,blur:26,color:'#000000',alpha:0.45}},x:0,y:118,z:55});
 // orbiting small body on warped path
 nodes.push({id:'orbiter',shape:{type:'circle',r:17,paint:{type:'radial',cx:-5,cy:-5,r:24,stops:[{t:0,color:'#ffffff'},{t:1,color:'#5ea8e8'}]},shade:{light:[0.45,-0.6,0.7],ambient:0.42,diffuse:0.72,specular:0.55,shininess:26}},x:260,y:80,z:54});
 const kx:any[]=[],ky:any[]=[];
 for(let k=0;k<=20;k++){const t=k/20*4,a=t/4*Math.PI*2;const x=Math.cos(a)*330,z=Math.sin(a)*150;
  kx.push({t,v:x,ease:'linear'});ky.push({t,v:122+Math.sin(a)*58+warp(x,z)*0.22,ease:'linear'});}
 tracks.push({target:'orbiter',property:'x',keys:kx});
 tracks.push({target:'orbiter',property:'y',keys:ky});
 const ks:any[]=[];for(let k=0;k<=20;k++){const t=k/20*4,a=t/4*Math.PI*2;ks.push({t,v:0.78+0.3*((Math.sin(a)+1)/2),ease:'linear'});}
 tracks.push({target:'orbiter',property:'scale',keys:ks});
 const ko:any[]=[];for(let k=0;k<=20;k++){const t=k/20*4,a=t/4*Math.PI*2;const behind=Math.sin(a)<-0.72&&Math.abs(Math.cos(a))<0.42;ko.push({t,v:behind?0.12:1,ease:'linear'});}
 tracks.push({target:'orbiter',property:'opacity',keys:ko});
 const scene:any={width:960,height:680,fps:24,duration:4,background:'#060c1c',camera:{x:0,y:0,z:0,focal:640},nodes,tracks,post:{glow:0.36,vignette:0.42,grain:2,warm:0.04}};
 await save('spacetime',scene);
}
console.log('science done');
