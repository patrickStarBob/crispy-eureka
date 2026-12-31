// Example 2: prompt planner fallback scene, sunset over ocean
import {writeFileSync} from 'fs';
import * as engine from '../src/engine';
import {fallbackScene} from '../src/brain/planner';
const scene=fallbackScene('a calm sunset over the ocean with drifting particles',{width:640,height:360,fps:24,duration:3});
const frames=engine.renderFrames(scene as any);
writeFileSync(new URL('./sunset.apng',import.meta.url),Buffer.from(await engine.encodeAPNG(frames,24)));
writeFileSync(new URL('./sunset.png',import.meta.url),Buffer.from(await engine.encodePNG(engine.renderScene(scene as any,1.5))));
console.log('sunset example done',scene.nodes.length,'nodes');
