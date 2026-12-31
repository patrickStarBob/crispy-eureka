// Example 4: optical illusion, rotating rings / cafe-wall / impossible motion cues
import {writeFileSync} from 'fs';
import * as engine from '../src/engine';
const nodes:any[]=[],tracks:any[]=[];
nodes.push({id:'bg',shape:{type:'rect',w:1400,h:900,paint:{type:'radial',cx:0,cy:0,r:620,stops:[{t:0,color:'#f4f0e8'},{t:1,color:'#c8c0b2'}]}},x:0,y:0,z:100});
// concentric broken rings rotating opposite directions, peripheral drift illusion
for(let ring=0;ring<7;ring++){
 const r=52+ring*46,seg=18+ring*4;
 for(let i=0;i<seg;i++){const a=i/seg*Math.PI*2;
  nodes.push({id:`ring${ring}-${i}`,shape:{type:'polygon',points:[[-16,-10],[16,-10],[12,10],[-12,10]],paint:i%2?'#1a1a22':'#f8f8f8'},x:Math.cos(a)*r,y:Math.sin(a)*r,z:80-ring,rotation:a+Math.PI/2,opacity:0.96});
  tracks.push({target:`ring${ring}-${i}`,property:'rotation',keys:[{t:0,v:a+Math.PI/2},{t:6,v:a+Math.PI/2+(ring%2? -1:1)*0.9,ease:'linear'}]});
  tracks.push({target:`ring${ring}-${i}`,property:'x',keys:[{t:0,v:Math.cos(a)*r},{t:6,v:Math.cos(a+(ring%2?-0.9:0.9))*r,ease:'linear'}]});
  tracks.push({target:`ring${ring}-${i}`,property:'y',keys:[{t:0,v:Math.sin(a)*r},{t:6,v:Math.sin(a+(ring%2?-0.9:0.9))*r,ease:'linear'}]});
 }
}
// centre disc pulsing, appears to breathe against rings
nodes.push({id:'centre',shape:{type:'circle',r:38,paint:{type:'radial',cx:-10,cy:-10,r:52,stops:[{t:0,color:'#ffe8a8'},{t:1,color:'#e85a7a'}]},shade:{light:[0.45,-0.6,0.7],ambient:0.42,diffuse:0.7,specular:0.55,shininess:28}},x:0,y:0,z:60});
tracks.push({target:'centre',property:'scale',keys:[{t:0,v:0.92},{t:3,v:1.1,ease:'easeInOut'},{t:6,v:0.92,ease:'easeInOut'}]});
// cafe-wall bars top/bottom, straight lines look tilted
for(let row=0;row<3;row++)for(let i=0;i<12;i++){
 nodes.push({id:`cafeT${row}-${i}`,shape:{type:'rect',w:62,h:20,paint:(i+row)%2?'#1a1a22':'#ffffff'},x:-400+i*68+(row%2)*34,y:-318+row*24,z:50});
 nodes.push({id:`cafeB${row}-${i}`,shape:{type:'rect',w:62,h:20,paint:(i+row)%2?'#ffffff':'#1a1a22'},x:-400+i*68+(row%2)*34,y:270+row*24,z:50});
}
for(let row=0;row<4;row++){
 nodes.push({id:`lineT${row}`,shape:{type:'line',points:[[-460,-330+row*24],[460,-330+row*24]],width:2.4,paint:'#8a8a92'},x:0,y:0,z:49});
 nodes.push({id:`lineB${row}`,shape:{type:'line',points:[[-460,258+row*24],[460,258+row*24]],width:2.4,paint:'#8a8a92'},x:0,y:0,z:49});
}
const scene:any={width:960,height:720,fps:24,duration:6,background:'#f4f0e8',camera:{x:0,y:0,z:0,focal:640},nodes,tracks,post:{glow:0.12,vignette:0.3,grain:2,warm:0.02}};
console.log('nodes',nodes.length,'tracks',tracks.length);
const frames=engine.renderFrames(scene);
writeFileSync(new URL('./illusion.apng',import.meta.url),Buffer.from(await engine.encodeAPNG(frames,24)));
writeFileSync(new URL('./illusion.png',import.meta.url),Buffer.from(await engine.encodePNG(engine.renderScene(scene,3))));
console.log('illusion done');
