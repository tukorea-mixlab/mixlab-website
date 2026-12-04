import * as THREE from 'three';

// Colour-pass materials share this switch only while filling the private HDR buffer.
export const archiveToneMask={value:0};

// World point focus follows the selected slide's upright XY plane along the straight Z rails.
// Passing a number instead uses a conventional camera-space focus distance.
export function createArchiveFocus(renderer:THREE.WebGLRenderer){
  const size=new THREE.Vector2(), css=new THREE.Vector2(), inversePV=new THREE.Matrix4();
  const offsets=Array.from({length:12},()=>new THREE.Vector2());
  const uniforms={
    frame:{value:null as THREE.Texture|null}, depthMap:{value:null as THREE.Texture|null},
    invPV:{value:inversePV}, offsets:{value:offsets}, focus:{value:0},
    range:{value:new THREE.Vector2()}, strength:{value:0}, taps:{value:12}, planeFocus:{value:true},
  };
  const post=new THREE.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,blending:THREE.NoBlending,toneMapped:true,
    vertexShader:`
      varying vec2 screenUV;
      void main(){screenUV=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 screenUV;
      uniform sampler2D frame, depthMap;
      uniform mat4 invPV;
      uniform float focus, strength, taps;
      uniform vec2 range, offsets[12];
      uniform bool planeFocus;

      float fromFocus(vec2 p,float depth){
        if(planeFocus){
          vec4 v=invPV*vec4(p*2.-1.,depth*2.-1.,1.);
          return v.z/v.w-focus;
        }
        float viewDistance=range.x*range.y/(range.y-depth*(range.y-range.x));
        return focus-viewDistance;
      }
      vec3 displayLinear(vec2 p,float depth){
        vec4 s=texture2D(frame,p);
        // Opaque unlit photographs write alpha zero to this off-screen target. Keep the
        // original print values, even under the bloom of a bright metal highlight.
        #ifdef TONE_MAPPING
        if(depth<.999999 && s.a>0.) s.rgb=mix(s.rgb,toneMapping(s.rgb),s.a);
        #endif
        return s.rgb;
      }
      void main(){
        float d=texture2D(depthMap,screenUV).x;
        float offset=fromFocus(screenUV,d);
        float radius=smoothstep(.31,2.65,abs(offset))*(offset>0.?5.0:3.4)*strength;
        vec3 sum=displayLinear(screenUV,d);
        if(radius>.32){
          float total=1.;
          // Disk gather with a soft depth gate: do not smear the selected, sharp plate
          // onto another slide behind it. Pixel offsets are in CSS pixels.
          for(int i=0;i<12;i++){
            if(float(i)>=taps)break;
            vec2 uv=clamp(screenUV+offsets[i]*radius,vec2(0.),vec2(1.));
            float tapDepth=texture2D(depthMap,uv).x;
            float weight=1.;
            if(offset<-.35) weight=mix(.06,1.,smoothstep(.18,.78,abs(fromFocus(uv,tapDepth))));
            sum+=weight*displayLinear(uv,tapDepth);
            total+=weight;
          }
          sum/=total;
        }
        gl_FragColor=vec4(sum,1.);
        #include <colorspace_fragment>
      }
    `,
  });
  const triangle=new THREE.BufferGeometry();
  triangle.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const quad=new THREE.Mesh(triangle,post);quad.frustumCulled=false;
  const screen=new THREE.Scene();screen.add(quad);
  const screenCamera=new THREE.Camera();
  let target:THREE.WebGLRenderTarget|undefined;
  const supportsHDR=renderer.extensions.has('EXT_color_buffer_float');
  let supported=false;
  // The canvas itself is opaque. In the HDR offscreen texture we can use the spare alpha
  // channel to carry whether each unlit photo bypassed the renderer's tone mapper.
  // Save the original state for disposal. The main scene and its shadows are rendered once.
  const marked=new Map<THREE.MeshBasicMaterial,{opacity:number;blending:THREE.Blending}>();
  let previousScene:THREE.Scene|undefined;
  function markPrints(scene:THREE.Scene){
    scene.traverse(o=>{
      if(!(o instanceof THREE.Mesh))return;
      const mats=Array.isArray(o.material)?o.material:[o.material];
      for(const m of mats){
        if(m instanceof THREE.MeshBasicMaterial && !m.toneMapped && !m.transparent
            && m.opacity===1 && m.blending===THREE.NormalBlending && !marked.has(m)){
          marked.set(m,{opacity:m.opacity,blending:m.blending});
          // NoBlending writes RGB and A directly while keeping the print opaque to depth tests.
          m.blending=THREE.NoBlending;m.opacity=0;m.needsUpdate=true;
        }
      }
    });
    previousScene=scene;
  }
  function restorePrints(){
    marked.forEach((v,m)=>{m.opacity=v.opacity;m.blending=v.blending;m.needsUpdate=true});
    marked.clear();previousScene=undefined;
  }
  function resize(){
    renderer.getDrawingBufferSize(size);
    renderer.getSize(css);
    supported=supportsHDR && size.x>=360 && size.y>=240;
    // Keep native UHD/4K crisp. Supersampled or 8K canvases resolve through a 4K buffer.
    const budget=Math.min(1,Math.min(4096,renderer.capabilities.maxTextureSize)/Math.max(size.x,size.y),Math.sqrt(8847360/(size.x*size.y)));
    size.multiplyScalar(budget).floor();uniforms.taps.value=size.x*size.y>4200000?6:12;
    // Same disk and depth gate at every resolution; compute tap offsets once per resize.
    offsets.forEach((v,i)=>{
      const n=i+.5, angle=n*2.399963, length=Math.sqrt(n/uniforms.taps.value);
      v.set(Math.cos(angle)*length/Math.max(1,css.x),Math.sin(angle)*length/Math.max(1,css.y));
    });
    if(!supported){
      target?.dispose();target=undefined;restorePrints();return;
    }
    target?.setSize(size.x,size.y);
  }
  resize();
  function render(scene:THREE.Scene,camera:THREE.PerspectiveCamera,focusAt:THREE.Vector3|number,amount:number){
    if(!supported||amount<=.01){
      if(previousScene)restorePrints();
      archiveToneMask.value=0;renderer.render(scene,camera);return;
    }
    if(!target){
      const depth=new THREE.DepthTexture(size.x,size.y,THREE.UnsignedIntType);
      target=new THREE.WebGLRenderTarget(size.x,size.y,{type:THREE.HalfFloatType,
        colorSpace:THREE.LinearSRGBColorSpace,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter,
        depthTexture:depth,depthBuffer:true,stencilBuffer:false,samples:size.x*size.y<=1800000?2:0});
      uniforms.frame.value=target.texture;uniforms.depthMap.value=depth;
    }
    if(previousScene!==scene){restorePrints();markPrints(scene);}
    const old=renderer.getRenderTarget();
    renderer.setRenderTarget(target);
    archiveToneMask.value=1;
    try{renderer.render(scene,camera)}finally{archiveToneMask.value=0;renderer.setRenderTarget(old)}
    // MatrixWorld is now current even when the caller moved the camera this frame.
    inversePV.multiplyMatrices(camera.matrixWorld,camera.projectionMatrixInverse);
    uniforms.focus.value=typeof focusAt==='number'?focusAt:focusAt.z;
    uniforms.planeFocus.value=typeof focusAt!=='number';
    uniforms.range.value.set(camera.near,camera.far);
    uniforms.strength.value=THREE.MathUtils.clamp(amount,0,1.25);
    renderer.render(screen,screenCamera);
  }
  function dispose(){restorePrints();target?.dispose();triangle.dispose();post.dispose();}
  return {resize,render,dispose};
}
