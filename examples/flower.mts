// Example 3: flower blooming, layered petals unfurling with light
import {writeFileSync} from 'fs';
import * as engine from '../src/engine';
const nodes:any[]=[],tracks:any[]=[];
// dawn garden backdrop brush bands + bokeh
['#1e2a4a','#3a4a7a','#7a6a9a','#c88aa8'].forEach((c,i)=>nodes.push({id:'sky'+i,shape:{type:'rect',w:1500,h:210,paint:{type:'brush',color:c,seed:20+i,angle:0.03,width:18,jitter:0.45,dry:0.4}},x:0,y:-330+i*132,z:200}));
for(let i=0;i<34;i++){const x=-560+((i*173)%1120),y=-260+((i*97)%430);
 nodes.push({id:'bokeh'+i,shape:{type:'circle',r:8+(i%5)*7,paint:['#ffd8e8','#fff3c8','#c8e8ff'][(i)%3]},x,y,z:180,opacity:0.16+(i%3)*0.07});}
nodes.push({id:'ground',shape:{type:'polygon',points:[[-700,210],[700,210],[760,420],[-760,420]],paint:{type:'brush',color:'#2e5e3e',seed:31,angle:0.02,width:15,jitter:0.5,dry:0.45}},x:0,y:0,z:90});
// grass blades
for(let i=0;i<70;i++){const x=-620+i*18+((i*29)%11),h=42+(i%6)*11;
 nodes.push({id:'grass'+i,shape:{type:'line',points:[[x,330],[x+((i%5)-2)*7,330-h]],width:3.2,paint:i%2?'#3e8a54':'#2e6e42'},x:0,y:0,z:70,opacity:0.9});}
// stem curved, leaves
nodes.push({id:'stem',shape:{type:'line',points:[[0,330],[-14,210],[8,92],[0,-6]],width:13,paint:{type:'linear',x0:-10,y0:0,x1:10,y1:0,stops:[{t:0,color:'#2e6e42'},{t:0.5,color:'#5ea86e'},{t:1,color:'#245e36'}]}},x:0,y:0,z:50});
nodes.push({id:'leafL',shape:{type:'polygon',points:[[0,238],[-118,196],[-142,252],[-58,286],[0,268]],paint:{type:'brush',color:'#3e8a54',seed:41,angle:-0.4,width:11,jitter:0.45,dry:0.38}},x:0,y:0,z:48});
nodes.push({id:'leafR',shape:{type:'polygon',points:[[2,196],[112,150],[138,208],[54,244],[2,226]],paint:{type:'brush',color:'#4a9a62',seed:42,angle:0.4,width:11,jitter:0.45,dry:0.38}},x:0,y:0,z:48});
nodes.push({id:'leafVeinL',shape:{type:'line',points:[[0,254],[-128,228]],width:3,paint:'#c8e8c8'},x:0,y:0,z:47,opacity:0.7});
nodes.push({id:'leafVeinR',shape:{type:'line',points:[[2,212],[124,182]],width:3,paint:'#c8e8c8'},x:0,y:0,z:47,opacity:0.7});
// petals: 3 layers, each petal polygon rotated around centre, scale/opacity bloom tracks staggered
function petal(id:string,angle:number,len:number,wid:number,colorA:string,colorB:string,z:number,delay:number){
 const pts:any[]=[];for(let i=0;i<=14;i++){const u=i/14;pts.push([Math.sin(u*Math.PI)*wid,-u*len]);}
 for(let i=14;i>=0;i--){const u=i/14;pts.push([-Math.sin(u*Math.PI)*wid,-u*len]);}
 nodes.push({id,shape:{type:'polygon',points:pts,paint:{type:'linear',x0:0,y0:0,x1:0,y1:-len,stops:[{t:0,color:colorA},{t:0.65,color:colorB},{t:1,color:'#fff0f6'}]},shade:{light:[0.45,-0.6,0.7],ambient:0.45,diffuse:0.62,specular:0.42,shininess:20,bevel:18}},x:0,y:-18,z,rotation:angle,scale:0.12,opacity:0.96});
 tracks.push({target:id,property:'scale',keys:[{t:0,v:0.12},{t:delay,v:0.16,ease:'easeInOut'},{t:delay+2.6,v:1,ease:'easeInOut'},{t:6,v:1.04,ease:'easeInOut'}]});
 tracks.push({target:id,property:'rotation',keys:[{t:0,v:angle*0.22},{t:delay,v:angle*0.28,ease:'easeInOut'},{t:delay+2.6,v:angle,ease:'easeInOut'},{t:6,v:angle*1.03,ease:'easeInOut'}]});
 // centre vein
 nodes.push({id:id+'-vein',shape:{type:'line',points:[[0,-8],[0,-len*0.86]],width:2.6,paint:'#ffffff'},x:0,y:-18,z:z-1,rotation:angle,scale:0.12,opacity:0.45});
 tracks.push({target:id+'-vein',property:'scale',keys:[{t:0,v:0.12},{t:delay,v:0.16,ease:'easeInOut'},{t:delay+2.6,v:1,ease:'easeInOut'},{t:6,v:1.04,ease:'easeInOut'}]});
 tracks.push({target:id+'-vein',property:'rotation',keys:[{t:0,v:angle*0.22},{t:delay,v:angle*0.28,ease:'easeInOut'},{t:delay+2.6,v:angle,ease:'easeInOut'},{t:6,v:angle*1.03,ease:'easeInOut'}]});
}
for(let i=0;i<9;i++)petal('outer'+i,(i/9)*Math.PI*2,196,54,'#c64a7e','#f28ab2',42,0.7+i*0.07);
for(let i=0;i<8;i++)petal('mid'+i,((i+0.5)/8)*Math.PI*2,154,46,'#e85a92','#f8a8c4',40,1.25+i*0.07);
for(let i=0;i<6;i++)petal('inner'+i,(i/6)*Math.PI*2+0.3,108,36,'#f278a8','#ffc4d8',38,1.85+i*0.08);
// centre stamens appear late
nodes.push({id:'centre',shape:{type:'circle',r:34,paint:{type:'radial',cx:-10,cy:-10,r:46,stops:[{t:0,color:'#fff3a8'},{t:0.6,color:'#f2b84a'},{t:1,color:'#c67e2a'}]},shade:{light:[0.45,-0.6,0.7],ambient:0.42,diffuse:0.7,specular:0.5,shininess:24}},x:0,y:-18,z:36,scale:0.18});
tracks.push({target:'centre',property:'scale',keys:[{t:0,v:0.18},{t:2.4,v:0.24,ease:'easeInOut'},{t:4.6,v:1,ease:'easeInOut'},{t:6,v:1.03,ease:'easeInOut'}]});
for(let i=0;i<22;i++){const a=i/22*Math.PI*2,x=Math.cos(a)*24,y=-18+Math.sin(a)*24;
 nodes.push({id:'stamen'+i,shape:{type:'circle',r:4.6,paint:'#fff8d8'},x,y,z:35,scale:0.2,opacity:0.95});
 tracks.push({target:'stamen'+i,property:'scale',keys:[{t:0,v:0.2},{t:3.2,v:0.25,ease:'easeInOut'},{t:5.2,v:1,ease:'easeInOut'}]});}
// dew drops + pollen particles + light rays
for(let i=0;i<16;i++){const x=-150+((i*67)%300),y=-150+((i*43)%220);
 nodes.push({id:'dew'+i,shape:{type:'circle',r:3+(i%3)*1.8,paint:'#ffffff'},x,y,z:34,opacity:0.55});}
nodes.push({id:'pollen',shape:{type:'particles',count:180,spread:900,seed:14,paint:'#ffe8a8'},x:0,y:-70,z:20,opacity:0.75});
tracks.push({target:'__camera__',property:'x',keys:[{t:0,v:-22},{t:6,v:22,ease:'easeInOut'}]});
tracks.push({target:'__camera__',property:'y',keys:[{t:0,v:14},{t:6,v:-16,ease:'easeInOut'}]});
const scene:any={width:960,height:640,fps:24,duration:6,background:'#1e2a4a',camera:{x:0,y:0,z:0,focal:640},nodes,tracks,post:{glow:0.34,vignette:0.42,grain:3,warm:0.08}};
console.log('nodes',nodes.length,'tracks',tracks.length);
const frames=engine.renderFrames(scene);
writeFileSync(new URL('./flower.apng',import.meta.url),Buffer.from(await engine.encodeAPNG(frames,24)));
writeFileSync(new URL('./flower.png',import.meta.url),Buffer.from(await engine.encodePNG(engine.renderScene(scene,5.4))));
console.log('flower done');
