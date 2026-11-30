"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useTheme } from "next-themes";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

type Motion = { assemble: number; dissolve: number };

const vertexShader = `
  attribute float aAngle; attribute float aRadius; attribute float aSeed;
  attribute vec3 aColor; uniform float uTime; uniform float uAssemble;
  uniform float uDissolve; uniform float uPointScale; uniform vec2 uPointer;
  uniform float uDark; varying vec3 vColor; varying float vAlpha; varying float vRadius;
  void main() {
    float formed = smoothstep(0.0, 1.0, uAssemble);
    float radialFiber = sin(aAngle * 38.0 + aRadius * 19.0 + sin(aAngle * 7.0) * 2.2) * 0.018
                     + sin(aAngle * 91.0 - aRadius * 13.0) * 0.008;
    float radius = aRadius + radialFiber;
    vec3 irisPoint = vec3(cos(aAngle) * radius, sin(aAngle) * radius * 0.91, sin(aSeed * 81.0) * 0.055);
    vec3 scatterPoint = vec3(cos(aSeed * 23.0) * (0.28 + aSeed * 1.15), sin(aSeed * 37.0) * (0.25 + aSeed * 1.15), (aSeed - 0.5) * 1.5);
    vec3 point = mix(scatterPoint, irisPoint, formed);
    point = mix(point, scatterPoint, smoothstep(0.04, 0.92, uDissolve) * 0.76);
    point += normalize(point + vec3(0.0001)) * uDissolve * (0.18 + aSeed * 0.36);
    point.z += sin(uTime * 0.24 + aAngle * 2.0) * 0.008;
    float pointerPull = 1.0 - smoothstep(0.0, 1.4, distance(point.xy, uPointer));
    point.xy += normalize(point.xy + vec2(0.0001)) * pointerPull * 0.052;
    vec4 mvPosition = modelViewMatrix * vec4(point, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float fiber = 0.72 + 0.28 * sin(aAngle * 115.0 + aRadius * 20.0);
    gl_PointSize = clamp((1.6 + fiber * 1.7) * uPointScale * (3.8 / -mvPosition.z), 1.0, 5.2);
    vColor = mix(aColor, vec3(0.67, 0.78, 1.0), uDark * 0.12);
    vAlpha = (0.54 + 0.4 * fiber) * formed * (1.0 - uDissolve * 0.68);
    vRadius = aRadius;
  }`;

const fragmentShader = `
  varying vec3 vColor; varying float vAlpha; varying float vRadius;
  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    float grain = 1.0 - smoothstep(0.28, 0.5, d);
    float core = smoothstep(0.0, 0.16, vRadius);
    gl_FragColor = vec4(vColor * (0.85 + core * 0.2), grain * vAlpha);
    if (gl_FragColor.a < 0.025) discard;
  }`;

function IrisPoints({ motion, dark }: { motion: Motion; dark: boolean }) {
  const points = useRef<THREE.Points>(null);
  const eye = useRef<THREE.Group>(null);
  const material = useRef<THREE.ShaderMaterial>(null);
  const { size, viewport } = useThree();
  const attributes = useMemo(() => {
    const count = matchMedia("(pointer: coarse)").matches ? 5200 : 11800;
    // Three.js uses the base position attribute to determine draw count even
    // though the custom vertex shader derives each point from the attributes.
    const positions = new Float32Array(count * 3);
    const angles = new Float32Array(count), radii = new Float32Array(count), seeds = new Float32Array(count), colors = new Float32Array(count * 3);
    const strandCount = 110;
    let seed = 20491;
    const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const palette = [new THREE.Color("#3559C7"), new THREE.Color("#8DB9F0"), new THREE.Color("#202B46"), new THREE.Color("#8794D0"), new THREE.Color("#E9E8F8")];
    for (let i = 0; i < count; i++) {
      const strand = Math.floor(rand() * strandCount);
      angles[i] = strand / strandCount * Math.PI * 2 + (rand() - 0.5) * 0.025;
      // Keep the fiber cloud in an annulus so the iris reads as an eye rather
      // than a filled particle disk once the assembly timeline settles.
      radii[i] = Math.sqrt(rand()) * 0.66 + 0.31;
      seeds[i] = rand();
      const color = palette[Math.floor(rand() * palette.length)]!;
      colors[i * 3] = color.r; colors[i * 3 + 1] = color.g; colors[i * 3 + 2] = color.b;
    }
    return { count, positions, angles, radii, seeds, colors };
  }, []);

  useFrame(({ clock, pointer }, delta) => {
    if (!material.current) return;
    const u = material.current.uniforms;
    u.uTime.value = clock.elapsedTime;
    u.uAssemble.value = THREE.MathUtils.damp(u.uAssemble.value, motion.assemble, 3, 1 / 60);
    u.uDissolve.value = THREE.MathUtils.damp(u.uDissolve.value, motion.dissolve, 3.5, 1 / 60);
    u.uPointer.value.lerp(new THREE.Vector2(pointer.x * viewport.width * 0.4, pointer.y * viewport.height * 0.4), 0.045);
    u.uDark.value = dark ? 1 : 0;
    u.uPointScale.value = Math.min(window.devicePixelRatio || 1, 1.6) * Math.min(size.width / 800, 1.2);
    if (eye.current) {
      eye.current.rotation.y = THREE.MathUtils.damp(eye.current.rotation.y, pointer.x * 0.14, 3, delta);
      eye.current.rotation.x = THREE.MathUtils.damp(eye.current.rotation.x, -pointer.y * 0.11, 3, delta);
      eye.current.rotation.z = THREE.MathUtils.damp(eye.current.rotation.z, pointer.x * 0.045, 2.5, delta);
    }
  });

  return <group ref={eye}>
    <mesh position={[0, 0, 0.12]}>
      <circleGeometry args={[0.285, 96]} />
      <meshBasicMaterial color={dark ? "#080a10" : "#202b46"} />
    </mesh>
    <mesh position={[0, 0, 0.105]}>
      <ringGeometry args={[0.285, 0.315, 96]} />
      <meshBasicMaterial color={dark ? "#547ce8" : "#3559c7"} transparent opacity={0.78} />
    </mesh>
    <points ref={points} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[attributes.positions, 3]} count={attributes.count} />
        <bufferAttribute attach="attributes-aAngle" args={[attributes.angles, 1]} count={attributes.count} />
        <bufferAttribute attach="attributes-aRadius" args={[attributes.radii, 1]} count={attributes.count} />
        <bufferAttribute attach="attributes-aSeed" args={[attributes.seeds, 1]} count={attributes.count} />
        <bufferAttribute attach="attributes-aColor" args={[attributes.colors, 3]} count={attributes.count} />
      </bufferGeometry>
      <shaderMaterial ref={material} vertexShader={vertexShader} fragmentShader={fragmentShader} transparent depthWrite={false} uniforms={{
        uTime: { value: 0 }, uAssemble: { value: 0 }, uDissolve: { value: 0 }, uPointScale: { value: 1 }, uPointer: { value: new THREE.Vector2() }, uDark: { value: 0 },
      }} />
    </points>
  </group>;
}

export function IrisParticleHero() {
  const host = useRef<HTMLDivElement>(null);
  const motion = useRef<Motion>({ assemble: 0, dissolve: 0 });
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(true);
  const [failed, setFailed] = useState(false);
  const { resolvedTheme } = useTheme();
  const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const themeDark = resolvedTheme === "dark";
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "touch" || reduced) return;
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--iris-hover-x", `${(((event.clientX - rect.left) / rect.width - 0.5) * 10).toFixed(2)}deg`);
    event.currentTarget.style.setProperty("--iris-hover-y", `${(((event.clientY - rect.top) / rect.height - 0.5) * -8).toFixed(2)}deg`);
  };
  const onPointerLeave = (event: React.PointerEvent<HTMLDivElement>) => {
    event.currentTarget.style.setProperty("--iris-hover-x", "0deg");
    event.currentTarget.style.setProperty("--iris-hover-y", "0deg");
  };

  useEffect(() => {
    const element = host.current;
    if (!element || reduced || !("IntersectionObserver" in window) || !window.matchMedia("(pointer:fine)").matches) return;
    const revealObserver = new IntersectionObserver(([entry]) => setEnabled(Boolean(entry?.isIntersecting)), { rootMargin: "220px" });
    const visibilityObserver = new IntersectionObserver(([entry]) => setVisible(Boolean(entry?.isIntersecting)), { rootMargin: "50px" });
    revealObserver.observe(element); visibilityObserver.observe(element);
    return () => { revealObserver.disconnect(); visibilityObserver.disconnect(); };
  }, [reduced]);

  const setAssembly = useCallback((value: number) => { motion.current.assemble = value; }, []);
  useEffect(() => {
    if (!enabled || reduced) return;
    let context: { revert: () => void } | undefined;
    let cancelled = false;
    void Promise.all([import("gsap"), import("gsap/ScrollTrigger")]).then(([g, s]) => {
      if (cancelled || !host.current) return;
      g.gsap.registerPlugin(s.ScrollTrigger);
      context = g.gsap.context(() => {
        g.gsap.fromTo(motion.current, { assemble: 0 }, { assemble: 1, duration: 1.6, ease: "power3.out" });
        g.gsap.to(motion.current, { dissolve: 0.92, ease: "none", scrollTrigger: { trigger: host.current?.parentElement, start: "top top", end: "bottom top", scrub: 0.7 } });
      }, host);
    });
    return () => { cancelled = true; context?.revert(); setAssembly(0); motion.current.dissolve = 0; };
  }, [enabled, reduced, setAssembly]);

  const pointBudget = enabled && !failed && typeof window !== "undefined"
    ? (window.matchMedia("(pointer: coarse)").matches ? 5200 : 11800)
    : 0;

  return <div ref={host} onPointerMove={onPointerMove} onPointerLeave={onPointerLeave} className="iris-artwork" data-testid="iris-particle-host" data-iris-renderer={enabled && !failed ? "webgl" : reduced ? "static-reduced-motion" : "static-fallback"} data-iris-points={pointBudget} aria-hidden="true">
    {(!enabled || reduced || failed) && <div className="iris-artwork-fallback"><span /></div>}
    {enabled && !reduced && !failed && <Canvas dpr={[1, 1.6]} frameloop={visible ? "always" : "never"} gl={{ alpha: true, antialias: false, powerPreference: "low-power" }} camera={{ position: [0, 0, 3.35], fov: 44 }} onCreated={({ gl }) => { gl.domElement.addEventListener("webglcontextlost", (event) => { event.preventDefault(); setFailed(true); }); }} fallback={<div className="iris-artwork-fallback"><span /></div>}>
      <IrisPoints motion={motion.current} dark={themeDark} />
    </Canvas>}
  </div>;
}
