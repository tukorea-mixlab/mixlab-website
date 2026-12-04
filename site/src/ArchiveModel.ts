import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {archiveToneMask} from './ArchiveFocus';
import {archiveGraphicScale,frameAccentStrength,frameColors,frameStock} from './archiveContent';

export interface SlideItem {
  title: string;
  image: string;
  color: string;
  label: string;
}

type Rect = [number, number, number, number, number];
// Both renderers share a 3840 × 2304 frame atlas with four integral fasteners.
// Keeping the UV plane proportional to its source preserves circular heads and the 16:9 window.
const atlasW=3840,atlasH=2304,units=4.48/(3836-4);
const outerBottom=.18,plateHeight=(2300-4)*units,plateCenter=outerBottom+plateHeight/2;
const outline:Rect=[-2.214,outerBottom+.025,4.428,plateHeight-.050,.109];
const aperture:Rect=[(208-atlasW/2)*units,outerBottom+(2300-2115)*units,3424*units,1926*units,38*units];
const shapeCache = new Map<string, THREE.BufferGeometry>();
const stock = new Map<string, THREE.Material>();
let brushCanvas: HTMLCanvasElement | undefined;
let brushing: THREE.CanvasTexture | undefined;

function geometry(key: string, make: () => THREE.BufferGeometry) {
  let geo = shapeCache.get(key);
  if (!geo) { geo = make(); shapeCache.set(key, geo); }
  return geo;
}
function material<M extends THREE.Material>(key: string, make: () => M): M {
  if (!stock.has(key)) stock.set(key, make());
  return stock.get(key) as M;
}
function rounded(path: THREE.Path, [x, y, w, h, r]: Rect, hole = false) {
  if (!hole) {
    path.moveTo(x+r,y); path.lineTo(x+w-r,y); path.quadraticCurveTo(x+w,y,x+w,y+r);
    path.lineTo(x+w,y+h-r); path.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    path.lineTo(x+r,y+h); path.quadraticCurveTo(x,y+h,x,y+h-r);
    path.lineTo(x,y+r); path.quadraticCurveTo(x,y,x+r,y);
  } else {
    path.moveTo(x+r,y); path.quadraticCurveTo(x,y,x,y+r);
    path.lineTo(x,y+h-r); path.quadraticCurveTo(x,y+h,x+r,y+h);
    path.lineTo(x+w-r,y+h); path.quadraticCurveTo(x+w,y+h,x+w,y+h-r);
    path.lineTo(x+w,y+r); path.quadraticCurveTo(x+w,y,x+w-r,y);
    path.lineTo(x+r,y);
  }
  path.closePath();
}
function ring(key: string, outer: Rect, hole: Rect | undefined, depth: number, bevel: number) {
  return geometry(key, () => {
    const shape = new THREE.Shape();
    rounded(shape,outer);
    if (hole) { const cut = new THREE.Path(); rounded(cut,hole,true); shape.holes.push(cut); }
    const geo = new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled:bevel>0, bevelThickness:bevel,
      bevelSize:bevel, bevelSegments:4, curveSegments:18, steps:1});
    geo.translate(0,0,-depth/2);
    return geo;
  });
}
function makeBrushCanvas() {
  const side=768,c=document.createElement('canvas');c.width=c.height=side;
  const ctx=c.getContext('2d')!;
  const pixels=ctx.createImageData(side,side);
  let seed=73;
  const rnd=()=>{seed=Math.imul(seed,1664525)+1013904223|0; return (seed>>>0)/4294967296;};
  for(let y=0;y<side;y++) {
    const band=168+rnd()*54;
    let fiber=0;
    for(let x=0;x<side;x++) {
      fiber=fiber*.75+(rnd()-.5)*11;
      const p=(y*side+x)*4,v=band+fiber;
      pixels.data[p]=pixels.data[p+1]=pixels.data[p+2]=v;pixels.data[p+3]=255;
    }
  }
  ctx.putImageData(pixels,0,0);
  return c;
}
function brushMap() {
  if (brushing) return brushing;
  brushCanvas??=makeBrushCanvas();
  brushing=new THREE.CanvasTexture(brushCanvas);
  brushing.wrapS=brushing.wrapT=THREE.RepeatWrapping;
  brushing.repeat.set(2,3);
  return brushing;
}
const photos=new Map<string,THREE.Texture>();
const photoReady=new Map<string,Promise<void>>();
function photograph(name:string){
  let t=photos.get(name);
  if(!t){
    let finish!:()=>void;
    photoReady.set(name,new Promise<void>(resolve=>{finish=resolve;}));
    t=new THREE.TextureLoader().load('/media/railphoto/'+name+(name==='steel'?'.png':'.webp'),finish,undefined,()=>{
      // Failed frame images fall back to the three-dimensional acrylic underneath.
      const empty=document.createElement('canvas');empty.width=empty.height=2;
      if(name==='steel'){const cx=empty.getContext('2d')!;cx.fillStyle='#b0b0b1';cx.fillRect(0,0,2,2);}
      if(t){t.image=empty;t.needsUpdate=true;}finish();
    });
    t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;
    if(name==='steel')t.wrapS=t.wrapT=THREE.RepeatWrapping;
    photos.set(name,t);
  }
  return t;
}
function steel(){return material('brushed physical stock',()=>new THREE.MeshPhysicalMaterial({
  color:0xf8f7f5,map:photograph('steel'),metalness:.68,roughness:.32,roughnessMap:brushMap(),bumpMap:brushMap(),bumpScale:.00065,anisotropy:.42,envMapIntensity:1.12}));}
function brushedAlongRail(geo:THREE.BufferGeometry){
  const pos=geo.getAttribute('position'),norm=geo.getAttribute('normal'),uv=geo.getAttribute('uv');
  for(let i=0;i<pos.count;i++){
    // Reflectance lines follow the extrusion direction even around the outer lip.
    const nx=Math.abs(norm.getX(i)),ny=Math.abs(norm.getY(i)),nz=Math.abs(norm.getZ(i));
    if(nz>.8)uv.setXY(i,pos.getX(i)/.57,pos.getY(i)/.35);
    else uv.setXY(i,pos.getZ(i)/2.8,(nx>ny?pos.getY(i):pos.getX(i))/.43);
  }
  return geo;
}
function printSurface(map:THREE.Texture,cutout=false){
  const m=new THREE.MeshBasicMaterial({map,alphaTest:cutout?.33:0,toneMapped:false,blending:THREE.NoBlending});
  // Reflect a studio strip on the moving plate. Projecting in world space
  // keeps the lamp fixed while the camera or carriage moves. The print is recessed and
  // catches less light than the polished acrylic bezel.
  m.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 studioReflection;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec3 surface = (modelMatrix * vec4(transformed, 1.)).xyz;
      vec3 viewRay = normalize(cameraPosition - surface);
      vec3 coatNormal = normalize(mat3(modelMatrix) * normal);
      vec3 reflected = reflect(-viewRay, coatNormal);
      float grazing = 1. - clamp(dot(coatNormal, viewRay), 0., 1.);
      float fresnel = .039 + .961 * grazing*grazing*grazing*grazing*grazing;
      studioReflection = vec3(surface.xy + reflected.xy * ((6.1 - surface.z) / max(.15, reflected.z)),
                              fresnel * smoothstep(0., .2, reflected.z));
    `);
    shader.uniforms.archiveToneMask=archiveToneMask;
    shader.fragmentShader='varying vec3 studioReflection;\nuniform float archiveToneMask;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 panel = studioReflection.xy - vec2(4.1, -1.25);
      vec2 lamp = vec2(dot(panel, vec2(.916, .401)), dot(panel, vec2(-.401, .916)));
      float span = 1. - smoothstep(2.35, 3.35, abs(lamp.y));
      float strip = 1. - smoothstep(.34, .83, abs(lamp.x));
      float returnLight = 1. - smoothstep(.025, .13, abs(lamp.x + .88));
      float intensity = studioReflection.z * span * (strip + .28 * returnLight);
      outgoingLight = mix(outgoingLight, vec3(.96, .985, 1.), clamp(intensity * ${cutout?'3.1':'.30'}, 0., .56));
      #include <opaque_fragment>
      gl_FragColor.a=mix(gl_FragColor.a,0.0,archiveToneMask);
    `);
  };
  return m;
}
function frameEmulsion(base:string,accent:string,weight:{value:number}){
  const face=printSurface(photograph(base),true);
  const gloss={value:photograph(accent)},prepare=face.onBeforeCompile;
  face.onBeforeCompile=function(shader,renderer){
    prepare.call(this,shader,renderer);
    shader.uniforms.accentAtlas=gloss;shader.uniforms.accentWeight=weight;
    shader.fragmentShader='uniform sampler2D accentAtlas;\nuniform float accentWeight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      if(accentWeight<=0.) diffuseColor*=texture2D(map,vMapUv);
      else if(accentWeight>=1.) diffuseColor*=texture2D(accentAtlas,vMapUv);
      else {
        vec4 base=sRGBTransferOETF(texture2D(map,vMapUv));
        vec4 accent=sRGBTransferOETF(texture2D(accentAtlas,vMapUv));
        diffuseColor*=sRGBTransferEOTF(mix(base,accent,accentWeight));
      }
    `);
  };
  return face;
}
function photographedFace(){
  // One continuous atlas supplies the screen print, including the exact driver recess.
  // Raise the four existing screw-head footprints into turned metal profiles. Every
  // radial sample still uses the same atlas pixel, so closeups gain parallax, not eight bolts.
  const position:number[]=[],uv:number[]=[],indices:number[]=[];
  function vertex(x:number,y:number,z:number){
    position.push((x-atlasW/2)*units,plateCenter+(atlasH/2-y)*units,z);
    uv.push(x/atlasW,1-y/atlasH);
  }
  function strip(left:number,top:number,right:number,bottom:number){
    const i=position.length/3;
    vertex(left,bottom,0);vertex(right,bottom,0);vertex(right,top,0);vertex(left,top,0);
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  // The interior of every stock atlas has zero alpha. Leave a generous clear margin
  // inside its actual bevel for mip filtering, but don't shade the entire photograph twice.
  strip(0,0,atlasW,276);
  strip(0,276,304,2029);
  strip(3538,276,atlasW,2029);
  strip(0,2029,atlasW,atlasH);
  const segments=80,profile=[[0,.017],[20,.020],[37,.020],[41,.019],[45,.016],[48,.010],[51,.003],[53,.0005]];
  for(const cy of [96,2208])for(const cx of [100,3740]){
    const start=position.length/3;
    profile.forEach(([r,z],ringIndex)=>{
      for(let i=0;i<=segments;i++){
        const a=2*Math.PI*i/segments;
        vertex(cx+Math.cos(a)*r,cy-Math.sin(a)*r,z);
        if(!ringIndex||i===segments)continue;
        const inner=start+(ringIndex-1)*(segments+1)+i,outer=inner+segments+1;
        indices.push(inner,outer,outer+1,inner,outer+1,inner+1);
      }
    });
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);
  const back=g.clone().scale(1,1,-1).translate(0,0,-.106);
  const backIndices=back.index!.array;
  for(let i=0;i<backIndices.length;i+=3){
    const old=backIndices[i+1];backIndices[i+1]=backIndices[i+2];backIndices[i+2]=old;
  }
  const face=mergeGeometries([g.translate(0,0,.106),back]);
  face.computeVertexNormals();
  return face;
}
function chrome() {return material('polished steel',()=>new THREE.MeshStandardMaterial({
  color:0xf5f5f0,metalness:.98,roughness:.2,envMapIntensity:1.1}));}
function dark() {return material('charcoal gasket',()=>new THREE.MeshStandardMaterial({
  color:0x36383b,metalness:.55,roughness:.34}));}
function acrylic(tint: string, active: boolean) {
  return material('acrylic '+tint+active,()=>{
    const color=new THREE.Color(tint);
    const saturated=Math.max(color.r,color.g,color.b)-Math.min(color.r,color.g,color.b)>.048;
    // The thin cut edge carries the through-body dye and reflects the existing studio
    // environment. Its two faces are already covered by the photographic stock.
    const dye=color.clone().multiplyScalar(saturated?.48:.77);
    return new THREE.MeshPhysicalMaterial({
      color:dye,metalness:0,roughness:saturated?.16:.24,clearcoat:1,
      clearcoatRoughness:active?.075:.11,ior:1.49,envMapIntensity:1.15,
      transparent:true,depthWrite:true,opacity:saturated?.94:.83,
    });
  });
}
function polishedCut(edge:THREE.MeshPhysicalMaterial) {
  // The upper cut reflects a ceiling softbox; the front reflects the strip nearer the
  // camera. Finite emitters leave a light-to-dark run along even a completely flat edge.
  edge.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec4 cutReflection;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec3 surface = (modelMatrix * vec4(transformed, 1.)).xyz;
      vec3 coatNormal = normalize(mat3(modelMatrix) * normal);
      vec3 reflected = reflect(normalize(surface-cameraPosition), coatNormal);
      cutReflection.xy = surface.xz + reflected.xz * ((7. - surface.y) / max(.15, reflected.y));
      cutReflection.z = smoothstep(.04, .32, reflected.y);
      cutReflection.w = clamp((position.z + .092) / .184, 0., 1.);
    `);
    shader.fragmentShader='varying vec4 cutReflection;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec2 panel = cutReflection.xy - vec2(3.8, -4.65);
      float across = panel.x + .31 * panel.y;
      float span = cutReflection.z * (1.-smoothstep(1.5, 3.2, abs(panel.y)));
      float broad = 1. - smoothstep(.46, 1.65, abs(across));
      float flag = 1. - smoothstep(.30, 1.15, abs(across - 2.15));
      float lip = smoothstep(.60, .97, cutReflection.w);
      outgoingLight *= 1. - .24 * span * flag;
      outgoingLight += vec3(.90, .96, 1.) * span * broad * (.16 + .26 * lip);
      diffuseColor.a = mix(diffuseColor.a, 1., span * broad * (.30 + .55 * lip));
      #include <opaque_fragment>
    `);
  };
}
function mesh(geo:THREE.BufferGeometry,mat:THREE.Material,at:[number,number,number]=[0,0,0]) {
  const m=new THREE.Mesh(geo,mat);
  m.position.set(...at);m.castShadow=true;m.receiveShadow=true;
  return m;
}
type Printed={mat:THREE.MeshBasicMaterial;texture?:THREE.Texture;refs:number;alive:boolean;ready:Promise<void>};
const fallbackPrints=new Map<string,THREE.Texture>();
const library=new Map<string,Printed>();
const live=new Map<THREE.Group,{
  key:string;frameName:string;accentName:string;strength:number;weight:{value:number};
  insert:THREE.Group;face:THREE.MeshBasicMaterial;edge:THREE.MeshPhysicalMaterial;
  baseEdge:THREE.MeshPhysicalMaterial;accentEdge:THREE.MeshPhysicalMaterial
}>();
function exampleFilm(tint:string){
  const c=document.createElement('canvas');c.width=768;c.height=432;
  const ctx=c.getContext('2d')!;
  const gradient=ctx.createLinearGradient(0,0,768,432);
  gradient.addColorStop(0,'#252c42');gradient.addColorStop(.5,tint||'#aaaeba');gradient.addColorStop(1,'#748aa4');
  ctx.fillStyle=gradient;ctx.fillRect(0,0,768,432);ctx.lineWidth=2;
  for(let i=0;i<44;i++){
    ctx.strokeStyle='hsla('+(205+i*3)+',72%,83%,.44)';
    ctx.beginPath();ctx.ellipse(492,202,60+i*12,95+i*5,-.68,0,Math.PI*2);ctx.stroke();
  }
  return c;
}
function film(item:SlideItem,key:string){
  const existing=library.get(key);if(existing){existing.refs++;return existing;}
  let tex=fallbackPrints.get(item.color);
  if(!tex){
    tex=new THREE.CanvasTexture(exampleFilm(item.color));tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=8;
    fallbackPrints.set(item.color,tex);
  }
  const mat=printSurface(tex),scale={value:new THREE.Vector2(1,1)};
  const matte={value:new THREE.Color('#eeefed')};
  const prepare=mat.onBeforeCompile;
  mat.onBeforeCompile=function(shader,renderer){
    prepare.call(this,shader,renderer);
    shader.uniforms.printScale=scale;shader.uniforms.printMatte=matte;
    shader.fragmentShader='uniform vec2 printScale;\nuniform vec3 printMatte;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 artUV=(vMapUv-.5)*printScale+.5;
      vec4 artwork=texture2D(map,clamp(artUV,0.,1.));
      float inside=step(0.,artUV.x)*step(artUV.x,1.)*step(0.,artUV.y)*step(artUV.y,1.);
      diffuseColor.rgb*=mix(printMatte,artwork.rgb,artwork.a*inside);
    `);
  };
  let finish!:()=>void;
  const ready=new Promise<void>(resolve=>{finish=resolve;});
  const data:Printed={mat,refs:1,alive:true,ready};
  if(item.image.trim()){
    const image=new Image();image.crossOrigin='anonymous';
    image.onload=()=>{
      if(data.alive&&image.naturalWidth&&image.naturalHeight){
        const svg=/\.svg(?:[?#]|$)/i.test(item.image);
        const graphicScale=archiveGraphicScale(item.image);
        const ratio=image.naturalWidth/image.naturalHeight, frame=16/9;
        // Map native photo pixels directly. A 4K input uploads at 4K; only a source over
        // the GPU's 4K budget needs resampling. Vectors rasterize independently at 2K.
        const max=Math.max(image.naturalWidth,image.naturalHeight);
        let source:HTMLImageElement|HTMLCanvasElement=image;
        if((svg&&graphicScale)||max>4096){
          const cap=svg&&graphicScale?2048:4096,c=document.createElement('canvas');
          c.width=Math.max(1,Math.round(image.naturalWidth*cap/max));
          c.height=Math.max(1,Math.round(image.naturalHeight*cap/max));
          const ctx=c.getContext('2d')!;ctx.imageSmoothingQuality='high';ctx.drawImage(image,0,0,c.width,c.height);
          source=c;
        }
        const size=graphicScale??1;
        const project=item.label==='연구 프로젝트'||item.label==='디자인 도구';
        if(project&&ratio>=1.4)scale.value.set(Math.min(1,frame/ratio),Math.min(1,ratio/frame));
        else scale.value.set(Math.max(1,frame/ratio)/size,Math.max(1,ratio/frame)/size);
        if(graphicScale)matte.value.set('#6b758b');
        // The shared fallback is retained for other loading or missing photographs.
        const loaded=new THREE.Texture(source);
        loaded.colorSpace=THREE.SRGBColorSpace;loaded.anisotropy=8;loaded.needsUpdate=true;
        mat.map=loaded;data.texture=loaded;
      }
      finish();
    };
    image.onerror=finish;image.src=item.image;
  }else finish();
  library.set(key,data);return data;
}
function torx(){
  const shape=new THREE.Shape();shape.absarc(0,0,.052,0,2*Math.PI,false);
  const socket=new THREE.Path();
  for(let n=0;n<=72;n++){
    const a=-n*Math.PI/36,r=.019+.0043*Math.cos(6*a);
    if(n===0)socket.moveTo(r,0);else socket.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  socket.closePath();shape.holes.push(socket);
  return new THREE.ExtrudeGeometry(shape,{depth:.018,bevelEnabled:true,bevelSegments:3,
    bevelSize:.003,bevelThickness:.004,curveSegments:12});
}
export const conveyorTrack={x:1.82,width:.176,topY:-.093};
const runnerX=conveyorTrack.x;
const grooveHalf=conveyorTrack.width/2+.024;
// Cross section, from the bottom of the outer wall to the inner shoulder.
export const guideProfile=[
  [.75,-.39],[.75,.155],[.724,.188],[.683,.188],[.657,.155],[.657,-.075],
  [grooveHalf,-.075],[grooveHalf,-.361],[-grooveHalf,-.361],[-grooveHalf,-.075],
  [-.524,-.075],[-.54,-.092],[-.54,-.39]
];
// U section in z/y. The jaw bevel comes to z=.146; its liner ends at .119,
// leaving .013 clearance to the photographic acrylic at z=.106.
function shoeGeometry(){
  const s=new THREE.Shape();
  const corners=[[.30,.054],[.30,.280],[.268,.320],[.178,.320],[.151,.284],
    [.151,.151],[.136,.140],[-.136,.140],[-.151,.151],[-.151,.284],[-.178,.320],
    [-.268,.320],[-.30,.280],[-.30,.054]];
  corners.forEach(([x,y],n)=>n?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.39,bevelEnabled:true,bevelThickness:.005,bevelSize:.005,bevelSegments:3});
  g.translate(0,0,-.195);g.rotateY(Math.PI/2);return g;
}
function carriageRunner(){
  const s=new THREE.Shape();
  // The shoulders ride on the guide. A narrow lug grips the belt beneath the shoe.
  const profile=[[-.061,-.077],[.061,-.077],[.061,-.055],[.214,-.055],
    [.214,.044],[.202,.057],[-.202,.057],[-.214,.044],[-.214,-.055],[-.061,-.055]];
  profile.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.574,bevelEnabled:true,bevelThickness:.004,bevelSize:.004,bevelSegments:2});
  g.translate(0,0,-.287);return brushedAlongRail(g);
}
function carriageMetal(){
  const shoe=brushedAlongRail(shoeGeometry()),runner=carriageRunner();
  return mergeGeometries([-runnerX,runnerX].flatMap(x=>[
    shoe.clone().translate(x,0,0),runner.clone().translate(x,0,0)
  ]));
}
function carriageRubber(){
  return mergeGeometries([-runnerX,runnerX].flatMap(x=>[
    new THREE.BoxGeometry(.122,.017,.48).translate(x,conveyorTrack.topY+.0085,0),
    ...[-.163,.163].map(dx=>new THREE.BoxGeometry(.066,.020,.48).translate(x+dx,-.065,0)),
    new THREE.BoxGeometry(.369,.108,.027).translate(x,.223,-.1325),
    new THREE.BoxGeometry(.369,.108,.027).translate(x,.223,.1325),
    new THREE.BoxGeometry(.36,.032,.235).translate(x,.1615,0)
  ]));
}
export function createSlide(item:SlideItem){
  const g=new THREE.Group();g.name='Optical slide · '+item.title;g.userData.isSlide=true;
  const frameName=frameStock(item,false),tint=frameColors[frameName];
  const accentName=frameStock(item,true),weight={value:0};
  const baseEdge=acrylic(tint,false),edge=baseEdge.clone();
  polishedCut(edge);
  const accentEdge=acrylic(accentName==='menu-blue'?'#869aff':frameColors.blue,true);
  const core=mesh(ring('thick cut polished acrylic',outline,aperture,.133,.025),edge);
  const face=geometry('photographed face',photographedFace);
  const finish=frameEmulsion(frameName,accentName,weight);
  const frame=mesh(face,finish);
  frame.castShadow=false;
  const insert=new THREE.Group();insert.name='Liftable acrylic plate';g.add(insert);
  insert.add(core,frame);
  const key=JSON.stringify([item.image,tint]);
  const print=film(item,key);
  const filmPlane=geometry('two-sided image',()=>{
    const front=new THREE.PlaneGeometry(aperture[2]+.24,aperture[3]+.15);
    const back=front.clone().rotateY(Math.PI).translate(0,0,-.008);
    return mergeGeometries([front.translate(0,0,.008),back]);
  });
  const cx=aperture[0]+aperture[2]/2,cy=aperture[1]+aperture[3]/2;
  const image=mesh(filmPlane,print.mat,[cx,cy,0]);
  image.castShadow=false;insert.add(image);
  g.add(mesh(geometry('carriage metal',carriageMetal),steel()),mesh(geometry('carriage pads',carriageRubber),dark()));
  live.set(g,{key,frameName,accentName,strength:frameAccentStrength(item),weight,insert,face:finish,edge,baseEdge,accentEdge});return g;
}
export function whenSlideReady(group:THREE.Group): Promise<void>{
  const part=live.get(group);
  return part?Promise.all([library.get(part.key)?.ready,photoReady.get(part.frameName),photoReady.get(part.accentName),photoReady.get('steel')]).then(()=>{}):Promise.resolve();
}
export function setSlideLift(group:THREE.Group,height:number,angle=0){
  const part=live.get(group);if(!part)return;
  const roll=-THREE.MathUtils.clamp(angle,0,.16), pivotX=runnerX+.19, pivotY=outerBottom;
  // Clockwise rotation about the right shoe lifts the left corner. The slider stays
  // level and engaged with the track; translation lifts only the optical insert.
  part.insert.rotation.z=roll;
  part.insert.position.x=pivotX-(Math.cos(roll)*pivotX-Math.sin(roll)*pivotY);
  part.insert.position.y=Math.max(0,height)+pivotY-(Math.sin(roll)*pivotX+Math.cos(roll)*pivotY);
}
export function setSlideActive(group:THREE.Group,coverage:number|boolean){
  const part=live.get(group);if(!part)return;
  const weight=Number(coverage)*part.strength;
  if(part.weight.value===weight)return;
  part.weight.value=weight;
  const {edge,baseEdge,accentEdge}=part;
  edge.color.lerpColors(baseEdge.color,accentEdge.color,weight);
  for(const key of ['roughness','clearcoatRoughness','opacity'] as const){
    edge[key]=THREE.MathUtils.lerp(baseEdge[key],accentEdge[key],weight);
  }
}
export function disposeSlide(group:THREE.Group){
  const obj=live.get(group);if(!obj)return;
  const entry=library.get(obj.key);
  if(entry&&--entry.refs===0){
    entry.alive=false;entry.mat.dispose();entry.texture?.dispose();library.delete(obj.key);
  }
  obj.face.dispose();obj.edge.dispose();
  group.traverse(child=>{if(child instanceof THREE.InstancedMesh)child.dispose()});
  live.delete(group);
}
function guideExtrusion(len:number,side:number){
  const shape=new THREE.Shape();
  const p=side>0?guideProfile:guideProfile.map(([x,y])=>[-x,y]).reverse();
  p.forEach(([x,y],i)=>i?shape.lineTo(x,y):shape.moveTo(x,y));shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:len-.012,bevelEnabled:true,bevelThickness:.006,bevelSize:.005,bevelSegments:3});
  g.translate(0,0,-(len-.012)/2);return brushedAlongRail(g);
}
const pulleyRadius=.105, toothHeight=.016, axleHeight=conveyorTrack.topY-pulleyRadius-toothHeight;
type Drive={links:THREE.InstancedMesh; drums:THREE.Mesh[]; span:number; pitch:number; last:number};
const drives=new Map<THREE.Group,Drive>();
const treadMatrix=new THREE.Matrix4();
function alongAxle(profile:THREE.Shape,width:number){
  return new THREE.ExtrudeGeometry(profile,{depth:width,bevelEnabled:false,curveSegments:12})
    .translate(0,0,-width/2).rotateY(-Math.PI/2);
}
function acrossRails(geo:THREE.BufferGeometry){
  return mergeGeometries([geo.clone().translate(-runnerX,0,0),geo.translate(runnerX,0,0)]);
}
function installConveyor(holder:THREE.Group,length:number){
  const span=length-.40, circumference=2*span+2*Math.PI*pulleyRadius;
  const count=Math.round(circumference/.178),pitch=circumference/count;
  const profile=new THREE.Shape(),half=span/2,coreRadius=pulleyRadius-.012;
  profile.moveTo(-half,coreRadius);profile.lineTo(half,coreRadius);
  profile.absarc(half,0,coreRadius,Math.PI/2,-Math.PI/2,true);
  profile.lineTo(-half,-coreRadius);profile.absarc(-half,0,coreRadius,-Math.PI/2,Math.PI/2,true);
  const core=mesh(geometry('timing belt backing '+length,()=>acrossRails(alongAxle(profile,conveyorTrack.width-.008))),dark(),[0,axleHeight,0]);
  core.castShadow=false;holder.add(core);
  const rib=new THREE.Shape();
  rib.moveTo(-pitch*.43,-.015);rib.lineTo(pitch*.43,-.015);rib.lineTo(pitch*.35,.009);
  rib.lineTo(pitch*.26,toothHeight);rib.lineTo(-pitch*.32,toothHeight);rib.closePath();
  const links=new THREE.InstancedMesh(geometry('paired timing belt teeth '+length,()=>acrossRails(alongAxle(rib,conveyorTrack.width))),
    material('belt graphite',()=>new THREE.MeshStandardMaterial({color:0x808c95,metalness:.67,roughness:.36})),count);
  const treadColor=new THREE.Color(0xd4d6d7),spliceColor=new THREE.Color(0xffffff);
  for(let i=0;i<count;i++)links.setColorAt(i,i%9===0?spliceColor:treadColor);
  links.name='Conveyor treads';links.receiveShadow=true;links.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  // Both loops occupy the same fixed envelope at every phase.
  links.frustumCulled=false;
  holder.add(links);
  const pulley=geometry('conveyor pulleys',()=>{
    const s=new THREE.Shape();
    for(let i=0;i<48;i++){
      const angle=i*2*Math.PI/48,r=i%4===1||i%4===2?pulleyRadius:coreRadius-.011;
      if(i===0)s.moveTo(r,0);else s.lineTo(r*Math.cos(angle),r*Math.sin(angle));
    }
    s.closePath();
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3,cut=new THREE.Path();
      cut.absarc(.055*Math.cos(a),.055*Math.sin(a),.019,0,2*Math.PI,true);s.holes.push(cut);
    }
    return acrossRails(alongAxle(s,conveyorTrack.width+.018));
  });
  const drums=[-half,half].map(z=>{
    const drum=mesh(pulley,chrome(),[0,axleHeight,z]);drum.name='Conveyor pulley';
    drum.castShadow=false;holder.add(drum);return drum;
  });
  drives.set(holder,{links,drums,span,pitch,last:NaN});
  setConveyorPosition(holder,0);
}
export function setConveyorPosition(holder:THREE.Group,travel:number){
  const drive=drives.get(holder);
  if(!drive||drive.last===travel)return;
  drive.last=travel;
  const {links,drums,span,pitch}=drive,arc=Math.PI*pulleyRadius;
  // Follow each tread around the loop so the brighter splice plates travel with the slides.
  const circumference=links.count*pitch,offset=THREE.MathUtils.euclideanModulo(travel,circumference);
  for(let i=0;i<links.count;i++){
    const d=(i*pitch+offset)%circumference;
    let y=pulleyRadius,z=d-span/2,angle=0;
    if(d>=span && d<span+arc){
      angle=(d-span)/pulleyRadius;
      y=pulleyRadius*Math.cos(angle);z=span/2+pulleyRadius*Math.sin(angle);
    }else if(d>=span+arc && d<2*span+arc){
      angle=Math.PI;y=-pulleyRadius;z=span/2-(d-span-arc);
    }else if(d>=2*span+arc){
      angle=Math.PI+(d-2*span-arc)/pulleyRadius;
      y=pulleyRadius*Math.cos(angle);z=-span/2+pulleyRadius*Math.sin(angle);
    }
    treadMatrix.makeRotationX(angle).setPosition(0,axleHeight+y,z);
    links.setMatrixAt(i,treadMatrix);
  }
  links.instanceMatrix.needsUpdate=true;
  for(const drum of drums)drum.rotation.x=travel/pulleyRadius;
}
export function createHolder(railLength=8.8){
  const g=new THREE.Group();g.name='Precision-ground parallel rails';
  const length=Math.max(2,railLength);
  const screw=geometry('rail fastener',torx);
  const washer=geometry('rail washer',()=>new THREE.CylinderGeometry(.096,.099,.022,48));
  const socket=geometry('rail fastener shadow',()=>new THREE.CylinderGeometry(.079,.079,.026,40));
  for(const x of [-runnerX,runnerX]){
    const side=Math.sign(x);
    const frame=geometry('extruded track '+side+' '+length,()=>guideExtrusion(length,side));
    g.add(mesh(frame,steel(),[x,0,0]));
    for(let j=0;j<Math.ceil(length/2.4);j++){
      const z=-length/2+.54+j*2.4;if(z>length/2-.25)continue;
      const plate=mesh(washer,steel(),[x+side*.764,-.131,z]);plate.rotation.z=Math.PI/2;
      const backing=mesh(socket,dark(),[x+side*.779,-.131,z]);backing.rotation.z=Math.PI/2;
      const head=mesh(screw,chrome(),[x+side*.790,-.131,z]);head.rotation.y=side*Math.PI/2;head.scale.setScalar(1.56);
      g.add(plate,backing,head);
    }
  }
  installConveyor(g,length);
  return g;
}
export function disposeArchiveModels(){
  for(const drive of drives.values())drive.links.dispose();
  drives.clear();
  for(const group of Array.from(live.keys()))disposeSlide(group);
  shapeCache.forEach(g=>g.dispose());shapeCache.clear();
  stock.forEach(m=>m.dispose());stock.clear();photos.forEach(t=>t.dispose());photos.clear();photoReady.clear();brushing?.dispose();brushing=undefined;
  fallbackPrints.forEach(t=>t.dispose());fallbackPrints.clear();
}
