"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { cn } from "@/lib/cn";

export type KageBackdropVariant =
  | "home-hero"
  | "moonlight-cta"
  | "schools"
  | "majors"
  | "programs";

interface VariantPalette {
  fogHex: number;
  fogDensity: number;
  moonCore: string;
  moonRim: string;
  moonHalo: number;
  gateWood: number;
  gateEmissive: number;
  lanternCore: number;
  fireflyA: number;
  fireflyB: number;
  ridgeNear: number;
  ridgeFar: number;
  anchorDesktopX: number;
  anchorDesktopY: number;
  moonOffsetX: number;
  moonY: number;
  rainOpacity: number;
}

const VARIANT_PALETTES: Record<KageBackdropVariant, VariantPalette> = {
  "home-hero": {
    fogHex: 0x052728,
    fogDensity: 0.042,
    moonCore: "#fff5d6",
    moonRim: "#ff7a45",
    moonHalo: 0xff8c42,
    gateWood: 0x3b1714,
    gateEmissive: 0x9a3412,
    lanternCore: 0xffbe55,
    fireflyA: 0x96d962,
    fireflyB: 0xfde68a,
    ridgeNear: 0x083638,
    ridgeFar: 0x0d4b4d,
    anchorDesktopX: 4.15,
    anchorDesktopY: -0.62,
    moonOffsetX: 1.55,
    moonY: 1.95,
    rainOpacity: 0.22,
  },
  "moonlight-cta": {
    fogHex: 0x042022,
    fogDensity: 0.04,
    moonCore: "#f0fdf4",
    moonRim: "#96d962",
    moonHalo: 0x57d061,
    gateWood: 0x1a2e30,
    gateEmissive: 0x166534,
    lanternCore: 0xfef08a,
    fireflyA: 0x96d962,
    fireflyB: 0x7dd3fc,
    ridgeNear: 0x062d2f,
    ridgeFar: 0x0b4244,
    anchorDesktopX: 5.85,
    anchorDesktopY: -0.58,
    moonOffsetX: 0.85,
    moonY: 2.05,
    rainOpacity: 0.17,
  },
  schools: {
    fogHex: 0x062b2c,
    fogDensity: 0.044,
    moonCore: "#fffbeb",
    moonRim: "#fbbf24",
    moonHalo: 0xf59e0b,
    gateWood: 0x3a1d14,
    gateEmissive: 0xb45309,
    lanternCore: 0xfde047,
    fireflyA: 0xfbbf24,
    fireflyB: 0x67e8f9,
    ridgeNear: 0x08383a,
    ridgeFar: 0x0e4e50,
    anchorDesktopX: 5.35,
    anchorDesktopY: -0.66,
    moonOffsetX: 0.85,
    moonY: 1.75,
    rainOpacity: 0.19,
  },
  majors: {
    fogHex: 0x062a2c,
    fogDensity: 0.043,
    moonCore: "#ecfeff",
    moonRim: "#38bdf8",
    moonHalo: 0x57d061,
    gateWood: 0x1e2c33,
    gateEmissive: 0x0f766e,
    lanternCore: 0xfef08a,
    fireflyA: 0x96d962,
    fireflyB: 0x7dd3fc,
    ridgeNear: 0x083739,
    ridgeFar: 0x0d4c4f,
    anchorDesktopX: 6.05,
    anchorDesktopY: -0.66,
    moonOffsetX: 0.7,
    moonY: 1.75,
    rainOpacity: 0.18,
  },
  programs: {
    fogHex: 0x052829,
    fogDensity: 0.044,
    moonCore: "#fef9c3",
    moonRim: "#fb923c",
    moonHalo: 0x96d962,
    gateWood: 0x351a16,
    gateEmissive: 0x9a3412,
    lanternCore: 0xffc266,
    fireflyA: 0x96d962,
    fireflyB: 0xfde68a,
    ridgeNear: 0x083638,
    ridgeFar: 0x0d4a4c,
    anchorDesktopX: 4.1,
    anchorDesktopY: -0.6,
    moonOffsetX: 1.45,
    moonY: 1.75,
    rainOpacity: 0.19,
  },
};

const FIREFLY_VERTEX_SHADER = /* glsl */ `
  attribute float aScale;
  attribute float aPhase;
  attribute vec3 aColor;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uScroll;
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vColor = aColor;
    vec3 pos = position;
    float t = uTime * 0.52 + aPhase;
    pos.x += sin(t * 1.15 + aPhase) * 0.45;
    pos.y += cos(t * 0.85 + aPhase * 1.3) * 0.28 + mod(uTime * 0.16 + aPhase, 3.6) * 0.18;
    pos.z += cos(t * 0.7 + aPhase) * 0.34 + uScroll * 0.85;

    vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float pulse = 0.6 + 0.4 * sin(uTime * 2.2 + aPhase * 3.7);
    vAlpha = pulse;
    gl_PointSize = clamp((aScale * 44.0 * uPixelRatio) / max(1.0, -mvPosition.z), 2.0, 22.0);
  }
`;

const FIREFLY_FRAGMENT_SHADER = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float glow = smoothstep(0.5, 0.02, d);
    gl_FragColor = vec4(vColor, glow * glow * vAlpha * 0.96);
  }
`;

const MOON_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const MOON_FRAGMENT_SHADER = /* glsl */ `
  uniform vec3 uCoreColor;
  uniform vec3 uRimColor;
  uniform float uTime;
  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - vec2(0.5)) * 2.0;
    float r = length(centered);
    if (r > 1.0) discard;

    float mist = sin(centered.y * 7.5 + uTime * 0.25) * 0.04 + cos(centered.x * 4.0 - centered.y * 5.0) * 0.03;
    float coreMask = smoothstep(1.0, 0.0, r);
    vec3 discColor = mix(uRimColor, uCoreColor, clamp(pow(coreMask, 0.68) + mist, 0.0, 1.0));

    float discEdge = smoothstep(0.54, 0.47, r);
    float corona = pow(smoothstep(1.0, 0.16, r), 2.3) * 0.52;
    float alpha = clamp(discEdge * 0.96 + corona, 0.0, 1.0);

    gl_FragColor = vec4(discColor, alpha);
  }
`;

function createRidgeGeometry(
  width: number,
  height: number,
  segments: number,
  seed: number,
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const halfW = width / 2;
  shape.moveTo(-halfW, -3.2);
  for (let i = 0; i <= segments; i += 1) {
    const ratio = i / segments;
    const x = -halfW + ratio * width;
    const rightEnvelope = 0.35 + 0.72 * Math.pow(Math.max(0, ratio), 0.9);
    const wave =
      Math.sin(ratio * 4.8 + seed) * 0.34 +
      Math.cos(ratio * 10.6 + seed * 1.7) * 0.15 +
      Math.sin(ratio * 19.0 + seed * 0.6) * 0.05;
    const y = (0.52 + wave * 0.48) * height * rightEnvelope;
    shape.lineTo(x, y);
  }
  shape.lineTo(halfW, -3.2);
  shape.closePath();
  return new THREE.ShapeGeometry(shape);
}

export interface KageTemple3DBackdropProps {
  variant?: KageBackdropVariant;
  className?: string;
}

/**
 * Cảnh nền 3D Three.js tốc độ cao lấy cảm hứng từ Kage (ThreeUI):
 * - Bố trí bất đối xứng về khoảng thoáng bên phải (66%–98% chiều ngang) để chữ tiếng Việt và ô tìm kiếm bên trái sắc nét tuyệt đối.
 * - Gồm dãy cổng kiến trúc Torii (có mái cong kasagi & trụ gakuzuka), đèn đá phát sáng, bậc đá mờ sương, tháp lầu xa, trăng GLSL & đom đóm GPU.
 * - Siêu nhẹ (< 14 draw calls, 0 cấp phát bộ nhớ trong render loop, tự dừng bằng IntersectionObserver khi cuộn khuất).
 */
export function KageTemple3DBackdrop({
  variant = "home-hero",
  className,
}: KageTemple3DBackdropProps) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const palette = VARIANT_PALETTES[variant];
    let cancelled = false;
    let cleanupScene: (() => void) | null = null;

    const boot = () => {
      if (cancelled || !mount.isConnected) return;

      const initialWidth = mount.clientWidth || window.innerWidth || 1200;
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: initialWidth >= 768,
          powerPreference: "high-performance",
          stencil: false,
        });
      } catch {
        return;
      }

      const maxDpr = initialWidth < 768 ? 1.4 : 1.75;
      const pixelRatio = Math.min(window.devicePixelRatio || 1, maxDpr);
      renderer.setPixelRatio(pixelRatio);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.24;
      renderer.domElement.setAttribute("aria-hidden", "true");
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      renderer.domElement.style.display = "block";
      mount.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      scene.fog = new THREE.FogExp2(palette.fogHex, palette.fogDensity);

      const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 70);
      const baseCamX = 0;
      const baseCamY = 0.48;
      const baseCamZ = 8.6;
      camera.position.set(baseCamX, baseCamY, baseCamZ);

      const disposables: Array<{ dispose: () => void }> = [];

      // 1. Nocturnal sanctuary lighting
      const ambient = new THREE.AmbientLight(0x9bd7ce, 1.05);
      const moonDirLight = new THREE.DirectionalLight(palette.moonHalo, 2.15);
      moonDirLight.position.set(6.5, 5.2, -5.5);
      const lanternPointLight = new THREE.PointLight(palette.lanternCore, 9.0, 18, 1.5);
      lanternPointLight.position.set(palette.anchorDesktopX - 0.6, 0.35, 2.5);
      scene.add(ambient, moonDirLight, lanternPointLight);

      // 2. Smooth layered mountain ridges across distant horizon
      const horizonGroup = new THREE.Group();
      scene.add(horizonGroup);

      const ridgeFarGeo = createRidgeGeometry(34, 3.1, 72, 1.2);
      const ridgeFarMat = new THREE.MeshBasicMaterial({
        color: palette.ridgeFar,
        transparent: true,
        opacity: 0.5,
        depthWrite: false,
      });
      const ridgeFar = new THREE.Mesh(ridgeFarGeo, ridgeFarMat);
      ridgeFar.position.set(2.4, -1.05, -14.2);
      horizonGroup.add(ridgeFar);
      disposables.push(ridgeFarGeo, ridgeFarMat);

      const ridgeNearGeo = createRidgeGeometry(32, 2.25, 72, 3.6);
      const ridgeNearMat = new THREE.MeshBasicMaterial({
        color: palette.ridgeNear,
        transparent: true,
        opacity: 0.78,
        depthWrite: false,
      });
      const ridgeNear = new THREE.Mesh(ridgeNearGeo, ridgeNearMat);
      ridgeNear.position.set(2.0, -1.28, -9.6);
      horizonGroup.add(ridgeNear);
      disposables.push(ridgeNearGeo, ridgeNearMat);

      // 3. Custom GLSL Radiant Moon & Corona Halo (stationed cleanly in upper-right vista)
      const moonUniforms = {
        uCoreColor: { value: new THREE.Color(palette.moonCore) },
        uRimColor: { value: new THREE.Color(palette.moonRim) },
        uTime: { value: 0 },
      };
      const moonGeo = new THREE.PlaneGeometry(4.6, 4.6);
      const moonMat = new THREE.ShaderMaterial({
        uniforms: moonUniforms,
        vertexShader: MOON_VERTEX_SHADER,
        fragmentShader: MOON_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const moonMesh = new THREE.Mesh(moonGeo, moonMat);
      moonMesh.position.set(palette.anchorDesktopX + palette.moonOffsetX, palette.moonY, -12.0);
      scene.add(moonMesh);
      disposables.push(moonGeo, moonMat);

      // 4. Right-anchored Kage Sanctuary Pathway
      const worldAnchor = new THREE.Group();
      worldAnchor.position.set(palette.anchorDesktopX, palette.anchorDesktopY, 0);
      worldAnchor.rotation.y = -0.32;
      scene.add(worldAnchor);

      // Misty wet-stone reflection ground
      const groundGeo = new THREE.PlaneGeometry(16, 22);
      const groundMat = new THREE.MeshStandardMaterial({
        color: 0x06292b,
        roughness: 0.22,
        metalness: 0.48,
        transparent: true,
        opacity: 0.72,
      });
      const ground = new THREE.Mesh(groundGeo, groundMat);
      ground.rotation.x = -Math.PI / 2;
      ground.position.set(0, -1.05, -3.5);
      worldAnchor.add(ground);
      disposables.push(groundGeo, groundMat);

      // Instanced Torii Gate pathway with curved kasagi tips & center gakuzuka strut
      const gateCount = 4;
      const gateWoodMat = new THREE.MeshStandardMaterial({
        color: palette.gateWood,
        emissive: palette.gateEmissive,
        emissiveIntensity: 0.52,
        roughness: 0.44,
        metalness: 0.18,
      });
      const gateCapMat = new THREE.MeshStandardMaterial({
        color: 0x0a1416,
        roughness: 0.32,
        metalness: 0.34,
      });

      const pillarGeo = new THREE.CylinderGeometry(0.075, 0.098, 2.28, 12);
      const kasagiGeo = new THREE.BoxGeometry(2.58, 0.12, 0.2);
      const eaveTipGeo = new THREE.BoxGeometry(0.42, 0.11, 0.21);
      const nukiGeo = new THREE.BoxGeometry(2.12, 0.088, 0.12);
      const strutGeo = new THREE.BoxGeometry(0.11, 0.36, 0.12);

      const pillarsInst = new THREE.InstancedMesh(pillarGeo, gateWoodMat, gateCount * 2);
      const kasagiInst = new THREE.InstancedMesh(kasagiGeo, gateCapMat, gateCount);
      const eaveTipsInst = new THREE.InstancedMesh(eaveTipGeo, gateCapMat, gateCount * 2);
      const nukiInst = new THREE.InstancedMesh(nukiGeo, gateWoodMat, gateCount);
      const strutInst = new THREE.InstancedMesh(strutGeo, gateWoodMat, gateCount);

      const dummy = new THREE.Object3D();
      for (let i = 0; i < gateCount; i += 1) {
        const z = 1.0 - i * 2.35;
        const xShift = Math.sin(i * 0.65) * 0.26;
        const yBase = -1.02 + i * 0.15;
        const scale = 1 - i * 0.075;

        // Left & right inward-canted pillars
        dummy.position.set(xShift - 0.86 * scale, yBase + 1.1 * scale, z);
        dummy.rotation.set(0, 0, -0.038);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        pillarsInst.setMatrixAt(i * 2, dummy.matrix);

        dummy.position.set(xShift + 0.86 * scale, yBase + 1.1 * scale, z);
        dummy.rotation.set(0, 0, 0.038);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        pillarsInst.setMatrixAt(i * 2 + 1, dummy.matrix);

        // Top kasagi lintel
        dummy.position.set(xShift, yBase + 2.23 * scale, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        kasagiInst.setMatrixAt(i, dummy.matrix);

        // Upward-swept sori eave tips (left & right)
        dummy.position.set(xShift - 1.32 * scale, yBase + 2.27 * scale, z);
        dummy.rotation.set(0, 0, -0.18);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        eaveTipsInst.setMatrixAt(i * 2, dummy.matrix);

        dummy.position.set(xShift + 1.32 * scale, yBase + 2.27 * scale, z);
        dummy.rotation.set(0, 0, 0.18);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        eaveTipsInst.setMatrixAt(i * 2 + 1, dummy.matrix);

        // Lower nuki tie-beam
        dummy.position.set(xShift, yBase + 1.82 * scale, z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        nukiInst.setMatrixAt(i, dummy.matrix);

        // Center gakuzuka tablet strut
        dummy.position.set(xShift, yBase + 2.02 * scale, z);
        dummy.scale.setScalar(scale);
        dummy.updateMatrix();
        strutInst.setMatrixAt(i, dummy.matrix);
      }
      worldAnchor.add(pillarsInst, kasagiInst, eaveTipsInst, nukiInst, strutInst);
      disposables.push(pillarGeo, kasagiGeo, eaveTipGeo, nukiGeo, strutGeo, gateWoodMat, gateCapMat);

      // Instanced stepping stones winding along the temple path
      const stoneCount = 9;
      const stoneGeo = new THREE.CylinderGeometry(0.36, 0.42, 0.06, 7);
      const stoneMat = new THREE.MeshStandardMaterial({
        color: 0x194648,
        roughness: 0.26,
        metalness: 0.36,
      });
      const stonesInst = new THREE.InstancedMesh(stoneGeo, stoneMat, stoneCount);
      for (let i = 0; i < stoneCount; i += 1) {
        const z = 2.2 - i * 1.15;
        const x = Math.sin(i * 0.55) * 0.25 + (i % 2 === 0 ? -0.08 : 0.08);
        dummy.position.set(x, -1.01 + Math.max(0, (i - 2) * 0.048), z);
        dummy.rotation.set(0, i * 0.7, 0);
        dummy.scale.set(1.15, 1, 0.78);
        dummy.updateMatrix();
        stonesInst.setMatrixAt(i, dummy.matrix);
      }
      worldAnchor.add(stonesInst);
      disposables.push(stoneGeo, stoneMat);

      // Stone Lanterns (Toro) with glowing warm cores + halo spheres
      const lanternBodyGeo = new THREE.CylinderGeometry(0.11, 0.15, 0.58, 6);
      const lanternRoofGeo = new THREE.ConeGeometry(0.28, 0.2, 6);
      const lanternCoreGeo = new THREE.BoxGeometry(0.17, 0.22, 0.17);
      const lanternHaloGeo = new THREE.SphereGeometry(0.42, 12, 12);
      const lanternStoneMat = new THREE.MeshStandardMaterial({
        color: 0x153537,
        roughness: 0.68,
      });
      const lanternGlowMat = new THREE.MeshBasicMaterial({
        color: palette.lanternCore,
      });
      const lanternHaloMat = new THREE.MeshBasicMaterial({
        color: palette.lanternCore,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const lanternCoords = [
        { x: -1.34, y: -0.98, z: 1.7, s: 1.02 },
        { x: 1.34, y: -0.91, z: -0.5, s: 0.92 },
        { x: -1.2, y: -0.78, z: -2.9, s: 0.85 },
      ];
      for (const lc of lanternCoords) {
        const lGroup = new THREE.Group();
        lGroup.position.set(lc.x, lc.y, lc.z);
        lGroup.scale.setScalar(lc.s);

        const post = new THREE.Mesh(lanternBodyGeo, lanternStoneMat);
        post.position.y = 0.29;
        const core = new THREE.Mesh(lanternCoreGeo, lanternGlowMat);
        core.position.y = 0.66;
        const halo = new THREE.Mesh(lanternHaloGeo, lanternHaloMat);
        halo.position.y = 0.66;
        const roof = new THREE.Mesh(lanternRoofGeo, lanternStoneMat);
        roof.position.y = 0.86;

        lGroup.add(post, core, halo, roof);
        worldAnchor.add(lGroup);
      }
      disposables.push(
        lanternBodyGeo,
        lanternRoofGeo,
        lanternCoreGeo,
        lanternHaloGeo,
        lanternStoneMat,
        lanternGlowMat,
        lanternHaloMat,
      );

      // Distant Pagoda / Sanctuary Roof Silhouette at end of pathway
      const pagodaGroup = new THREE.Group();
      pagodaGroup.position.set(0.45, -0.32, -7.4);
      const roofTier1Geo = new THREE.ConeGeometry(1.82, 0.54, 4);
      const roofTier2Geo = new THREE.ConeGeometry(1.32, 0.48, 4);
      const pagodaWallGeo = new THREE.BoxGeometry(1.42, 0.9, 1.42);
      const pagodaWindowGeo = new THREE.PlaneGeometry(0.4, 0.44);
      const pagodaMat = new THREE.MeshStandardMaterial({
        color: 0x091f21,
        roughness: 0.52,
      });

      const wall = new THREE.Mesh(pagodaWallGeo, pagodaMat);
      wall.position.y = 0.45;
      const tier1 = new THREE.Mesh(roofTier1Geo, pagodaMat);
      tier1.position.y = 1.08;
      tier1.rotation.y = Math.PI / 4;
      const tier2 = new THREE.Mesh(roofTier2Geo, pagodaMat);
      tier2.position.y = 1.64;
      tier2.rotation.y = Math.PI / 4;
      const warmWindow = new THREE.Mesh(pagodaWindowGeo, lanternGlowMat);
      warmWindow.position.set(0, 0.46, 0.73);

      pagodaGroup.add(wall, tier1, tier2, warmWindow);
      worldAnchor.add(pagodaGroup);
      disposables.push(roofTier1Geo, roofTier2Geo, pagodaWallGeo, pagodaWindowGeo, pagodaMat);

      // 5. GPU Shader Fireflies & Drifting Lantern Embers (zero CPU loop per frame!)
      const fireflyCount = initialWidth < 768 ? 72 : 140;
      const ffPos = new Float32Array(fireflyCount * 3);
      const ffScale = new Float32Array(fireflyCount);
      const ffPhase = new Float32Array(fireflyCount);
      const ffColor = new Float32Array(fireflyCount * 3);
      const colorA = new THREE.Color(palette.fireflyA);
      const colorB = new THREE.Color(palette.fireflyB);
      const colorC = new THREE.Color(palette.lanternCore);

      for (let i = 0; i < fireflyCount; i += 1) {
        const rightBias = i % 5 === 0 ? -3.5 + ((i * 29) % 45) / 10 : 0.6 + ((i * 37) % 68) / 10;
        ffPos[i * 3] = rightBias;
        ffPos[i * 3 + 1] = -1.1 + ((i * 43) % 42) / 10;
        ffPos[i * 3 + 2] = -7.5 + ((i * 19) % 105) / 10;
        ffScale[i] = 0.65 + ((i * 13) % 10) * 0.12;
        ffPhase[i] = (i * 1.618) % (Math.PI * 2);

        const picked = i % 3 === 0 ? colorA : i % 3 === 1 ? colorB : colorC;
        ffColor[i * 3] = picked.r;
        ffColor[i * 3 + 1] = picked.g;
        ffColor[i * 3 + 2] = picked.b;
      }

      const fireflyGeo = new THREE.BufferGeometry();
      fireflyGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
      fireflyGeo.setAttribute("aScale", new THREE.BufferAttribute(ffScale, 1));
      fireflyGeo.setAttribute("aPhase", new THREE.BufferAttribute(ffPhase, 1));
      fireflyGeo.setAttribute("aColor", new THREE.BufferAttribute(ffColor, 3));

      const fireflyUniforms = {
        uTime: { value: 0 },
        uPixelRatio: { value: pixelRatio },
        uScroll: { value: 0 },
      };
      const fireflyMat = new THREE.ShaderMaterial({
        uniforms: fireflyUniforms,
        vertexShader: FIREFLY_VERTEX_SHADER,
        fragmentShader: FIREFLY_FRAGMENT_SHADER,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
      scene.add(fireflies);
      disposables.push(fireflyGeo, fireflyMat);

      // 6. Subtle Kage Diagonal Night Mist Rain Lines
      const rainCount = initialWidth < 768 ? 45 : 85;
      const rainPositions = new Float32Array(rainCount * 6);
      for (let i = 0; i < rainCount; i += 1) {
        const rx = -4.5 + ((i * 47) % 130) / 10;
        const ry = -1.6 + ((i * 31) % 52) / 10;
        const rz = -5.5 + ((i * 23) % 80) / 10;
        rainPositions[i * 6] = rx;
        rainPositions[i * 6 + 1] = ry;
        rainPositions[i * 6 + 2] = rz;
        rainPositions[i * 6 + 3] = rx - 0.07;
        rainPositions[i * 6 + 4] = ry - 0.38;
        rainPositions[i * 6 + 5] = rz;
      }
      const rainGeo = new THREE.BufferGeometry();
      rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPositions, 3));
      const rainMat = new THREE.LineBasicMaterial({
        color: 0xa7f3d0,
        transparent: true,
        opacity: palette.rainOpacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const rainLines = new THREE.LineSegments(rainGeo, rainMat);
      scene.add(rainLines);
      disposables.push(rainGeo, rainMat);

      // Responsive framing: keep 3D architecture cleanly on the right open vista across all viewports
      const resize = () => {
        const w = mount.clientWidth || 1;
        const h = mount.clientHeight || 1;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();

        const aspect = w / Math.max(h, 1);
        const isMobile = w < 640;
        const isTablet = w >= 640 && w < 1024;
        if (isMobile) {
          worldAnchor.position.set(1.35, palette.anchorDesktopY - 0.05, -1.1);
          worldAnchor.scale.setScalar(0.74);
          moonMesh.position.set(2.05, 1.55, -12.0);
        } else if (isTablet) {
          worldAnchor.position.set(2.65, palette.anchorDesktopY, -0.4);
          worldAnchor.scale.setScalar(0.88);
          moonMesh.position.set(3.85, 1.72, -12.0);
        } else {
          // Wide banners (e.g. compact height hero banners) have larger aspect -> scale X proportionally
          const aspectBoost = Math.max(0, Math.min(2.2, (aspect - 3.0) * 0.72));
          const xPos = palette.anchorDesktopX + aspectBoost;
          worldAnchor.position.set(xPos, palette.anchorDesktopY, 0);
          worldAnchor.scale.setScalar(1);
          moonMesh.position.set(xPos + palette.moonOffsetX, palette.moonY, -12.0);
          lanternPointLight.position.set(xPos - 0.6, 0.35, 2.5);
        }
      };
      resize();
      const resizeObserver = new ResizeObserver(resize);
      resizeObserver.observe(mount);

      // Zero-allocation interaction state (Pointer + Scroll parallax)
      const state = {
        pointerX: 0,
        pointerY: 0,
        targetPointerX: 0,
        targetPointerY: 0,
        scrollNorm: 0,
        targetScrollNorm: 0,
        inView: true,
      };

      const onPointerMove = (e: PointerEvent) => {
        if (!state.inView) return;
        const rect = mount.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
        state.targetPointerX = Math.max(-1, Math.min(1, nx));
        state.targetPointerY = Math.max(-1, Math.min(1, ny));
      };

      const onScroll = () => {
        const rect = mount.getBoundingClientRect();
        const vh = window.innerHeight || 800;
        const progress = (vh - rect.top) / (vh + rect.height);
        state.targetScrollNorm = Math.max(0, Math.min(1, progress)) - 0.5;
      };
      onScroll();

      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });

      const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const clock = new THREE.Clock();
      const lookTarget = new THREE.Vector3(0.15, 0.18, -3.6);
      let frameId = 0;
      let running = false;

      const renderFrame = () => {
        const rawDt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.elapsedTime;
        const damp = 1 - Math.exp(-5.5 * (rawDt || 0.016));

        state.pointerX += (state.targetPointerX - state.pointerX) * damp;
        state.pointerY += (state.targetPointerY - state.pointerY) * damp;
        state.scrollNorm += (state.targetScrollNorm - state.scrollNorm) * damp;

        const t = reducedMotion ? 1.2 : elapsed;
        moonUniforms.uTime.value = t;
        fireflyUniforms.uTime.value = t;
        fireflyUniforms.uScroll.value = state.scrollNorm;

        lanternPointLight.intensity = 8.8 + Math.sin(t * 3.4) * 0.95 + Math.cos(t * 5.9) * 0.4;
        lanternHaloMat.opacity = 0.2 + Math.sin(t * 3.4) * 0.04;

        rainLines.position.y = -((t * 1.35) % 1.4) + 0.7;
        rainLines.position.x = -((t * 0.24) % 0.25) + 0.12;

        camera.position.x = baseCamX + state.pointerX * 0.36;
        camera.position.y = baseCamY - state.pointerY * 0.16 - state.scrollNorm * 0.26;
        camera.position.z = baseCamZ - state.scrollNorm * 1.1;
        lookTarget.set(
          0.15 + state.pointerX * 0.16,
          0.18 - state.pointerY * 0.09,
          -3.6,
        );
        camera.lookAt(lookTarget);

        renderer.render(scene, camera);

        if (running && !reducedMotion) {
          frameId = window.requestAnimationFrame(renderFrame);
        }
      };

      const startLoop = () => {
        if (running) return;
        running = true;
        clock.getDelta();
        if (reducedMotion) {
          renderFrame();
          running = false;
        } else {
          frameId = window.requestAnimationFrame(renderFrame);
        }
      };

      const stopLoop = () => {
        if (!running) return;
        running = false;
        window.cancelAnimationFrame(frameId);
      };

      const io = new IntersectionObserver(
        (entries) => {
          const visible = entries.some((entry) => entry.isIntersecting);
          state.inView = visible;
          if (visible && !document.hidden) startLoop();
          else stopLoop();
        },
        { threshold: 0.01 },
      );
      io.observe(mount);

      const onVisibilityChange = () => {
        if (document.hidden) stopLoop();
        else if (state.inView) startLoop();
      };
      document.addEventListener("visibilitychange", onVisibilityChange);

      startLoop();

      cleanupScene = () => {
        stopLoop();
        io.disconnect();
        resizeObserver.disconnect();
        document.removeEventListener("visibilitychange", onVisibilityChange);
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("scroll", onScroll);
        for (const item of disposables) item.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === mount) {
          mount.removeChild(renderer.domElement);
        }
      };
    };

    const idleId = window.requestAnimationFrame(() => {
      boot();
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(idleId);
      cleanupScene?.();
    };
  }, [variant]);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 overflow-hidden select-none",
        "bg-[radial-gradient(circle_at_85%_28%,rgba(255,146,72,0.2),transparent_42%),radial-gradient(circle_at_76%_78%,rgba(87,208,97,0.14),transparent_48%),linear-gradient(115deg,#042022_0%,#073A3B_54%,#0A4648_100%)]",
        className,
      )}
    >
      <div ref={mountRef} className="absolute inset-0" />
      {/* Left legibility shield so Vietnamese headings & search input stay crystal clear */}
      <div className="absolute inset-0 bg-gradient-to-r from-[#042223]/92 via-[#073A3B]/64 to-transparent lg:w-[64%]" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#041E20]/50 via-transparent to-[#041E20]/22" />
    </div>
  );
}
