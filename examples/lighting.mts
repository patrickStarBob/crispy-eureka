// Example 1: mathematical 3D lighting on simple shapes (Lambert + Blinn-Phong)
import {writeFileSync} from 'fs';
import * as engine from '../src/engine';
const scene:any={width:640,height:400,fps:24,duration:3,background:{type:'linear',x0:0,y0:-200,x1:0,y1:200,stops:[{t:0,color:'#10182e'},{t:1,color:'#2a3a5e'}]},camera:{x:0,y:0,z:0,focal:600},nodes:[
 {id:'sphere',shape:{type:'circle',r:92,paint:{type:'radial',cx:-30,cy:-30,r:130,stops:[{t:0,color:'#ffe8c8'},{t:1,color:'#c65a3a'}]},shade:{light:[0.5,-0.6,0.7],ambient:0.32,diffuse:0.85,specular:0.75,shininess:36},shadow:{dx:18,dy:26,blur:18,color:'#000000',alpha:0.4}},x:-130,y:10,z:0},
 {id:'block',shape:{type:'rect',w:170,h:170,radius:18,paint:{type:'linear',x0:-85,y0:-85,x1:85,y1:85,stops:[{t:0,color:'#8ad0ff'},{t:1,color:'#2e5ea8'}]},shade:{light:[0.5,-0.6,0.7],ambient:0.38,diffuse:0.75,specular:0.55,shininess:24,bevel:26},shadow:{dx:18,dy:26,blur:18,color:'#000000',alpha:0.4}},x:150,y:20,z:20,rotation:0.12},
],tracks:[{target:'sphere',property:'y',keys:[{t:0,v:26},{t:1.5,v:-24,ease:'easeInOut'},{t:3,v:26,ease:'easeInOut'}]},{target:'block',property:'rotation',keys:[{t:0,v:-0.08},{t:3,v:0.24,ease:'easeInOut'}]}]};
const frames=engine.renderFrames(scene);
writeFileSync(new URL('./lighting.apng',import.meta.url),Buffer.from(await engine.encodeAPNG(frames,24)));
writeFileSync(new URL('./lighting.png',import.meta.url),Buffer.from(await engine.encodePNG(engine.renderScene(scene,1.5))));
console.log('lighting example done');
