"use client";

import { Component, useEffect, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

const vertex = `
varying vec2 disc;
void main() {
  disc = position.xy;
  vec3 shell = position;
  shell.z += .13 * (1.0 - dot(disc, disc));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(shell, 1.);
}`;
const fragment = `
varying vec2 disc;
uniform float time;
uniform float distanceMode;
void main() {
  float r = length(disc), a = atan(disc.y, disc.x);
  float pupil = .325 + .013 * sin(time * .72);
  float t = clamp((r-pupil)/(1.-pupil),0.,1.);
  float angle = a + .023*sin(a*17.+r*8.) + .012*sin(a*31.-r*12.);
  float fold = .50 + .50*sin(angle*71.+2.8*sin(angle*13.)+6.*t);
  float filament = .5+.5*sin(angle*241.+4.*sin(a*49.+r*19.)+3.*sin(r*12.+a*7.));
  float grain = .5+.5*sin(angle*493.+4.*sin(angle*103.-r*31.));
  float collar = exp(-abs(t-(.23+.052*sin(a*21.)+.025*sin(a*53.)))*17.);
  vec3 deep = vec3(.036,.114,.215);
  vec3 blue = mix(vec3(.29,.62,.81), vec3(.49,.53,.85), distanceMode);
  float relief = .22+.36*fold+.25*filament+.13*grain;
  vec3 color = mix(deep,blue,relief);
  color += vec3(.28,.23,.31)*collar*(.3+filament);
  color += vec3(.12,.15,.19)*filament*fold;
  color *= .68+.32*sin(a+1.65+sin(time*.22)*.11);
  color *= 1.-.85*smoothstep(.87,1.,r);
  color = mix(vec3(.019,.038,.074),color,smoothstep(pupil-.003,pupil+.022,r));
  float glint = exp(-length((disc-vec2(-.21,.23))*vec2(3.3,7.))*8.);
  color += vec3(.63,.76,.91)*glint;
  gl_FragColor = vec4(color,1.);
}`;

function OpticalLayers({ near, light }: { near: boolean; light: boolean }) {
  const [{ uniforms, particles }] = useState(() => {
    const particles = new Float32Array((light ? 48 : 128) * 3);
    for (let i = 0; i < particles.length / 3; i++) {
      const angle = i * 2.39996, radius = 1.07 + .27 * ((i * 37) % 101) / 100;
      particles.set([Math.cos(angle)*radius, Math.sin(angle)*radius, .04*Math.sin(i)], i*3);
    }
    return { uniforms: {time: {value: 0}, distanceMode: {value: near ? 0 : 1}}, particles };
  });
  const mount = useRef<THREE.Group>(null);
  const iris = useRef<THREE.Mesh>(null);
  const rim = useRef<THREE.Group>(null);
  const dust = useRef<THREE.Points>(null);
  const frontDust = useRef<THREE.Points>(null);
  useFrame(({ pointer }, delta) => {
    const dt = Math.min(delta,.05);
    const t = uniforms.time.value += dt;
    uniforms.distanceMode.value = THREE.MathUtils.damp(uniforms.distanceMode.value, near ? 0 : 1, 4, dt);
    if (!mount.current || !iris.current || !rim.current || !dust.current) return;
    mount.current.rotation.y = THREE.MathUtils.damp(mount.current.rotation.y, -.19 + pointer.x*.17, 5, dt);
    mount.current.rotation.x = THREE.MathUtils.damp(mount.current.rotation.x, .12 - pointer.y*.14, 5, dt);
    mount.current.position.y = .023*Math.sin(t*.65);
    mount.current.scale.setScalar(.87+.13*(1-Math.exp(-3*t)));
    iris.current.rotation.z = .035*Math.sin(t*.21);
    rim.current.rotation.z = t*.035;
    dust.current.rotation.z = -t*.054;
    if (frontDust.current) frontDust.current.rotation.z = .7+t*.027;
  });
  return <group ref={mount}>
    <mesh ref={iris}><circleGeometry args={[1, light ? 128 : 256]}/><shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment}/></mesh>
    <mesh position-z={-.035}><ringGeometry args={[1,1.045,160]}/><meshBasicMaterial color="#6b819e"/></mesh>
    <mesh position-z={.06}><ringGeometry args={[1.013,1.021,160]}/><meshBasicMaterial color="#ecf6ff"/></mesh>
    <mesh position={[0,0,.12]} scale={[1,1,.15]}>
      <sphereGeometry args={[.99,light?36:72,24]}/>
      <shaderMaterial transparent depthWrite={false} vertexShader={`
        varying vec3 dome;
        void main(){dome=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
      `} fragmentShader={`
        varying vec3 dome;
        void main(){
          float strip=exp(-pow((dome.y-.62+.18*dome.x)*19.,2.))*smoothstep(.74,.76,1.-abs(dome.x+.34));
          float edge=pow(1.-max(dome.z,0.),3.);
          gl_FragColor=vec4(.84,.92,1.,.15*strip+.20*edge);
        }
      `}/>
    </mesh>
    <group ref={rim} position-z={.16}>{[0,2.095,4.19].map(a => <mesh key={a} rotation-z={a}><ringGeometry args={[1.10,1.115,64,1,0,1.62]}/><meshBasicMaterial color="#849ac2" transparent opacity={.8}/></mesh>)}</group>
    <points ref={dust} position-z={.2}><bufferGeometry><bufferAttribute attach="attributes-position" args={[particles,3]}/></bufferGeometry><pointsMaterial color="#688ab0" size={.009} transparent opacity={.78}/></points>
    <points ref={frontDust} scale={.94} position-z={.27}><bufferGeometry><bufferAttribute attach="attributes-position" args={[particles.subarray(0,48),3]}/></bufferGeometry><pointsMaterial color="#a6b5de" size={.015}/></points>
  </group>;
}

class RenderBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state = {failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() { return this.state.failed ? null : this.props.children; }
}

export default function ClinicIris({ near }: { near:boolean }) {
  const host = useRef<HTMLDivElement>(null);
  const [enabled,setEnabled] = useState(false);
  const [visible,setVisible] = useState(false);
  const [light,setLight] = useState(false);
  useEffect(() => {
    if (!host.current || !window.IntersectionObserver) return;
    const pref = matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setEnabled(!pref.matches && !!window.WebGL2RenderingContext);
    sync(); pref.addEventListener("change",sync);
    setLight(matchMedia("(pointer:coarse)").matches || navigator.hardwareConcurrency <= 4);
    let inView = false;
    const update = () => setVisible(inView && !document.hidden);
    const observer = new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; update(); });
    observer.observe(host.current); document.addEventListener("visibilitychange",update);
    return () => {observer.disconnect(); pref.removeEventListener("change",sync); document.removeEventListener("visibilitychange",update);};
  },[]);
  return <div ref={host} className="clinic-optics-render">
    {enabled && <RenderBoundary><Canvas dpr={[1,light?1:1.5]} frameloop={visible?"always":"never"} camera={{position:[0,0,3.85],fov:42}} gl={{alpha:true,antialias:true,powerPreference:"low-power"}} fallback={null} onCreated={({gl})=>{gl.domElement.addEventListener("webglcontextlost",()=>setEnabled(false),{once:true});}}>
      <OpticalLayers near={near} light={light}/>
    </Canvas></RenderBoundary>}
  </div>;
}
