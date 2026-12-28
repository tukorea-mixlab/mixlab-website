// Sample the original MIX mark, stopping in the gap between M and I.
// Distance to its edge gives the M a rounded front and back in object space.
function logoCloud(count:number,logo:HTMLImageElement) {
  const w=170,h=160;
  const mask=document.createElement('canvas');
  mask.width=w;mask.height=h;
  const ctx=mask.getContext('2d')!;
  ctx.drawImage(logo,0,0,400,h);
  const alpha=ctx.getImageData(0,0,w,h).data;
  const depth=new Float32Array(w*h);
  for(let i=0;i<depth.length;i++)if(alpha[4*i+3]>128)depth[i]=w;
  for(const step of [1,-1]){
    for(let i=step>0?w:depth.length-w-1;i>=w&&i<depth.length-w;i+=step){
      if(!depth[i])continue;
      const up=i-step*w;
      depth[i]=Math.min(depth[i],depth[i-step]+1,depth[up]+1,depth[up-1]+1.414,depth[up+1]+1.414);
    }
  }
  const inside:number[]=[],edge:number[]=[];
  for(let i=0;i<depth.length;i++){
    if(!depth[i])continue;
    inside.push(i);
    if(depth[i]<=2)edge.push(i);
    depth[i]=Math.sqrt(22**2-Math.max(0,22-depth[i])**2);
  }
  // Position, random phase and the normal of the rounded surface.
  const points=new Float32Array(count*7);
  let seed=123456;
  function random(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
  for(let i=0;i<count;i++){
    // Distribute points over the sides as well as the two faces. The thin
    // outline in the source mask becomes a broad surface at an oblique angle.
    const flank=i%5===0;
    const pool=flank?edge:inside;
    const k=pool[Math.floor(random()*pool.length)];
    const scatter=random()**8;
    const z=depth[k]/80*(random()<.7?1:-1);
    const j=i*7;
    points[j]=(k%w+random()-90)/80+scatter*(random()-.5)*.48;
    points[j+1]=(80-Math.floor(k/w)-random())/80+scatter*(random()-.5)*.48;
    points[j+2]=z*(flank?random():1-random()**5)+scatter*(random()-.5)*.38;
    points[j+3]=random();
    const nx=depth[k-3]-depth[k+3],ny=depth[k+3*w]-depth[k-3*w];
    const length=Math.sqrt(nx*nx+ny*ny+36);
    points[j+4]=nx/length;
    points[j+5]=ny/length;
    points[j+6]=(z>0?6:-6)/length;
  }
  return points;
}

// Orbit around a three-quarter view. The camera and the light stay in world space.
function pose(m:Float32Array,t=0,x=0,y=0,travel=0){
  const yaw=.58+.15*Math.sin(t*.84)-.27*x+.4*travel;
  const pitch=-.36+.09*Math.sin(t*.67)+.19*y-.35*travel;
  const roll=.075+.045*Math.sin(t)+.1*travel;
  const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch);
  const e=Math.cos(roll),f=Math.sin(roll);
  m[0]=e*a+f*d*b; m[3]=-f*c; m[6]=-e*b+f*d*a;
  m[1]=f*a-e*d*b; m[4]=e*c;  m[7]=-f*b-e*d*a;
  m[2]=c*b;        m[5]=d;    m[8]=c*a;
}

const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec4 dotData;
layout(location=1) in vec3 normal;
uniform mat3 pose;
uniform float time, phase, transfer;
uniform vec2 size, samples;
uniform vec3 cursor;
uniform sampler2D picture, previous;
out vec4 ink;
mat2 rotate(float a){
  float c=cos(a),s=sin(a);
  return mat2(c,s,-s,c);
}
void main(){
  vec3 p=dotData.xyz;
  float seed=dotData.w;
  float side=min(size.x,size.y);
  float t=time*.65;
  float noise=.54*sin(t*2.1+seed*128.)+.46*sin(t+dotData.z*13.);
  p.z+=.023*noise;
  p=pose*p;
  vec3 n=pose*normal;
  float projection=.92/(1.-.27*p.z);
  // Offset the larger, nearer lobe so the projected silhouette stays centred.
  vec2 loose=p.xy*(projection+.012*noise)-vec2(.064,.031);
  loose.y+=.016*sin(t*1.6+p.x*3.);
  vec2 delta=loose-cursor.xy;
  float touch=cursor.z*exp(-dot(delta,delta)*10.);
  loose+=rotate(.7)*delta*touch*(.56+seed);
  loose+=.012*vec2(sin(seed*97.+t),cos(seed*37.+t*1.7));
  vec3 view=normalize(vec3(0.,0.,3.7)-p);
  float facing=dot(n,view);
  float light=dot(n,vec3(-.52,.79,.32))+.08*noise;
  vec3 color=mix(vec3(.16,.23,.74),vec3(.22,.32,1.),smoothstep(-.53,.55,light));
  color=mix(color,vec3(.47,.61,1.),smoothstep(.46,1.,light));
  float flank=1.-smoothstep(.32,.85,abs(normal.z));
  // Keep the denser side particles close to the face's apparent colour on white.
  color=mix(color,vec3(.34,.44,1.),flank*.84);
  float opacity=(.68+.27*seed)*mix(.14,1.,smoothstep(-.4,.25,facing));
  float width=(.0018+.0027*seed)*projection*side*304./samples.x;
  // Steep flanks have fewer points per projected area than the face.
  width*=1.+.08*flank+.22*(1.-smoothstep(-.6,.35,light));
  vec2 pos=loose*side/size;
  opacity*=1.-smoothstep(.845,.998,max(abs(pos.x),abs(pos.y)));
  if(phase>0.){
    vec2 uv=(vec2(mod(float(gl_VertexID),samples.x),floor(float(gl_VertexID)/samples.x))+.5)/samples;
    vec2 end=(uv-.5)*vec2(2.,-2.);
    vec4 photo=texture(picture,uv);
    if(transfer<1.){
      // Each point travels from the outgoing print into the next one, skipping the logo.
      float delay=.19*uv.x+.12*seed;
      float u=smoothstep(delay,.69+delay,transfer);
      float burst=sin(3.14159*u);
      vec2 drift=vec2(cos(seed*281.),sin(seed*281.))*(.045+.23*seed);
      drift.y+=.08*sin(uv.x*7.+u*2.);
      vec4 before=texture(previous,uv);
      float blend=smoothstep(.2,.8,u);
      float alpha=mix(before.a,photo.a,blend);
      vec3 rgb=mix(before.rgb*before.a,photo.rgb*photo.a,blend)/max(alpha,.001);
      gl_Position=vec4(end+burst*drift*side/size,0.,1.);
      gl_PointSize=max(1.,(1.62-.64*burst)*size.x/samples.x);
      ink=vec4(mix(rgb,vec3(.32,.42,1.),.36*burst),alpha);
      return;
    }
    float arrival=smoothstep(.16*seed,.795+.12*seed,phase);
    float twist=sin(arrival*3.14159);
    pos=mix(rotate(twist*(seed-.4)*1.2)*pos,end,arrival);
    pos+=.1*twist*vec2(noise,seed-.5);
    color=mix(color,photo.rgb,smoothstep(.24,.91,arrival));
    opacity=mix(opacity,photo.a,smoothstep(.38,.93,arrival));
    width=mix(width,1.62*size.x/samples.x,arrival);
  }
  gl_Position=vec4(pos,0.,1.);
  gl_PointSize=max(1.,width);
  ink=vec4(color,opacity);
}`;
const fragment=`#version 300 es
precision mediump float;
in vec4 ink;
out vec4 result;
void main(){
  float mask=1.-smoothstep(.30,.5,length(gl_PointCoord-.5));
  result=vec4(ink.rgb,ink.a*mask);
}`;

export function createField(canvas:HTMLCanvasElement,logo:HTMLImageElement) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:false,depth:false});
  const cols=!gl?88:canvas.clientWidth<520?192:304;
  const rows=Math.round(cols*canvas.clientHeight/Math.max(1,canvas.clientWidth));
  const points=logoCloud(cols*rows,logo);
  const matrix=new Float32Array(9);
  function samplePhoto(image:HTMLImageElement,width:number,height:number){
    const sample=document.createElement('canvas');
    sample.width=cols;sample.height=rows;
    const ctx=sample.getContext('2d')!;
    const s=Math.max(cols*width/image.naturalWidth,rows*height/image.naturalHeight);
    const w=image.naturalWidth*s,h=image.naturalHeight*s;
    ctx.rect(cols*(1-width)*.5,rows*(1-height)*.5,cols*width,rows*height);
    ctx.clip();
    ctx.drawImage(image,(cols-w)*.5,(rows-h)*.5,w,h);
    return sample;
  }
  if(!gl){
    // Smaller, idle-free point grid for browsers without WebGL 2.
    const ctx=canvas.getContext('2d');
    if(!ctx)return;
    const s=Math.min(canvas.width,canvas.height)*.5,step=canvas.width/cols;
    pose(matrix);
    const axis=(i:number,a:number)=>points[i]*matrix[a]+points[i+1]*matrix[a+3]+points[i+2]*matrix[a+6];
    const dots=Array.from({length:cols*rows},(_,i)=>{
      const j=i*7,scale=s*.92/(1-.27*axis(j,2)),seed=points[j+3];
      return {x:canvas.width*.5+axis(j,0)*scale-s*.064,y:canvas.height*.5-axis(j,1)*scale+s*.031,
        dx:Math.cos(seed*281)*s*.22,dy:Math.sin(seed*281)*s*.22,seed,alpha:axis(j+4,2)<0 ? .12 : .72};
    });
    let current:string[]=[],prior:string[]=[];
    return {
      continuous:false,
      setPhoto(image:HTMLImageElement,width:number,height:number){
        const rgba=samplePhoto(image,width,height).getContext('2d')!.getImageData(0,0,cols,rows).data;
        prior=current;
        current=dots.map((_,i)=>rgba[4*i+3]>64?'rgb('+rgba[4*i]+','+rgba[4*i+1]+','+rgba[4*i+2]+')':'');
      },
      draw(_time:number,phase:number,_x:number,_y:number,_strength:number,_scroll:number,progress:number){
        ctx.clearRect(0,0,canvas.width,canvas.height);
        const t=phase*phase*(3-2*phase),burst=Math.sin(Math.PI*Math.min(t,progress));
        const size=step*(.55+.5*t-.4*burst);
        dots.forEach((dot,i)=>{
          const color=dot.seed>t?'#526cff':progress<dot.seed?prior[i]:current[i];
          if(!color)return;
          ctx.fillStyle=color;
          ctx.globalAlpha=dot.alpha+(1-dot.alpha)*t;
          ctx.fillRect(dot.x*(1-t)+(i%cols)*step*t+dot.dx*burst,
            dot.y*(1-t)+Math.floor(i/cols)*step*t+dot.dy*burst,size,size);
        });
      },
      dispose(){},
    };
  }
  const program=gl.createProgram();
  const buffer=gl.createBuffer(), textures=[gl.createTexture(),gl.createTexture()];
  const dispose=()=>{textures.forEach(texture=>gl.deleteTexture(texture));gl.deleteBuffer(buffer);gl.deleteProgram(program)};
  if(!program||!buffer||textures.some(texture=>!texture)){dispose();return}
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]] as const){
    const shader=gl.createShader(type);
    if(!shader){dispose();return}
    gl.shaderSource(shader,source);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
    console.warn(gl.getProgramInfoLog(program));dispose();return;
  }
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.bufferData(gl.ARRAY_BUFFER,points,gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,28,0);
  gl.enableVertexAttribArray(1);
  gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,16);
  textures.forEach((texture,i)=>{
    gl.activeTexture(gl.TEXTURE0+i);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  });
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  const loc=(name:string)=>gl.getUniformLocation(program,name);
  const time=loc('time'),phase=loc('phase'),size=loc('size'),cursor=loc('cursor'),orientation=loc('pose');
  const transfer=loc('transfer'),picture=loc('picture'),previous=loc('previous');
  let slot=0;
  gl.uniform2f(loc('samples'),cols,rows);
  return {
    continuous:true,
    setPhoto(image:HTMLImageElement,width:number,height:number) {
      const sample=samplePhoto(image,width,height);
      gl.uniform1i(previous,slot);
      slot=1-slot;
      gl.uniform1i(picture,slot);
      gl.activeTexture(gl.TEXTURE0+slot);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,sample);
    },
    draw(now:number,amount:number,x:number,y:number,strength:number,scroll:number,progress:number){
      gl.viewport(0,0,canvas.width,canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(time,now);
      gl.uniform1f(phase,amount);
      gl.uniform1f(transfer,progress);
      pose(matrix,now*.65,x,y,scroll);
      gl.uniformMatrix3fv(orientation,false,matrix);
      gl.uniform2f(size,canvas.width,canvas.height);
      gl.uniform3f(cursor,x,y,strength);
      gl.drawArrays(gl.POINTS,0,cols*rows);
    },
    dispose,
  };
}
