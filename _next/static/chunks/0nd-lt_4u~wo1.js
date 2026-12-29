(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,37335,e=>{"use strict";var t=e.i(70887),a=e.i(52971),i=e.i(23);e.s(["createWall",0,function(e,o,r,s,n,l){let p=new a.WebGLRenderer({canvas:e,antialias:!0,alpha:!0,powerPreference:"high-performance"}),u=new t.Scene,d=new t.PerspectiveCamera,f=new t.TextureLoader,c=new t.PlaneGeometry(1,1,40,1),m=new t.Color,v={w:{value:500},r:{value:900},bend:{value:1},speed:{value:0},back:{value:m}},h=0,w=s.map(e=>{let a=f.load(e,()=>{h++,l()});a.colorSpace=t.NoColorSpace,a.minFilter=t.LinearMipmapLinearFilter,a.magFilter=t.LinearFilter,a.anisotropy=8;let i=new t.ShaderMaterial({uniforms:{...v,picture:{value:a},turn:{value:0},seen:{value:1},rise:{value:0},away:{value:0}},transparent:!0,depthWrite:!1,vertexShader:`
        varying vec2 at; varying float side; uniform float w, r, bend, speed, turn, rise, away;
        void main() {
          at = uv;
          float x = position.x * w, y = position.y * w / 1.45;
          // Along the wall. When the screen comes to you, it gets flat.
          float a = turn + x / r * bend, flat_ = 1.0 - bend;
          vec3 p = vec3(r * sin(a) + x * flat_ * cos(turn), y, r - r * cos(a) + x * flat_ * sin(turn));
          p.x += sign(turn) * away * w * (0.35 + abs(turn));
          p.z += away * w * abs(turn) * 0.9;
          // A quick turn makes a wave.
          p.y += sin(a * 2.6) * speed * w * 0.07 - rise * w * 0.95;
          p.z -= rise * w * 0.6;
          side = abs(a);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,fragmentShader:`
        varying vec2 at; varying float side; uniform sampler2D picture; uniform float seen, w, bend; uniform vec3 back;
        void main() {
          vec2 size = vec2(w, w / 1.45), p = abs((at - 0.5) * size) - size * 0.5 + w * 0.028;
          float edge = length(max(p, 0.0)) + min(max(p.x, p.y), 0.0) - w * 0.028, soft = max(fwidth(edge), 0.6);
          // The front screen is the main thing. The others go back into the dark.
          float dark = smoothstep(0.24, 1.0, side) * 0.8;
          gl_FragColor = vec4(mix(texture2D(picture, at).rgb, back, dark), seen * (1.0 - smoothstep(-soft, 0.0, edge)));
        }`}),o=new t.Mesh(c,i);return o.frustumCulled=!1,u.add(o),{mesh:o,material:i,texture:a}});return{resize:()=>{let t=e.closest(".v8-hero"),a=e.offsetParent,i=document.documentElement.clientWidth,s=t.offsetHeight,n=r.offsetWidth,l=2.3*n;n&&s&&(e.style.top=`${-a.offsetTop}px`,e.style.width=`${i}px`,e.style.height=`${s}px`,p.setPixelRatio(Math.min(window.devicePixelRatio,2)),p.setSize(i,s,!1),v.w.value=n,v.r.value=1.82*n,m.set(getComputedStyle(e).getPropertyValue("--main").trim()||"#0e3b30").convertLinearToSRGB(),d.fov=360*Math.atan(s/2/l)/Math.PI,d.aspect=i/s,d.near=.05*l,d.far=4*l,d.position.set(0,0,l),d.setViewOffset(i,s,0,s/2-(a.offsetTop+o.offsetTop+o.offsetHeight/2),i,s))},ready:()=>h>0,draw(e,t,a){v.bend.value=1-i.pose.open,v.speed.value=Math.max(-1,Math.min(1,t)),u.position.y=-i.pose.y,u.scale.setScalar(i.pose.size),w.forEach(({mesh:t,material:o},r)=>{let{spot:s,seen:l}=e[r],p=.5>Math.abs(s);o.uniforms.turn.value=s*n*Math.PI*(p?1-Math.min(1,2.5*i.pose.open):1)/180,o.uniforms.away.value=p?0:i.pose.open,o.uniforms.rise.value=a[r],o.uniforms.seen.value=l*i.pose.seen*(p?1:1-i.pose.open)*(1-Math.min(1,1.4*a[r])),t.visible=o.uniforms.seen.value>.002}),p.render(u,d)},stop(){c.dispose(),w.forEach(({material:e,texture:t})=>{e.dispose(),t.dispose()}),p.dispose()}}}])}]);