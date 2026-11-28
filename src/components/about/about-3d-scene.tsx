"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

const NODE_COLORS = [
  0x38bdf8, // R - Sky Blue
  0x60a5fa, // I - Cornflower Blue
  0xfacc15, // A - Bee Yellow
  0x93c5fd, // S - Soft Ice Blue
  0xfbbf24, // E - Honey Amber
  0x0ea5e9, // C - Cerulean
] as const;

function createGlowTexture(): THREE.CanvasTexture | null {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.28, "rgba(255,255,255,0.75)");
  gradient.addColorStop(0.65, "rgba(186,230,253,0.18)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

export function About3DScene({ activeIndex }: { activeIndex: number }) {
  const mountRef = useRef<HTMLDivElement>(null);
  const activeRef = useRef(activeIndex);
  activeRef.current = activeIndex;

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch {
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.35;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0.15, 8.8);

    const root = new THREE.Group();
    scene.add(root);

    // 3-point atmospheric lighting: Sky Blue + White + Bee Yellow accent
    const ambient = new THREE.AmbientLight(0xe0f2fe, 1.9);
    const keyLight = new THREE.DirectionalLight(0xffffff, 3.6);
    keyLight.position.set(-4, 5, 6);
    const rimLight = new THREE.DirectionalLight(0x38bdf8, 3.2);
    rimLight.position.set(5, -3, -4);
    const beeLight = new THREE.PointLight(0xfacc15, 5.5, 16);
    beeLight.position.set(2.8, 2.2, 3.2);
    scene.add(ambient, keyLight, rimLight, beeLight);

    // Central crystalline knowledge core
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x60a5fa,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.35,
      metalness: 0.15,
      roughness: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      iridescence: 0.85,
      iridescenceIOR: 1.35,
    });
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.12, 0), coreMat);
    root.add(core);

    const cageMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      wireframe: true,
      transparent: true,
      opacity: 0.42,
    });
    const cage = new THREE.Mesh(new THREE.IcosahedronGeometry(1.42, 0), cageMat);
    root.add(cage);

    const innerSparkMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.85,
    });
    const innerSpark = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), innerSparkMat);
    root.add(innerSpark);

    // Three gyroscopic orbital rings
    const ringBlueMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      metalness: 0.72,
      roughness: 0.22,
    });
    const ringDeepMat = new THREE.MeshPhysicalMaterial({
      color: 0x93c5fd,
      metalness: 0.65,
      roughness: 0.25,
      transparent: true,
      opacity: 0.75,
    });
    const ringBeeMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.5,
      metalness: 0.78,
      roughness: 0.18,
    });

    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(2.05, 0.032, 16, 128), ringBlueMat);
    ring1.rotation.set(0.65, 0.35, 0);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.022, 14, 128), ringBeeMat);
    ring2.rotation.set(-0.55, 0.8, 0.4);
    const ring3 = new THREE.Mesh(new THREE.TorusGeometry(3.0, 0.014, 12, 140), ringDeepMat);
    ring3.rotation.set(1.1, -0.35, 0.2);
    root.add(ring1, ring2, ring3);

    // 6 orbiting RIASEC nodes + active highlight halo
    const nodeOrbitGroup = new THREE.Group();
    nodeOrbitGroup.rotation.set(0.28, 0, -0.14);
    root.add(nodeOrbitGroup);

    const nodeGeo = new THREE.SphereGeometry(0.21, 28, 28);
    const haloGeo = new THREE.TorusGeometry(0.35, 0.024, 12, 48);
    const haloMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.95 });
    const activeHalo = new THREE.Mesh(haloGeo, haloMat);
    nodeOrbitGroup.add(activeHalo);

    const nodeMaterials: THREE.MeshPhysicalMaterial[] = [];
    const nodes: Array<{ mesh: THREE.Mesh; baseAngle: number; radius: number }> = [];
    for (let i = 0; i < 6; i++) {
      const color = NODE_COLORS[i];
      const mat = new THREE.MeshPhysicalMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.35,
        metalness: 0.3,
        roughness: 0.18,
        clearcoat: 0.9,
      });
      nodeMaterials.push(mat);
      const mesh = new THREE.Mesh(nodeGeo, mat);
      const baseAngle = (i / 6) * Math.PI * 2;
      const radius = 2.45;
      mesh.position.set(Math.cos(baseAngle) * radius, Math.sin(baseAngle) * 0.42, Math.sin(baseAngle) * radius);
      nodeOrbitGroup.add(mesh);
      nodes.push({ mesh, baseAngle, radius });
    }

    // 160 shimmering stardust particles (zero allocations in draw loop)
    const particleCount = 160;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const cSky = new THREE.Color(0x7dd3fc);
    const cBee = new THREE.Color(0xfde047);
    const cWhite = new THREE.Color(0xffffff);

    for (let i = 0; i < particleCount; i++) {
      const theta = i * 2.3999632; // Golden angle
      const r = 1.6 + (i % 19) * 0.18;
      positions[i * 3] = Math.cos(theta) * r;
      positions[i * 3 + 1] = ((i % 15) - 7) * 0.36;
      positions[i * 3 + 2] = Math.sin(theta) * r;
      const pick = i % 5 === 0 ? cBee : i % 3 === 0 ? cWhite : cSky;
      colors[i * 3] = pick.r;
      colors[i * 3 + 1] = pick.g;
      colors[i * 3 + 2] = pick.b;
    }

    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    starGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const glowTex = createGlowTexture();
    const starMat = new THREE.PointsMaterial({
      size: 0.19,
      map: glowTex ?? undefined,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starGeo, starMat);
    root.add(stars);

    // Damped pointer parallax (Spring-like lerp, zero allocation)
    const pointer = { tx: 0, ty: 0, cx: 0, cy: 0 };
    const onPointerMove = (event: PointerEvent) => {
      const rect = mount.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointer.tx = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
      pointer.ty = ((event.clientY - rect.top) / rect.height - 0.5) * 2;
    };
    const onPointerLeave = () => {
      pointer.tx = 0;
      pointer.ty = 0;
    };
    mount.addEventListener("pointermove", onPointerMove, { passive: true });
    mount.addEventListener("pointerleave", onPointerLeave, { passive: true });

    const resize = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      camera.aspect = width / height;
      camera.fov = width < 520 ? 48 : 40;
      camera.updateProjectionMatrix();
      const s = width < 520 ? 0.85 : 1.02;
      root.scale.setScalar(s);
      renderer.setSize(width, height, false);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const clock = new THREE.Clock();
    let frame = 0;

    function draw() {
      const rawDelta = clock.getDelta();
      const delta = Math.min(rawDelta, 0.1);
      const t = clock.elapsedTime;

      // Smooth pointer damping
      const lerpAlpha = 1 - Math.exp(-5.5 * delta);
      pointer.cx += (pointer.tx - pointer.cx) * lerpAlpha;
      pointer.cy += (pointer.ty - pointer.cy) * lerpAlpha;

      root.rotation.y = pointer.cx * 0.28 + Math.sin(t * 0.25) * 0.08;
      root.rotation.x = pointer.cy * 0.18 + Math.cos(t * 0.22) * 0.05;

      // Core crystalline motion
      core.rotation.y = t * 0.38;
      core.rotation.x = t * 0.22;
      cage.rotation.y = -t * 0.24;
      cage.rotation.z = t * 0.18;
      innerSpark.rotation.y = t * 0.9;
      innerSpark.scale.setScalar(1 + Math.sin(t * 2.4) * 0.12);

      // Rings motion
      ring1.rotation.z = t * 0.26;
      ring2.rotation.x = -0.55 + t * 0.18;
      ring3.rotation.y = -0.35 - t * 0.14;

      // Orbiting Bee-Yellow light
      beeLight.position.x = Math.cos(t * 0.7) * 3.2;
      beeLight.position.y = Math.sin(t * 0.5) * 2.1;

      // 6 RIASEC nodes + active highlight
      const selected = activeRef.current;
      for (let i = 0; i < nodes.length; i++) {
        const node = nodes[i];
        const a = node.baseAngle + t * 0.28;
        const x = Math.cos(a) * node.radius;
        const y = Math.sin(a * 1.5) * 0.42;
        const z = Math.sin(a) * node.radius;
        node.mesh.position.set(x, y, z);

        const isActive = i === selected;
        const targetScale = isActive ? 1.55 + Math.sin(t * 4) * 0.1 : 1;
        node.mesh.scale.setScalar(targetScale);
        nodeMaterials[i].emissiveIntensity = isActive ? 1.15 : 0.3;

        if (isActive) {
          activeHalo.position.set(x, y, z);
          activeHalo.lookAt(camera.position);
          activeHalo.rotation.z = t * 1.8;
          activeHalo.scale.setScalar(1.15 + Math.sin(t * 4) * 0.1);
        }
      }

      stars.rotation.y = -t * 0.05;
      stars.rotation.x = Math.sin(t * 0.15) * 0.06;

      renderer.render(scene, camera);
      if (!motion.matches) frame = requestAnimationFrame(draw);
    }

    draw();

    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      mount.removeEventListener("pointermove", onPointerMove);
      mount.removeEventListener("pointerleave", onPointerLeave);
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Points) obj.geometry.dispose();
      });
      [coreMat, cageMat, innerSparkMat, ringBlueMat, ringDeepMat, ringBeeMat, haloMat, starMat, ...nodeMaterials].forEach(
        (m) => m.dispose(),
      );
      glowTex?.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, []);

  return <div ref={mountRef} className="absolute inset-0" aria-hidden="true" />;
}
