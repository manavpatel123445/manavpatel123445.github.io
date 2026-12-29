(globalThis.TURBOPACK||(globalThis.TURBOPACK=[])).push(["object"==typeof document?document.currentScript:void 0,72897,e=>{"use strict";let t,i;var n=e.i(70887),a=e.i(52971),r=n;a.UniformsLib.line={worldUnits:{value:1},linewidth:{value:1},resolution:{value:new r.Vector2},dashOffset:{value:0},dashScale:{value:1},dashSize:{value:1},gapSize:{value:1}},a.ShaderLib.line={uniforms:r.UniformsUtils.merge([a.UniformsLib.common,a.UniformsLib.fog,a.UniformsLib.line]),vertexShader:`
		#include <common>
		#include <color_pars_vertex>
		#include <fog_pars_vertex>
		#include <logdepthbuf_pars_vertex>
		#include <clipping_planes_pars_vertex>

		uniform float linewidth;
		uniform vec2 resolution;

		attribute vec3 instanceStart;
		attribute vec3 instanceEnd;

		attribute vec3 instanceColorStart;
		attribute vec3 instanceColorEnd;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#ifdef USE_DASH

			uniform float dashScale;
			attribute float instanceDistanceStart;
			attribute float instanceDistanceEnd;
			varying float vLineDistance;

		#endif

		float trimSegmentAlpha( const in vec4 start, const in vec4 end ) {

			// compute the interpolation factor needed to trim the segment so it terminates
			// between the camera plane and the near plane

			// conservative estimate of the near plane
			float a = projectionMatrix[ 2 ][ 2 ]; // 3nd entry in 3th column
			float b = projectionMatrix[ 3 ][ 2 ]; // 3nd entry in 4th column

			// we need different nearEstimate formula for reversed and default depth buffer
			// a is positive with a reversed depth buffer so it can be used for controlling the code flow
			float nearEstimate = ( a > 0.0 ) ? ( - b / ( a + 1.0 ) ) : ( - 0.5 * b / a );

			return ( nearEstimate - start.z ) / ( end.z - start.z );

		}

		void main() {

			#ifdef USE_COLOR

				vColor.xyz = ( position.y < 0.5 ) ? instanceColorStart : instanceColorEnd;

			#endif

			float aspect = resolution.x / resolution.y;

			// camera space
			vec4 start = modelViewMatrix * vec4( instanceStart, 1.0 );
			vec4 end = modelViewMatrix * vec4( instanceEnd, 1.0 );

			#ifdef USE_DASH

				float lineDistanceStart = dashScale * instanceDistanceStart;
				float lineDistanceEnd = dashScale * instanceDistanceEnd;

			#endif

			#ifdef WORLD_UNITS

				worldStart = start.xyz;
				worldEnd = end.xyz;

			#else

				vUv = uv;

			#endif

			// special case for perspective projection, and segments that terminate either in, or behind, the camera plane
			// clearly the gpu firmware has a way of addressing this issue when projecting into ndc space
			// but we need to perform ndc-space calculations in the shader, so we must address this issue directly
			// perhaps there is a more elegant solution -- WestLangley

			bool perspective = ( projectionMatrix[ 2 ][ 3 ] == - 1.0 ); // 4th entry in the 3rd column

			if ( perspective ) {

				if ( start.z < 0.0 && end.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( start, end );
					end.xyz = mix( start.xyz, end.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceEnd = mix( lineDistanceStart, lineDistanceEnd, alpha );

					#endif

				} else if ( end.z < 0.0 && start.z >= 0.0 ) {

					float alpha = trimSegmentAlpha( end, start );
					start.xyz = mix( end.xyz, start.xyz, alpha );

					#ifdef USE_DASH

						lineDistanceStart = mix( lineDistanceEnd, lineDistanceStart, alpha );

					#endif

				}

			}

			#ifdef USE_DASH

				vLineDistance = ( position.y < 0.5 ) ? lineDistanceStart : lineDistanceEnd;
				vUv = uv;

			#endif

			// clip space
			vec4 clipStart = projectionMatrix * start;
			vec4 clipEnd = projectionMatrix * end;

			// ndc space
			vec3 ndcStart = clipStart.xyz / clipStart.w;
			vec3 ndcEnd = clipEnd.xyz / clipEnd.w;

			// direction
			vec2 dir = ndcEnd.xy - ndcStart.xy;

			// account for clip-space aspect ratio
			dir.x *= aspect;
			dir = normalize( dir );

			#ifdef WORLD_UNITS

				vec3 worldDir = normalize( end.xyz - start.xyz );
				vec3 tmpFwd = normalize( mix( start.xyz, end.xyz, 0.5 ) );
				vec3 worldUp = normalize( cross( worldDir, tmpFwd ) );
				vec3 worldFwd = cross( worldDir, worldUp );
				worldPos = position.y < 0.5 ? start: end;

				// height offset
				float hw = linewidth * 0.5;
				worldPos.xyz += position.x < 0.0 ? hw * worldUp : - hw * worldUp;

				// don't extend the line if we're rendering dashes because we
				// won't be rendering the endcaps
				#ifndef USE_DASH

					// cap extension
					worldPos.xyz += position.y < 0.5 ? - hw * worldDir : hw * worldDir;

					// add width to the box
					worldPos.xyz += worldFwd * hw;

					// endcaps
					if ( position.y > 1.0 || position.y < 0.0 ) {

						worldPos.xyz -= worldFwd * 2.0 * hw;

					}

				#endif

				// project the worldpos
				vec4 clip = projectionMatrix * worldPos;

				// shift the depth of the projected points so the line
				// segments overlap neatly
				vec3 clipPose = ( position.y < 0.5 ) ? ndcStart : ndcEnd;
				clip.z = clipPose.z * clip.w;

			#else

				vec2 offset = vec2( dir.y, - dir.x );
				// undo aspect ratio adjustment
				dir.x /= aspect;
				offset.x /= aspect;

				// sign flip
				if ( position.x < 0.0 ) offset *= - 1.0;

				// endcaps
				if ( position.y < 0.0 ) {

					offset += - dir;

				} else if ( position.y > 1.0 ) {

					offset += dir;

				}

				// adjust for linewidth
				offset *= linewidth;

				// adjust for clip-space to screen-space conversion // maybe resolution should be based on viewport ...
				offset /= resolution.y;

				// select end
				vec4 clip = ( position.y < 0.5 ) ? clipStart : clipEnd;

				// back to clip space
				offset *= clip.w;

				clip.xy += offset;

			#endif

			gl_Position = clip;

			vec4 mvPosition = ( position.y < 0.5 ) ? start : end; // this is an approximation

			#include <logdepthbuf_vertex>
			#include <clipping_planes_vertex>
			#include <fog_vertex>

		}
		`,fragmentShader:`
		uniform vec3 diffuse;
		uniform float opacity;
		uniform float linewidth;

		#ifdef USE_DASH

			uniform float dashOffset;
			uniform float dashSize;
			uniform float gapSize;

		#endif

		varying float vLineDistance;

		#ifdef WORLD_UNITS

			varying vec4 worldPos;
			varying vec3 worldStart;
			varying vec3 worldEnd;

			#ifdef USE_DASH

				varying vec2 vUv;

			#endif

		#else

			varying vec2 vUv;

		#endif

		#include <common>
		#include <color_pars_fragment>
		#include <fog_pars_fragment>
		#include <logdepthbuf_pars_fragment>
		#include <clipping_planes_pars_fragment>

		vec2 closestLineToLine(vec3 p1, vec3 p2, vec3 p3, vec3 p4) {

			float mua;
			float mub;

			vec3 p13 = p1 - p3;
			vec3 p43 = p4 - p3;

			vec3 p21 = p2 - p1;

			float d1343 = dot( p13, p43 );
			float d4321 = dot( p43, p21 );
			float d1321 = dot( p13, p21 );
			float d4343 = dot( p43, p43 );
			float d2121 = dot( p21, p21 );

			float denom = d2121 * d4343 - d4321 * d4321;

			float numer = d1343 * d4321 - d1321 * d4343;

			mua = numer / denom;
			mua = clamp( mua, 0.0, 1.0 );
			mub = ( d1343 + d4321 * ( mua ) ) / d4343;
			mub = clamp( mub, 0.0, 1.0 );

			return vec2( mua, mub );

		}

		void main() {

			float alpha = opacity;
			vec4 diffuseColor = vec4( diffuse, alpha );

			#include <clipping_planes_fragment>

			#ifdef USE_DASH

				if ( vUv.y < - 1.0 || vUv.y > 1.0 ) discard; // discard endcaps

				if ( mod( vLineDistance + dashOffset, dashSize + gapSize ) > dashSize ) discard; // todo - FIX

			#endif

			#ifdef WORLD_UNITS

				// Find the closest points on the view ray and the line segment
				vec3 rayEnd = normalize( worldPos.xyz ) * 1e5;
				vec3 lineDir = worldEnd - worldStart;
				vec2 params = closestLineToLine( worldStart, worldEnd, vec3( 0.0, 0.0, 0.0 ), rayEnd );

				vec3 p1 = worldStart + lineDir * params.x;
				vec3 p2 = rayEnd * params.y;
				vec3 delta = p1 - p2;
				float len = length( delta );
				float norm = len / linewidth;

				#ifndef USE_DASH

					#ifdef USE_ALPHA_TO_COVERAGE

						float dnorm = fwidth( norm );
						alpha = 1.0 - smoothstep( 0.5 - dnorm, 0.5 + dnorm, norm );

					#else

						if ( norm > 0.5 ) {

							discard;

						}

					#endif

				#endif

			#else

				#ifdef USE_ALPHA_TO_COVERAGE

					// artifacts appear on some hardware if a derivative is taken within a conditional
					float a = vUv.x;
					float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
					float len2 = a * a + b * b;
					float dlen = fwidth( len2 );

					if ( abs( vUv.y ) > 1.0 ) {

						alpha = 1.0 - smoothstep( 1.0 - dlen, 1.0 + dlen, len2 );

					}

				#else

					if ( abs( vUv.y ) > 1.0 ) {

						float a = vUv.x;
						float b = ( vUv.y > 0.0 ) ? vUv.y - 1.0 : vUv.y + 1.0;
						float len2 = a * a + b * b;

						if ( len2 > 1.0 ) discard;

					}

				#endif

			#endif

			#include <logdepthbuf_fragment>
			#include <color_fragment>

			gl_FragColor = vec4( diffuseColor.rgb, alpha );

			#include <tonemapping_fragment>
			#include <colorspace_fragment>
			#include <fog_fragment>
			#include <premultiplied_alpha_fragment>

		}
		`};class o extends r.ShaderMaterial{constructor(e){super({type:"LineMaterial",uniforms:r.UniformsUtils.clone(a.ShaderLib.line.uniforms),vertexShader:a.ShaderLib.line.vertexShader,fragmentShader:a.ShaderLib.line.fragmentShader,clipping:!0}),this.isLineMaterial=!0,this.setValues(e)}get color(){return this.uniforms.diffuse.value}set color(e){this.uniforms.diffuse.value=e}get worldUnits(){return"WORLD_UNITS"in this.defines}set worldUnits(e){!0===e!==this.worldUnits&&(this.needsUpdate=!0),!0===e?this.defines.WORLD_UNITS="":delete this.defines.WORLD_UNITS}get linewidth(){return this.uniforms.linewidth.value}set linewidth(e){this.uniforms.linewidth&&(this.uniforms.linewidth.value=e)}get dashed(){return"USE_DASH"in this.defines}set dashed(e){!0===e!==this.dashed&&(this.needsUpdate=!0),!0===e?this.defines.USE_DASH="":delete this.defines.USE_DASH}get dashScale(){return this.uniforms.dashScale.value}set dashScale(e){this.uniforms.dashScale.value=e}get dashSize(){return this.uniforms.dashSize.value}set dashSize(e){this.uniforms.dashSize.value=e}get dashOffset(){return this.uniforms.dashOffset.value}set dashOffset(e){this.uniforms.dashOffset.value=e}get gapSize(){return this.uniforms.gapSize.value}set gapSize(e){this.uniforms.gapSize.value=e}get opacity(){return this.uniforms.opacity.value}set opacity(e){this.uniforms&&(this.uniforms.opacity.value=e)}get resolution(){return this.uniforms.resolution.value}set resolution(e){this.uniforms.resolution.value.copy(e)}get alphaToCoverage(){return"USE_ALPHA_TO_COVERAGE"in this.defines}set alphaToCoverage(e){this.defines&&(!0===e!==this.alphaToCoverage&&(this.needsUpdate=!0),!0===e?this.defines.USE_ALPHA_TO_COVERAGE="":delete this.defines.USE_ALPHA_TO_COVERAGE)}}var s=n,l=n;let d=new l.Box3,c=new l.Vector3;class f extends l.InstancedBufferGeometry{constructor(){super(),this.isLineSegmentsGeometry=!0,this.type="LineSegmentsGeometry",this.setIndex([0,2,1,2,3,1,2,4,3,4,5,3,4,6,5,6,7,5]),this.setAttribute("position",new l.Float32BufferAttribute([-1,2,0,1,2,0,-1,1,0,1,1,0,-1,0,0,1,0,0,-1,-1,0,1,-1,0],3)),this.setAttribute("uv",new l.Float32BufferAttribute([-1,2,1,2,-1,1,1,1,-1,-1,1,-1,-1,-2,1,-2],2))}applyMatrix4(e){let t=this.attributes.instanceStart,i=this.attributes.instanceEnd;return void 0!==t&&(t.applyMatrix4(e),i.applyMatrix4(e),t.needsUpdate=!0),null!==this.boundingBox&&this.computeBoundingBox(),null!==this.boundingSphere&&this.computeBoundingSphere(),this}setPositions(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let i=new l.InstancedInterleavedBuffer(t,6,1);return this.setAttribute("instanceStart",new l.InterleavedBufferAttribute(i,3,0)),this.setAttribute("instanceEnd",new l.InterleavedBufferAttribute(i,3,3)),this.instanceCount=this.attributes.instanceStart.count,this.computeBoundingBox(),this.computeBoundingSphere(),this}setColors(e){let t;e instanceof Float32Array?t=e:Array.isArray(e)&&(t=new Float32Array(e));let i=new l.InstancedInterleavedBuffer(t,6,1);return this.setAttribute("instanceColorStart",new l.InterleavedBufferAttribute(i,3,0)),this.setAttribute("instanceColorEnd",new l.InterleavedBufferAttribute(i,3,3)),this}fromWireframeGeometry(e){return this.setPositions(e.attributes.position.array),this}fromEdgesGeometry(e){return this.setPositions(e.attributes.position.array),this}fromMesh(e){return this.fromWireframeGeometry(new l.WireframeGeometry(e.geometry)),this}fromLineSegments(e){let t=e.geometry;return this.setPositions(t.attributes.position.array),this}computeBoundingBox(){null===this.boundingBox&&(this.boundingBox=new l.Box3);let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;void 0!==e&&void 0!==t&&(this.boundingBox.setFromBufferAttribute(e),d.setFromBufferAttribute(t),this.boundingBox.union(d))}computeBoundingSphere(){null===this.boundingSphere&&(this.boundingSphere=new l.Sphere),null===this.boundingBox&&this.computeBoundingBox();let e=this.attributes.instanceStart,t=this.attributes.instanceEnd;if(void 0!==e&&void 0!==t){let i=this.boundingSphere.center;this.boundingBox.getCenter(i);let n=0;for(let a=0,r=e.count;a<r;a++)c.fromBufferAttribute(e,a),n=Math.max(n,i.distanceToSquared(c)),c.fromBufferAttribute(t,a),n=Math.max(n,i.distanceToSquared(c));this.boundingSphere.radius=Math.sqrt(n),isNaN(this.boundingSphere.radius)&&console.error("THREE.LineSegmentsGeometry.computeBoundingSphere(): Computed radius is NaN. The instanced position data is likely to have NaN values.",this)}}toJSON(){}}let u=new s.Vector4,p=new s.Vector3,h=new s.Vector3,m=new s.Vector4,v=new s.Vector4,w=new s.Vector4,y=new s.Vector3,g=new s.Matrix4,x=new s.Line3,S=new s.Vector3,b=new s.Box3,M=new s.Sphere,z=new s.Vector4;function _(e,t,n){return z.set(0,0,-t,1).applyMatrix4(e.projectionMatrix),z.multiplyScalar(1/z.w),z.x=i/n.width,z.y=i/n.height,z.applyMatrix4(e.projectionMatrixInverse),z.multiplyScalar(1/z.w),Math.abs(Math.max(z.x,z.y))}class E extends s.Mesh{constructor(e=new f,t=new o({color:0xffffff*Math.random()})){super(e,t),this.isLineSegments2=!0,this.type="LineSegments2"}computeLineDistances(){let e=this.geometry,t=e.attributes.instanceStart,i=e.attributes.instanceEnd,n=new Float32Array(2*t.count);for(let e=0,a=0,r=t.count;e<r;e++,a+=2)p.fromBufferAttribute(t,e),h.fromBufferAttribute(i,e),n[a]=0===a?0:n[a-1],n[a+1]=n[a]+p.distanceTo(h);let a=new s.InstancedInterleavedBuffer(n,2,1);return e.setAttribute("instanceDistanceStart",new s.InterleavedBufferAttribute(a,1,0)),e.setAttribute("instanceDistanceEnd",new s.InterleavedBufferAttribute(a,1,1)),this}raycast(e,n){let a,r,o=this.material.worldUnits,l=e.camera;if(null!==l||o||console.error('LineSegments2: "Raycaster.camera" needs to be set in order to raycast against LineSegments2 while worldUnits is set to false.'),!1===o&&(0===this.material.resolution.x||0===this.material.resolution.y))return;let d=void 0!==e.params.Line2&&e.params.Line2.threshold||0;t=e.ray;let c=this.matrixWorld,f=this.geometry,u=this.material;if(i=u.linewidth+d,null===f.boundingSphere&&f.computeBoundingSphere(),M.copy(f.boundingSphere).applyMatrix4(c),o)a=.5*i;else{let e=Math.max(l.near,M.distanceToPoint(t.origin));a=_(l,e,u.resolution)}if(M.radius+=a,!1!==t.intersectsSphere(M)){if(null===f.boundingBox&&f.computeBoundingBox(),b.copy(f.boundingBox).applyMatrix4(c),o)r=.5*i;else{let e=Math.max(l.near,b.distanceToPoint(t.origin));r=_(l,e,u.resolution)}b.expandByScalar(r),!1!==t.intersectsBox(b)&&(o?function(e,n){let a=e.matrixWorld,r=e.geometry,o=r.attributes.instanceStart,l=r.attributes.instanceEnd,d=Math.min(r.instanceCount,o.count);for(let r=0;r<d;r++){x.start.fromBufferAttribute(o,r),x.end.fromBufferAttribute(l,r),x.applyMatrix4(a);let d=new s.Vector3,c=new s.Vector3;t.distanceSqToSegment(x.start,x.end,c,d),c.distanceTo(d)<.5*i&&n.push({point:c,pointOnLine:d,distance:t.origin.distanceTo(c),object:e,face:null,faceIndex:r,uv:null,uv1:null})}}(this,n):function(e,n,a){let r=n.projectionMatrix,o=e.material.resolution,l=e.matrixWorld,d=e.geometry,c=d.attributes.instanceStart,f=d.attributes.instanceEnd,u=Math.min(d.instanceCount,c.count),p=-n.near;t.at(1,w),w.w=1,w.applyMatrix4(n.matrixWorldInverse),w.applyMatrix4(r),w.multiplyScalar(1/w.w),w.x*=o.x/2,w.y*=o.y/2,w.z=0,y.copy(w),g.multiplyMatrices(n.matrixWorldInverse,l);for(let n=0;n<u;n++){if(m.fromBufferAttribute(c,n),v.fromBufferAttribute(f,n),m.w=1,v.w=1,m.applyMatrix4(g),v.applyMatrix4(g),m.z>p&&v.z>p)continue;if(m.z>p){let e=m.z-v.z,t=(m.z-p)/e;m.lerp(v,t)}else if(v.z>p){let e=v.z-m.z,t=(v.z-p)/e;v.lerp(m,t)}m.applyMatrix4(r),v.applyMatrix4(r),m.multiplyScalar(1/m.w),v.multiplyScalar(1/v.w),m.x*=o.x/2,m.y*=o.y/2,v.x*=o.x/2,v.y*=o.y/2,x.start.copy(m),x.start.z=0,x.end.copy(v),x.end.z=0;let d=x.closestPointToPointParameter(y,!0);x.at(d,S);let u=s.MathUtils.lerp(m.z,v.z,d),h=u>=-1&&u<=1,w=y.distanceTo(S)<.5*i;if(h&&w){x.start.fromBufferAttribute(c,n),x.end.fromBufferAttribute(f,n),x.start.applyMatrix4(l),x.end.applyMatrix4(l);let i=new s.Vector3,r=new s.Vector3;t.distanceSqToSegment(x.start,x.end,r,i),a.push({point:r,pointOnLine:i,distance:t.origin.distanceTo(r),object:e,face:null,faceIndex:n,uv:null,uv1:null})}}}(this,l,n))}}onBeforeRender(e){let t=this.material.uniforms;t&&t.resolution&&(e.getViewport(u),this.material.uniforms.resolution.value.set(u.z,u.w))}}let A="#232069",U="#f7bcc6",B=e=>Math.min(1,Math.max(0,e)),P=e=>{let t=B(e);return t*t*(3-2*t)},D=(e,t,i)=>e+(t-e)*i,T=[{at:[.85,1.3,.1],turn:-.6,up:.32,far:12.9,x:.705,y:.53},{at:[-2.35,.95,.5],turn:.42,up:.16,far:4.5,x:.68,y:.5},{at:[0,1.5,0],turn:-.24,up:.08,far:6.7,x:.7,y:.5},{at:[3.1,1,0],turn:-.5,up:.3,far:6.6,x:.71,y:.52}],L=[{at:[.85,1.2,.1],turn:-.6,up:.34,far:23.5,x:.5,y:.69},{at:[-2.35,.98,.5],turn:.42,up:.16,far:7.6,x:.5,y:.37},{at:[0,1.3,0],turn:-.2,up:.1,far:14,x:.5,y:.37},{at:[3.3,1.05,0],turn:-.5,up:.32,far:12.6,x:.5,y:.38}];e.s(["createMachine",0,function(e,t,i,r,s){let l,d=new a.WebGLRenderer({canvas:e,antialias:!0,alpha:!0,powerPreference:"high-performance"}),c=new n.Scene,u=new n.PerspectiveCamera(30,1,.5,60),p=new n.Vector2(1,1),h=[],m=e=>(h.push(e),e),v=m(new o({color:A,linewidth:2.2,toneMapped:!1})),w=m(new o({color:A,linewidth:1.2,toneMapped:!1})),y={value:1},g=m(new n.ShaderMaterial({uniforms:{pixel:y},polygonOffset:!0,polygonOffsetFactor:1,polygonOffsetUnits:1,vertexShader:"varying vec3 way; void main() { way = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`
      varying vec3 way; uniform float pixel;
      void main() {
        float light = dot(normalize(way), normalize(vec3(-0.35, 0.62, 0.8))), at = (gl_FragCoord.x - gl_FragCoord.y) / pixel;
        vec3 color = mix(vec3(0.992, 0.86, 0.885), vec3(1.0), smoothstep(0.28, 0.42, light));
        float stripe = smoothstep(0.62, 0.78, abs(fract(at / 7.0) - 0.5) * 2.0) * (1.0 - smoothstep(0.05, 0.2, light));
        gl_FragColor = vec4(mix(color, vec3(0.137, 0.125, 0.412), stripe * 0.85), 1.0);
      }`})),x=m(new n.ShaderMaterial({uniforms:{size:{value:p},pixel:y},side:n.BackSide,vertexShader:`
      attribute vec3 soft; uniform vec2 size; uniform float pixel;
      void main() {
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0), q = projectionMatrix * modelViewMatrix * vec4(position + soft * 0.01, 1.0);
        vec2 way = (q.xy / q.w - p.xy / p.w) * size;
        p.xy += normalize(way + 1e-5) * 2.4 * pixel / size * 2.0 * p.w;
        gl_Position = p;
      }`,fragmentShader:"void main() { gl_FragColor = vec4(0.137, 0.125, 0.412, 1.0); }"})),S=(e,[t,i,a]=[0,0,0],r=32)=>{let o=new n.Group,s=m(new n.EdgesGeometry(m((e=>{let{position:t,normal:i}=e.attributes,a=new Map,r=new Float32Array(3*t.count),o=e=>`${t.getX(e).toFixed(3)} ${t.getY(e).toFixed(3)} ${t.getZ(e).toFixed(3)}`;for(let e=0;e<t.count;e++){let t=a.get(o(e))??new n.Vector3;t.add(new n.Vector3().fromBufferAttribute(i,e)),a.set(o(e),t)}for(let e=0;e<t.count;e++)a.get(o(e)).clone().normalize().toArray(r,3*e);return e.setAttribute("soft",new n.BufferAttribute(r,3)),e})(e)),r));return o.add(new n.Mesh(e,x),new n.Mesh(e,g),new E(m(new f().fromEdgesGeometry(s)),v)),o.position.set(t,i,a),o},b=(e,t,i,a,r,o)=>{let s,l,d=new n.ExtrudeGeometry((l=(s=(e,t,i,n)=>(e.moveTo(-t+n,-i),e.lineTo(t-n,-i),e.absarc(t-n,-i+n,n,-Math.PI/2,0,!1),e.lineTo(t,i-n),e.absarc(t-n,i-n,n,0,Math.PI/2,!1),e.lineTo(-t+n,i),e.absarc(-t+n,i-n,n,Math.PI/2,Math.PI,!1),e.lineTo(-t,-i+n),e.absarc(-t+n,-i+n,n,Math.PI,1.5*Math.PI,!1),e))(new n.Shape,e/2,t/2,a),o&&l.holes.push(s(new n.Path,o[0]/2,o[1]/2,o[2])),l),{depth:i,bevelEnabled:!1,curveSegments:8});return d.translate(0,0,-i/2),S(d,r)},M=(e,t,i)=>S(new n.CylinderGeometry(e,e,t,48),i),z=(e,t,i,a)=>{let r=document.createElement("canvas");r.width=e*i,r.height=t*i;let o=r.getContext("2d");o.scale(i,i),o.fillStyle=o.strokeStyle=A,o.lineJoin=o.lineCap="round",a(o,e,t);let s=m(new n.CanvasTexture(r));return s.colorSpace=n.SRGBColorSpace,s.anisotropy=8,new n.Mesh(m(new n.PlaneGeometry(e,t)),m(new n.MeshBasicMaterial({map:s,transparent:!0,toneMapped:!1})))},_=[],C=(e,t,i,a=c)=>(a.add(e),_.push({item:e,rest:e.position.clone(),away:new n.Vector3(...t),late:i}),e),V=new n.Group;V.position.set(0,1.62,-.1),c.add(V);let I=b(1.3,.8,.08,.2,[0,-1.58,0]);I.rotation.x=-Math.PI/2,C(I,[0,0,0],0,V),C(b(.34,.62,.1,.03,[0,-1.28,-.12]),[0,0,-.5],.05,V),C(b(3.3,2.32,.1,.1,[0,0,-.09]),[0,.12,-1],.1,V);let O=b(2.9,1.96,.03,.05,[0,0,-.02]);O.add((l=[[-1.2,.7,-.3,.7],[-.3,.7,0,.4],[0,.4,1.2,.4],[-1.2,.5,-.5,.5],[-.5,.5,-.5,-.6],[-.5,-.6,.9,-.6],[-1.2,-.75,.3,-.75],[.5,.2,1.1,.2],[.5,.2,.5,-.3],[.5,-.3,1.1,-.3],[1.1,-.3,1.1,.2],[-1.2,.2,-.8,.2],[-.8,.2,-.8,-.4]],new E(m(new f().setPositions(l.flatMap(([e,t,i,n])=>[e,t,.017,i,n,.017]))),w))),C(O,[0,.12,-.42],.18,V);let F=m(new n.TextureLoader().load(t,()=>s()));F.colorSpace=n.NoColorSpace,F.anisotropy=8,F.magFilter=n.LinearFilter;let G=m(new n.ShaderMaterial({uniforms:{picture:{value:F},real:{value:0}},vertexShader:"varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:`
      varying vec2 at; uniform sampler2D picture; uniform float real;
      float grey(vec2 p) { return dot(texture2D(picture, p).rgb, vec3(0.3, 0.59, 0.11)); }
      void main() {
        // The drawing is made from the real picture: a line at every edge.
        vec2 d = max(vec2(0.0009, 0.0013), fwidth(at) * 0.75);
        float x = grey(at + vec2(d.x, 0.0)) - grey(at - vec2(d.x, 0.0)), y = grey(at + vec2(0.0, d.y)) - grey(at - vec2(0.0, d.y));
        vec3 drawing = mix(vec3(1.0), vec3(0.137, 0.125, 0.412), smoothstep(0.1, 0.38, length(vec2(x, y))));
        float line = 1.0 - real, there = step(line, at.y);
        vec3 color = mix(drawing, texture2D(picture, at).rgb, there);
        float mark = (1.0 - smoothstep(0.004, 0.007, abs(at.y - line))) * step(0.002, real) * step(real, 0.998);
        gl_FragColor = vec4(mix(color, vec3(0.902, 0.2, 0.071), mark), 1.0);
      }`})),R=new n.Group;R.add(b(3.06,2.1,.02,.03));let j=new n.Mesh(m(new n.PlaneGeometry(3.04,2.08)),G);j.position.z=.014,R.add(j),R.position.z=.03,C(R,[0,.12,.3],.26,V),C(b(3.3,2.32,.08,.1,[0,0,.02],[3.02,2.06,.05]),[0,.12,1.15],.34,V);let H=new n.Group;H.position.set(-2.35,.98,.55),H.rotation.set(-.16,.42,0),c.add(H),C(b(.9,1.84,.07,.15,[0,0,-.04]),[-.1,0,-.55],.12,H),C(b(.6,.9,.05,.05,[0,-.2,-.01]),[-.03,0,-.16],.2,H);let W=b(.9,1.84,.05,.15,[0,0,.02]),N=z(.82,1.76,460,(e,t)=>{e.lineWidth=.009,e.beginPath(),e.roundRect(.3,.07,.22,.055,.03),e.fill(),e.font=`700 0.105px ${r}`,e.fillText(i.app[0],.09,.3,t-.18);for(let i=0;i<3;i++)e.beginPath(),e.roundRect(.09,.4+.29*i,t-.18,.24,.04),e.stroke(),e.beginPath(),e.roundRect(.13,.44+.29*i,.16,.16,.03),e.stroke(),e.beginPath(),e.moveTo(.35,.49+.29*i),e.lineTo(.62-.05*i,.49+.29*i),e.moveTo(.35,.56+.29*i),e.lineTo(.5+.03*i,.56+.29*i),e.stroke();e.beginPath(),e.roundRect(.09,1.42,t-.18,.2,.06),e.fill(),e.fillStyle="#fff",e.textAlign="center",e.font=`600 0.085px ${r}`,e.fillText(i.app[1],t/2,1.55,t-.24)});N.position.z=.0275,W.add(N),C(W,[.12,0,.5],.28,H);let k=new n.Group;for(let e of(k.position.set(2.55,1.16,0),c.add(k),C(b(1.36,2.3,.06,.05,[0,0,-.55]),[0,0,-.5],.08,k),[-1,1]))C(b(.05,2.3,1.1,.02,[.655*e,0,0]),[.42*e,0,0],.14,k);for(let e of[-1,1])C(b(1.3,.05,1.1,.02,[0,1.125*e,0]),[0,.3*e+.1,0],.18,k);let q=i.units.map((e,t)=>{let i=b(1.22,.5,1,.04,[0,.82-.545*t,.06]),a=z(1.1,.4,420,t=>{t.font=`600 0.17px ${r}`,t.textBaseline="middle",t.fillText(e,.05,.21,.8)});a.position.z=.502,i.add(a);let o=new n.Mesh(m(new n.SphereGeometry(.055,20,14)),m(new n.MeshBasicMaterial({color:U,toneMapped:!1}))),s=new n.Mesh(m(new n.SphereGeometry(.075,20,14)),m(new n.MeshBasicMaterial({color:A,toneMapped:!1})));return s.scale.z=.2,s.position.set(.45,0,.5),o.scale.z=.4,o.position.set(.45,0,.51),i.add(s,o),C(i,[0,0,.55+3*t%4*.34],.2+.05*t,k),o.material}),$=new n.Group;$.position.set(4.25,0,.2),c.add($);for(let e=0;e<3;e++)C(M(.52,.36,[0,.19+.38*e,0]),[0,.16+.42*e,0],.12+.09*e,$);let J=[[[-2.3,.05,.2],[-2,.05,-.8],[.6,.05,-1.05],[2.1,.05,-.9],[2.4,.25,-.6]],[[.2,.4,-.25],[.7,.06,-.55],[1.6,.05,.35],[1.85,.25,.2],[1.92,.4,.1]],[[3.2,.3,.2],[3.42,.06,.45],[3.6,.05,.6],[3.78,.14,.35]]].map(e=>{let t=m(new n.TubeGeometry(new n.CatmullRomCurve3(e.map(([e,t,i])=>new n.Vector3(e,t,i))),90,.024,8)),i=m(new n.ShaderMaterial({uniforms:{signal:{value:-1},there:{value:0},from:{value:0}},vertexShader:"varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",fragmentShader:"varying vec2 at; uniform float signal, there, from; void main() { if (at.x > there || at.x < from) discard; float hot = smoothstep(0.17, 0.12, abs(at.x - signal)); gl_FragColor = vec4(mix(vec3(0.137, 0.125, 0.412), vec3(0.902, 0.2, 0.071), hot), 1.0); }"}));return c.add(new n.Mesh(t,i)),i.uniforms}),K=1,X=1;return{resize:()=>{if(K=e.clientWidth,X=e.clientHeight,!K||!X)return;let t=Math.min(window.devicePixelRatio,2);d.setPixelRatio(t),d.setSize(K,X,!1),p.set(K*t,X*t),y.value=t,u.aspect=K/X,v.linewidth=K<700?1.7:2.2},draw({step:e,apart:t,real:i,signal:a,tilt:r,lit:o}){let s=K<900&&X>.9*K,l=s?L:T,f=Math.min(l.length-2,Math.floor(e)),p=P(e-f),h=l[f],m=l[f+1],v=D(h.far,m.far,p)*(s?1:Math.max(1,1.5/u.aspect))+1.1*Math.sin(p*Math.PI),w=D(h.turn,m.turn,p)+r,y=D(h.up,m.up,p),g=new n.Vector3(...h.at).lerp(new n.Vector3(...m.at),p);for(let{item:e,rest:i,away:n,late:a}of(u.position.set(g.x+Math.sin(w)*Math.cos(y)*v,g.y+Math.sin(y)*v,g.z+Math.cos(w)*Math.cos(y)*v),u.lookAt(g),u.setViewOffset(K,X,K*(.5-D(h.x,m.x,p)),X*(.5-D(h.y,m.y,p)),K,X),_)){let r=P(B((1-t)*1.45-a));e.position.copy(i).addScaledVector(n,1-r)}G.uniforms.real.value=i;let x=P(e-1),S=P(e-2),b=P(e)*(1-x);H.position.x=-2.35-5.5*x,H.visible=x<.99,V.position.set(-(6.5*S),1.62,-.1-5*b),V.visible=S<.99,J.forEach((e,i)=>{e.there.value=t>.98?0:1.01*B((1-t)*2.2-1-.12*i),e.from.value=2===i?0:Math.max(S,0===i?x:0)*(0===i?.93:.62),e.signal.value=a<=0?-1:2===i?3.2*a-1.9:2.4*a-.2}),q.forEach((e,t)=>e.color.set(o>(t+.5)/(q.length+.5)?"#e63312":U)),d.render(c,u)},stop(){h.forEach(e=>e.dispose()),d.dispose()}}}],72897)}]);