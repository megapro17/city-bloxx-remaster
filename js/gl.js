// Минимальный WebGL-рендерер извлечённых M3G-мешей (оригинальная геометрия и текстуры)
(function(){
  const RB = window.RB = window.RB || {};
  const M4 = {
    identity(){ return new Float32Array([1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1]); },
    mul(a,b){
      const o = new Float32Array(16);
      for (let c=0;c<4;c++){
        for (let r=0;r<4;r++){
          o[c*4+r] = a[0*4+r]*b[c*4+0] + a[1*4+r]*b[c*4+1] + a[2*4+r]*b[c*4+2] + a[3*4+r]*b[c*4+3];
        }
      }
      return o;
    },
    perspective(fovy, aspect, near, far){
      const f = 1/Math.tan(fovy/2);
      const nf = 1/(near-far);
      return new Float32Array([ f/aspect,0,0,0, 0,f,0,0, 0,0,(far+near)*nf,-1, 0,0,2*far*near*nf,0 ]);
    },
    lookAt(eye, center, up){
      let zx=eye[0]-center[0], zy=eye[1]-center[1], zz=eye[2]-center[2];
      let l=Math.hypot(zx,zy,zz); zx/=l; zy/=l; zz/=l;
      let xx=up[1]*zz-up[2]*zy, xy=up[2]*zx-up[0]*zz, xz=up[0]*zy-up[1]*zx;
      l=Math.hypot(xx,xy,xz); xx/=l; xy/=l; xz/=l;
      let yx=zy*xz-zz*xy, yy=zz*xx-zx*xz, yz=zx*xy-zy*xx;
      return new Float32Array([
        xx,yx,zx,0, xy,yy,zy,0, xz,yz,zz,0,
        -(xx*eye[0]+xy*eye[1]+xz*eye[2]), -(yx*eye[0]+yy*eye[1]+yz*eye[2]), -(zx*eye[0]+zy*eye[1]+zz*eye[2]), 1
      ]);
    },
    translate(x,y,z){ const m=M4.identity(); m[12]=x; m[13]=y; m[14]=z; return m; },
    rotZ(rad){ const c=Math.cos(rad), s=Math.sin(rad); return new Float32Array([c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1]); },
    rotY(rad){ const c=Math.cos(rad), s=Math.sin(rad); return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]); }
  };
  RB.M4 = M4;

  class GLRenderer {
    constructor(canvas){
      this.canvas = canvas;
      this.gl = canvas.getContext('webgl', {alpha:true, antialias:false, premultipliedAlpha:false, preserveDrawingBuffer:true}) ||
                canvas.getContext('experimental-webgl', {alpha:true, antialias:false, premultipliedAlpha:false});
      this.ready = false;
      this.meshes = {};
      this.textures = {};
      this.texLoadState = {};
      if (this.gl) this.initGL();
    }
    initGL(){
      const gl = this.gl;
      const vs = `attribute vec3 aPos; attribute vec2 aUV; attribute vec4 aCol;
        uniform mat4 uMVP; varying vec2 vUV; varying vec4 vCol;
        void main(){ gl_Position = uMVP * vec4(aPos,1.0); vUV = aUV; vCol = aCol; }`;
      const fs = `precision mediump float; varying vec2 vUV; varying vec4 vCol; uniform sampler2D uTex; uniform float uUseTex;
        void main(){ vec4 c; if (uUseTex > 0.5) { c = texture2D(uTex, vUV); } else { c = vCol; } if (c.a < 0.06) discard; gl_FragColor = c; }`;
      const mk = (type,src)=>{ const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s); if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) console.warn('shader',gl.getShaderInfoLog(s)); return s; };
      const prog = gl.createProgram();
      gl.attachShader(prog, mk(gl.VERTEX_SHADER, vs));
      gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) console.warn('program', gl.getProgramInfoLog(prog));
      this.prog = prog;
      this.aPos = gl.getAttribLocation(prog,'aPos');
      this.aUV = gl.getAttribLocation(prog,'aUV');
      this.aCol = gl.getAttribLocation(prog,'aCol');
      this.uMVP = gl.getUniformLocation(prog,'uMVP');
      this.uTex = gl.getUniformLocation(prog,'uTex');
      this.uUseTex = gl.getUniformLocation(prog,'uUseTex');
      this.ready = true;
      this.buildMeshes();
    }
    buildMeshes(){
      if (!window.MESHES) return;
      const gl = this.gl;
      const src = window.MESHES.meshes;
      for (const id of Object.keys(src)){
        const m = src[id];
        const pos = new Float32Array(m.pos);
        const col = new Float32Array(m.col);
        const uv = m.uv ? new Float32Array(m.uv) : new Float32Array((pos.length/3)*2);
        const pBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, pBuf); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
        const cBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cBuf); gl.bufferData(gl.ARRAY_BUFFER, col, gl.STATIC_DRAW);
        const uBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, uBuf); gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);
        const subs = m.subs.map(s=>{
          const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
          gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(s.idx), gl.STATIC_DRAW);
          return { idxBuf: ib, count: s.idx.length, tex: s.tex, diffuse: s.diffuse };
        });
        this.meshes[id] = { pBuf, cBuf, uBuf, subs };
      }
    }
    loadTexture(name, img){
      if (!this.gl) return;
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      // Оригинал (Mesh3D.d.b) задаёт Texture2D.setWrapping(WRAP_CLAMP, WRAP_CLAMP).
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      this.textures[name] = tex;
      this.texLoadState[name] = true;
    }
    resize(w,h){ if (this.canvas.width!==w || this.canvas.height!==h){ this.canvas.width=w; this.canvas.height=h; } }
    clear(){ if (!this.gl) return; const gl=this.gl; gl.viewport(0,0,this.canvas.width,this.canvas.height); gl.clearColor(0,0,0,0); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT); }
    draw(items, cam){
      const gl = this.gl;
      if (!gl || !this.ready) return;
      gl.viewport(0,0,this.canvas.width,this.canvas.height);
      gl.clearColor(0,0,0,0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.disable(gl.CULL_FACE);
      gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.prog);
      const aspect = cam.w / cam.h;
      const P = M4.perspective(cam.fovY, aspect, 10, 10000);
      const V = M4.lookAt([cam.x,cam.y,cam.z],[cam.x,cam.y,0],[0,1,0]);
      const PV = M4.mul(P,V);
      gl.uniform1i(this.uTex, 0);
      gl.activeTexture(gl.TEXTURE0);
      for (const it of items){
        const mesh = this.meshes[String(it.id)];
        if (!mesh) continue;
        let M = M4.translate(it.x||0, it.y||0, it.z||0);
        if (it.rz) M = M4.mul(M, M4.rotZ(it.rz*Math.PI/180));
        if (it.ry) M = M4.mul(M, M4.rotY(it.ry*Math.PI/180));
        const MVP = M4.mul(PV, M);
        gl.uniformMatrix4fv(this.uMVP, false, MVP);
        // attributes
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pBuf); gl.enableVertexAttribArray(this.aPos); gl.vertexAttribPointer(this.aPos,3,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uBuf); gl.enableVertexAttribArray(this.aUV); gl.vertexAttribPointer(this.aUV,2,gl.FLOAT,false,0,0);
        gl.bindBuffer(gl.ARRAY_BUFFER, mesh.cBuf); gl.enableVertexAttribArray(this.aCol); gl.vertexAttribPointer(this.aCol,4,gl.FLOAT,false,0,0);
        for (const sub of mesh.subs){
          const tname = sub.tex ? String(sub.tex).replace(/\.png$/,'') : '';
          const tex = (tname && tname !== 'null') ? this.textures[tname] : null;
          if (tex){
            gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
            gl.uniform1f(this.uUseTex, 1.0);
          } else {
            gl.uniform1f(this.uUseTex, 0.0);
          }
          gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, sub.idxBuf);
          gl.drawElements(gl.TRIANGLES, sub.count, gl.UNSIGNED_SHORT, 0);
        }
      }
    }
  }
  RB.GLRenderer = GLRenderer;
})();
