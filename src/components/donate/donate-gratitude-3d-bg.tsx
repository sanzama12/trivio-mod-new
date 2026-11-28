"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

function createStarTexture(): THREE.CanvasTexture | null {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const gradient = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  gradient.addColorStop(0, "rgba(255,255,255,1)");
  gradient.addColorStop(0.25, "rgba(254,240,138,0.85)");
  gradient.addColorStop(0.6, "rgba(125,211,252,0.22)");
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 64, 64);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/**
 * Full-bleed ethereal 3D WebGL backdrop floating behind the thank-you banner copy.
 * Takes zero layout space (`absolute inset-0 pointer-events-none`) so the UI stays untouched.
 */
export function DonateGratitude3DBg() {
  const mountRef = useRef<HTMLDivElement>(null);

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
    renderer.toneMappingExposure = 1.28;
    renderer.domElement.setAttribute("aria-hidden", "true");
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 80);
    camera.position.set(0, 0, 9.6);

    const disposables: Array<{ dispose: () => void }> = [];

    // 3-color atmospheric studio lights (Sky Blue + White + Bee Yellow)
    const ambient = new THREE.AmbientLight(0xe0f2fe, 1.5);
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
    keyLight.position.set(5, 6, 7);
    const skyLight = new THREE.PointLight(0x38bdf8, 8, 22);
    skyLight.position.set(-4, -2, 4);
    const beeLight = new THREE.PointLight(0xfacc15, 10, 20);
    beeLight.position.set(3.4, 1.8, 4.5);
    scene.add(ambient, keyLight, skyLight, beeLight);

    // Anchor sculpture gently to the upper-right negative space so left typography stays airy
    const anchor = new THREE.Group();
    anchor.position.set(2.85, 0.48, -0.4);
    scene.add(anchor);

    // Translucent 3D Heart Core (Bee-Gold iridescence)
    const heartShape = new THREE.Shape();
    heartShape.moveTo(0, 0.25);
    heartShape.bezierCurveTo(0, 0.72, -0.64, 0.94, -0.96, 0.52);
    heartShape.bezierCurveTo(-1.32, 0.08, -0.96, -0.56, 0, -1.14);
    heartShape.bezierCurveTo(0.96, -0.56, 1.32, 0.08, 0.96, 0.52);
    heartShape.bezierCurveTo(0.64, 0.94, 0, 0.72, 0, 0.25);

    const heartGeo = new THREE.ExtrudeGeometry(heartShape, {
      depth: 0.3,
      bevelEnabled: true,
      bevelThickness: 0.13,
      bevelSize: 0.11,
      bevelSegments: 6,
      curveSegments: 28,
    });
    heartGeo.center();

    const heartMat = new THREE.MeshPhysicalMaterial({
      color: 0xfacc15,
      emissive: 0xd97706,
      emissiveIntensity: 0.36,
      metalness: 0.35,
      roughness: 0.14,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      iridescence: 0.9,
      transparent: true,
      opacity: 0.86,
    });
    const heartMesh = new THREE.Mesh(heartGeo, heartMat);
    heartMesh.scale.setScalar(0.92);
    anchor.add(heartMesh);
    disposables.push(heartGeo, heartMat);

    // Holographic wireframe aura around heart
    const cageGeo = new THREE.IcosahedronGeometry(1.48, 1);
    const cageMat = new THREE.MeshBasicMaterial({
      color: 0xbae6fd,
      wireframe: true,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    anchor.add(cageMesh);
    disposables.push(cageGeo, cageMat);

    // Ethereal glowing orbital rings
    const ring1Geo = new THREE.TorusGeometry(2.1, 0.028, 16, 110);
    const ring1Mat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
    });
    const ring1 = new THREE.Mesh(ring1Geo, ring1Mat);
    ring1.rotation.set(1.05, -0.35, 0.2);
    anchor.add(ring1);
    disposables.push(ring1Geo, ring1Mat);

    const ring2Geo = new THREE.TorusGeometry(2.65, 0.022, 16, 120);
    const ring2Mat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
    });
    const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
    ring2.rotation.set(-0.95, 0.45, -0.15);
    anchor.add(ring2);
    disposables.push(ring2Geo, ring2Mat);

    // Floating crystalline sky & bee-gold polyhedra across negative space
    const prismGeo = new THREE.OctahedronGeometry(0.18, 0);
    const prismGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xfef08a,
      emissive: 0xfacc15,
      emissiveIntensity: 0.45,
      metalness: 0.4,
      roughness: 0.15,
      transparent: true,
      opacity: 0.85,
    });
    const prismSkyMat = new THREE.MeshPhysicalMaterial({
      color: 0xe0f2fe,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      metalness: 0.15,
      roughness: 0.12,
      transparent: true,
      opacity: 0.72,
    });
    disposables.push(prismGeo, prismGoldMat, prismSkyMat);

    const satellites = [
      { mesh: new THREE.Mesh(prismGeo, prismGoldMat), orbit: 2.15, speed: 0.45, phase: 0.3, yAmp: 0.35 },
      { mesh: new THREE.Mesh(prismGeo, prismSkyMat), orbit: 2.65, speed: -0.35, phase: 2.1, yAmp: 0.42 },
      { mesh: new THREE.Mesh(prismGeo, prismGoldMat), orbit: 1.85, speed: 0.55, phase: 4.0, yAmp: 0.25 },
      { mesh: new THREE.Mesh(prismGeo, prismSkyMat), orbit: 3.1, speed: -0.26, phase: 5.1, yAmp: 0.45 },
    ];
    for (const sat of satellites) {
      sat.mesh.scale.setScalar(0.85);
      anchor.add(sat.mesh);
    }

    // Drifting ambient starlight field across entire banner
    const particleCount = 95;
    const positions = new Float32Array(particleCount * 3);
    const colors = new Float32Array(particleCount * 3);
    const palette = [
      new THREE.Color(0xfef08a),
      new THREE.Color(0xffffff),
      new THREE.Color(0x7dd3fc),
    ];
    for (let i = 0; i < particleCount; i += 1) {
      positions[i * 3] = ((i * 37) % 140) / 10 - 7;
      positions[i * 3 + 1] = ((i * 53) % 70) / 10 - 3.5;
      positions[i * 3 + 2] = ((i * 19) % 40) / 10 - 2.4;
      const c = palette[i % palette.length];
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    const starsGeo = new THREE.BufferGeometry();
    starsGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    starsGeo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const starTexture = createStarTexture();
    const starsMat = new THREE.PointsMaterial({
      size: 0.26,
      map: starTexture ?? undefined,
      vertexColors: true,
      transparent: true,
      opacity: 0.8,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const stars = new THREE.Points(starsGeo, starsMat);
    scene.add(stars);
    disposables.push(starsGeo, starsMat);
    if (starTexture) disposables.push(starTexture);

    const resize = () => {
      const width = mount.clientWidth || 1;
      const height = mount.clientHeight || 1;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();

      // Adapt sculpture X offset gracefully between narrow mobile and wide desktop cards
      const isNarrow = width < 640;
      anchor.position.x = isNarrow ? 0.9 : 2.95;
      anchor.position.y = isNarrow ? 1.15 : 0.42;
      anchor.scale.setScalar(isNarrow ? 0.72 : 1);
    };
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(mount);

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const onPointerMove = (event: PointerEvent) => {
      const rect = mount.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      pointer.targetX = Math.max(-1, Math.min(1, nx));
      pointer.targetY = Math.max(-1, Math.min(1, ny));
    };
    window.addEventListener("pointermove", onPointerMove, { passive: true });

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const clock = new THREE.Clock();
    let frameId = 0;

    const tick = () => {
      const elapsed = clock.getElapsedTime();
      pointer.x += (pointer.targetX - pointer.x) * 0.05;
      pointer.y += (pointer.targetY - pointer.y) * 0.05;

      const t = reducedMotion ? 0.4 : elapsed;
      heartMesh.rotation.y = Math.sin(t * 0.55) * 0.32 + pointer.x * 0.25;
      heartMesh.rotation.x = Math.cos(t * 0.42) * 0.1 - pointer.y * 0.14;
      heartMesh.position.y = Math.sin(t * 1.1) * 0.14;

      cageMesh.rotation.y = -t * 0.18;
      cageMesh.rotation.x = t * 0.12;
      ring1.rotation.z = 0.2 + t * 0.22;
      ring2.rotation.z = -0.15 - t * 0.16;

      for (const sat of satellites) {
        const angle = sat.phase + t * sat.speed;
        sat.mesh.position.set(
          Math.cos(angle) * sat.orbit,
          Math.sin(angle * 1.4) * sat.yAmp,
          Math.sin(angle) * (sat.orbit * 0.45),
        );
        sat.mesh.rotation.x = t * 0.9;
        sat.mesh.rotation.y = t * 0.7;
      }

      stars.rotation.y = t * 0.02 + pointer.x * 0.04;
      stars.rotation.x = -pointer.y * 0.03;

      renderer.render(scene, camera);
      if (!reducedMotion) {
        frameId = window.requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("pointermove", onPointerMove);
      observer.disconnect();
      for (const item of disposables) item.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden opacity-90"
    />
  );
}
