/* Small local WebGL renderer: real geometry, camera matrices, lighting and depth. */
'use strict';
const Space3D = (() => {
  const multiply = (a,b) => {
    const out = new Float32Array(16);
    for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)out[c*4+r]+=a[k*4+r]*b[c*4+k];
    return out;
  };
  const norm = a => {const n=Math.hypot(...a)||1;return a.map(v=>v/n);};
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const dot = (a,b) => a.reduce((sum,v,i)=>sum+v*b[i],0);
  function camera(eye,target) {
    const z=norm(eye.map((v,i)=>v-target[i])),x=norm(cross([0,1,0],z)),y=cross(z,x);
    return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1]);
  }
  function projection(aspect) {
    const f=1/Math.tan(Math.PI/7),near=.1,far=90;
    return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
  }
  function model(position,scale,rotation) {
    const [x,y,z]=rotation,[sx,cx,sy,cy,sz,cz]=[Math.sin(x),Math.cos(x),Math.sin(y),Math.cos(y),Math.sin(z),Math.cos(z)];
    const rx=new Float32Array([1,0,0,0,0,cx,sx,0,0,-sx,cx,0,0,0,0,1]);
    const ry=new Float32Array([cy,0,-sy,0,0,1,0,0,sy,0,cy,0,0,0,0,1]);
    const rz=new Float32Array([cz,sz,0,0,-sz,cz,0,0,0,0,1,0,0,0,0,1]);
    const result=multiply(ry,multiply(rx,rz));
    for(let c=0;c<3;c++)for(let r=0;r<3;r++)result[c*4+r]*=scale[c];
    result[12]=position[0];result[13]=position[1];result[14]=position[2];return result;
  }
  function geometry(kind) {
    const vertices=[],normals=[],indices=[];
    const vertex=(p,n)=>{vertices.push(...p);normals.push(...n);};
    if(kind==='box') {
      const faces=[[[1,0,0],[1,-1,-1],[1,1,-1],[1,1,1],[1,-1,1]],[[-1,0,0],[-1,-1,1],[-1,1,1],[-1,1,-1],[-1,-1,-1]],[[0,1,0],[-1,1,-1],[-1,1,1],[1,1,1],[1,1,-1]],[[0,-1,0],[-1,-1,1],[-1,-1,-1],[1,-1,-1],[1,-1,1]],[[0,0,1],[1,-1,1],[1,1,1],[-1,1,1],[-1,-1,1]],[[0,0,-1],[-1,-1,-1],[-1,1,-1],[1,1,-1],[1,-1,-1]]];
      for(const face of faces){const base=vertices.length/3;for(let j=1;j<=4;j++)vertex(face[j].map(v=>v*.5),face[0]);indices.push(base,base+1,base+2,base,base+2,base+3);}
    } else if(kind==='sphere'||kind==='torus') {
      const rows=kind==='sphere'?14:8,cols=28;
      for(let r=0;r<=rows;r++)for(let c=0;c<=cols;c++){
        const a=c/cols*Math.PI*2,b=r/rows*(kind==='sphere'?Math.PI:Math.PI*2);
        if(kind==='sphere'){const n=[Math.sin(b)*Math.cos(a),Math.cos(b),Math.sin(b)*Math.sin(a)];vertex(n,n);}
        else {const n=[Math.cos(b)*Math.cos(a),Math.sin(b),Math.cos(b)*Math.sin(a)];vertex([(1+.07*Math.cos(b))*Math.cos(a),.07*Math.sin(b),(1+.07*Math.cos(b))*Math.sin(a)],n);}
      }
      for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const base=r*(cols+1)+c;indices.push(base,base+1,base+cols+2,base,base+cols+2,base+cols+1);}
    } else {
      const count=20;
      for(let c=0;c<=count;c++){
        const a=c/count*Math.PI*2,x=Math.cos(a),z=Math.sin(a),top=kind==='cone'?0:1;
        vertex([x,-.5,z],norm([x,kind==='cone'?1:0,z]));vertex([top*x,.5,top*z],norm([x,kind==='cone'?1:0,z]));
      }
      for(let c=0;c<count;c++){const b=c*2;indices.push(b,b+1,b+3,b,b+3,b+2);}
      for(const y of [-.5,.5]){const base=vertices.length/3,radius=kind==='cone'&&y===.5?0:1;vertex([0,y,0],[0,Math.sign(y),0]);for(let c=0;c<=count;c++){const a=c/count*Math.PI*2;vertex([Math.cos(a)*radius,y,Math.sin(a)*radius],[0,Math.sign(y),0]);}for(let c=0;c<count;c++)indices.push(base,base+c+1,base+c+2);}
    }
    return {vertices,normals,indices};
  }
  function create(canvas) {
    const gl=canvas.getContext('webgl',{antialias:true,alpha:false,preserveDrawingBuffer:true});
    if(!gl){finishGame('当前设备未启用 WebGL，请在浏览器中开启硬件加速后重试');return null;}
    const compile=(type,source)=>{const shader=gl.createShader(type);gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(shader));return shader;};
    const vs=compile(gl.VERTEX_SHADER,'attribute vec3 aPosition;attribute vec3 aNormal;uniform mat4 uModel;uniform mat4 uVP;uniform mat3 uNormal;varying vec3 vNormal;varying vec3 vWorld;void main(){vec4 p=uModel*vec4(aPosition,1.0);vWorld=p.xyz;vNormal=normalize(uNormal*aNormal);gl_Position=uVP*p;}');
    const fs=compile(gl.FRAGMENT_SHADER,'precision mediump float;varying vec3 vNormal;varying vec3 vWorld;uniform vec3 uColor;uniform vec3 uEye;uniform float uGlow;void main(){vec3 n=normalize(vNormal);float diffuse=max(dot(n,normalize(vec3(-0.6,1.0,0.7))),0.0);float rim=pow(1.0-max(dot(n,normalize(uEye-vWorld)),0.0),3.0)*0.15;vec3 color=uColor*(0.3+diffuse*0.7+uGlow*0.65)+vec3(rim*0.5,rim*0.8,rim);float fog=smoothstep(20.0,65.0,length(uEye-vWorld));gl_FragColor=vec4(mix(color,vec3(0.035,0.06,0.12),fog),1.0);}');
    const program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    const uniforms=Object.fromEntries(['Model','VP','Normal','Color','Eye','Glow'].map(name=>[name,gl.getUniformLocation(program,'u'+name)]));
    const attrs={position:gl.getAttribLocation(program,'aPosition'),normal:gl.getAttribLocation(program,'aNormal')};
    const meshes={};
    for(const kind of ['box','sphere','torus','cylinder','cone']){
      const data=geometry(kind),buffers=[];
      for(const array of [data.vertices,data.normals,data.indices]){const buffer=gl.createBuffer();const index=buffers.length===2;gl.bindBuffer(index?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER,buffer);gl.bufferData(index?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER,index?new Uint16Array(array):new Float32Array(array),gl.STATIC_DRAW);buffers.push(buffer);}
      meshes[kind]={buffers,count:data.indices.length};
    }
    let vp,eye=[8,8,10],alive=true;
    const resize=()=>{const ratio=Math.min(devicePixelRatio||1,2),w=Math.round(canvas.clientWidth*ratio),h=Math.round(canvas.clientHeight*ratio);if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}gl.viewport(0,0,w,h);};
    function begin(cameraPosition=[8,8,10],target=[0,0,0]) {
      if(!alive)return;resize();eye=cameraPosition;vp=multiply(projection(canvas.width/canvas.height),camera(eye,target));
      gl.useProgram(program);gl.enable(gl.DEPTH_TEST);gl.clearColor(.035,.06,.12,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.uniformMatrix4fv(uniforms.VP,false,vp);gl.uniform3fv(uniforms.Eye,eye);
    }
    function draw(kind,position,scale,color,rotation=[0,0,0],glow=0) {
      if(!alive)return;const mesh=meshes[kind],m=model(position,scale,rotation);
      const normal=new Float32Array(9);for(let c=0;c<3;c++)for(let r=0;r<3;r++)normal[c*3+r]=m[c*4+r]/(scale[c]*scale[c]||1);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[0]);gl.vertexAttribPointer(attrs.position,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(attrs.position);
      gl.bindBuffer(gl.ARRAY_BUFFER,mesh.buffers[1]);gl.vertexAttribPointer(attrs.normal,3,gl.FLOAT,false,0,0);gl.enableVertexAttribArray(attrs.normal);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.buffers[2]);gl.uniformMatrix4fv(uniforms.Model,false,m);gl.uniformMatrix3fv(uniforms.Normal,false,normal);gl.uniform3fv(uniforms.Color,color);gl.uniform1f(uniforms.Glow,glow);gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
    }
    function beam(from,to,color,radius=.035){const delta=to.map((v,i)=>v-from[i]),length=Math.hypot(...delta),center=from.map((v,i)=>(v+to[i])/2);draw('cylinder',center,[radius,length,radius],color,[Math.acos(Math.max(-1,Math.min(1,delta[1]/length))),Math.atan2(delta[0],delta[2]),0],.65);}
    function project(point){if(!vp)return{x:-100,y:-100};const q=[...point,1],p=[0,0,0,0];for(let r=0;r<4;r++)for(let c=0;c<4;c++)p[r]+=vp[c*4+r]*q[c];return{x:(p[0]/p[3]+1)*canvas.clientWidth/2,y:(1-p[1]/p[3])*canvas.clientHeight/2};}
    const dispose=()=>{if(!alive)return;alive=false;for(const mesh of Object.values(meshes))mesh.buffers.forEach(buffer=>gl.deleteBuffer(buffer));gl.deleteProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);gl.getExtension('WEBGL_lose_context')?.loseContext();};
    modeCleanups.push(dispose);
    return {gl,begin,draw,beam,project,dispose};
  }
  return {create};
})();
