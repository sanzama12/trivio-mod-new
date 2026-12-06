"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { LuArrowRight, LuArrowUpRight, LuPause, LuPlay, LuSparkles } from "react-icons/lu";
import { cn } from "@/lib/cn";
import styles from "./knowledge-odyssey-3d.module.css";

export interface OdysseyChapter {
  index: string;
  shortTitle: string;
  phaseLabel: string;
  vesselState: string;
  title: string;
  description: string;
  primaryLabel: string;
  primaryHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  progressTarget: number;
}

const CHAPTERS: readonly OdysseyChapter[] = [
  {
    index: "01",
    shortTitle: "Bến bờ Tri thức",
    phaseLabel: "HẢI TRÌNH KHỞI ĐẦU · BIỂN HỌC THỨC",
    vesselState: "Thuyền buồm Tri thức",
    title: "Con thuyền học thức căng buồm giữa đại dương dữ liệu",
    description:
      "Từ nền tảng kiến thức phổ thông, những trang sách mở lối dẫn con thuyền vượt sóng mù thông tin — định vị 600 trường đại học, học viện & cao đẳng trên toàn quốc.",
    primaryLabel: "Khám phá 600 trường",
    primaryHref: "/truong",
    secondaryLabel: "Lọc bậc Cao đẳng",
    secondaryHref: "/truong?level=cao-dang",
    progressTarget: 0.08,
  },
  {
    index: "02",
    shortTitle: "La bàn Định hướng",
    phaseLabel: "ĐỐI CHIẾU ĐA CHIỀU · LA BÀN HOLLAND",
    vesselState: "Định tuyến Tinh tú",
    title: "Giải mã bản thân bằng la bàn Holland RIASEC & điểm chuẩn",
    description:
      "60 câu hỏi chuẩn O*NET kết hợp lịch sử điểm chuẩn nhiều năm giúp đo chính xác độ khớp giữa năng lực học tập, học phí gia đình và sở thích nghề nghiệp.",
    primaryLabel: "Làm trắc nghiệm 60 câu",
    primaryHref: "/trac-nghiem",
    secondaryLabel: "Xem xu hướng điểm",
    secondaryHref: "/xu-huong-diem-chuan",
    progressTarget: 0.36,
  },
  {
    index: "03",
    shortTitle: "Cổng Chuyển hóa",
    phaseLabel: "KHOẢNH KHẮC BỨT PHÁ · HÓA TÀU VŨ TRỤ",
    vesselState: "Chuyển hóa Vũ trụ",
    title: "Vượt cổng tinh tú: Con thuyền học thức hóa Tàu vũ trụ",
    description:
      "Khi tri thức tích lũy đủ sâu và lựa chọn ngành học đã sáng rõ, cánh buồm cổ điển khép lại thành đôi cánh phản lực đưa bạn bứt tốc khỏi giới hạn cũ.",
    primaryLabel: "So sánh trường & ngành",
    primaryHref: "/so-sanh",
    secondaryLabel: "Khám phá ngành học",
    secondaryHref: "/nganh",
    progressTarget: 0.56,
  },
  {
    index: "04",
    shortTitle: "Vũ trụ Tương lai",
    phaseLabel: "QUỸ ĐẠO SỰ NGHIỆP · CHẠM TỚI TƯƠNG LAI",
    vesselState: "Tàu vũ trụ Khát vọng",
    title: "Vươn mình vào vũ trụ nghề nghiệp & công nghệ tương lai",
    description:
      "Sắp xếp nguyện vọng theo 3 tầng An toàn – Vừa sức – Thử sức và đồng hành cùng Trợ lý AI 24/7 để tự tin bước vào giảng đường mơ ước.",
    primaryLabel: "Tra cứu chương trình",
    primaryHref: "/chuong-trinh",
    secondaryLabel: "Hỏi Trợ lý AI",
    secondaryHref: "/tro-ly",
    progressTarget: 0.92,
  },
] as const;

type QualityTier = "high" | "medium" | "low";

function detectQualityTier(): QualityTier {
  if (typeof window === "undefined") return "medium";
  const width = window.innerWidth;
  const cores = navigator.hardwareConcurrency || 4;
  const dpr = window.devicePixelRatio || 1;
  if (width < 680 || cores <= 4) return "low";
  if (width >= 1200 && cores >= 8 && dpr <= 2.5) return "high";
  return "medium";
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Minh họa SVG tĩnh giàu chiều sâu hiển thị tức thì khi tải WebGL hoặc khi tắt chuyển động */
function OdysseyPosterSvg() {
  return (
    <div className={styles.posterFallback} aria-hidden="true">
      <div className={styles.posterGrid} />
      <svg
        viewBox="0 0 1440 720"
        fill="none"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full opacity-80"
      >
        <defs>
          <linearGradient id="voyage-beam" x1="140" y1="420" x2="1280" y2="280" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#F5C451" stopOpacity="0.55" />
            <stop offset="50%" stopColor="#57D061" stopOpacity="0.8" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.7" />
          </linearGradient>
        </defs>
        {/* Quỹ đạo chuyển hóa ngang từ Thuyền sang Tàu Vũ Trụ */}
        <path
          d="M 110 455 Q 480 430, 720 355 T 1310 250"
          stroke="url(#voyage-beam)"
          strokeWidth="3"
          strokeDasharray="10 8"
        />
        {/* Cổng Tinh Tú Trung Tâm */}
        <ellipse cx="720" cy="355" rx="88" ry="145" stroke="#F5C451" strokeOpacity="0.45" strokeWidth="2" />
        <ellipse cx="720" cy="355" rx="68" ry="116" stroke="#57D061" strokeOpacity="0.55" strokeWidth="1.5" />
        {/* Biểu tượng Thuyền Buồm Tri Thức bên trái */}
        <g transform="translate(270, 415)">
          <path d="M -52 10 L 54 10 L 36 32 L -38 32 Z" fill="#8B5A2B" stroke="#F5C451" strokeWidth="1.5" />
          <path d="M -4 8 L -4 -66 L 40 -4 Z" fill="#FEF3C7" fillOpacity="0.85" />
          <path d="M -10 4 L -10 -52 L -42 2 Z" fill="#FDE68A" fillOpacity="0.7" />
        </g>
        {/* Biểu tượng Tàu Vũ Trụ Tương Lai bên phải */}
        <g transform="translate(1135, 272) rotate(-8)">
          <polygon points="-55,-14 48,0 -55,14 -36,0" fill="#E2E8F0" stroke="#38BDF8" strokeWidth="1.5" />
          <polygon points="-24,-10 12,0 -24,10 -44,28 -44,-28" fill="#57D061" fillOpacity="0.75" />
          <circle cx="-54" cy="0" r="9" fill="#38BDF8" fillOpacity="0.85" />
        </g>
      </svg>
    </div>
  );
}

const OCEAN_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying float vWave;
  varying float vWorldX;

  void main() {
    vUv = uv;
    vec3 pos = position;
    // Biên độ sóng mạnh ở biển bên trái (x < 0), dịu phẳng dần khi hóa thành không gian vũ trụ bên phải (x > 0)
    float seaMask = 1.0 - smoothstep(-2.0, 5.5, pos.x);
    float w1 = sin(pos.x * 1.15 + uTime * 1.55) * cos(pos.y * 0.9 + uTime * 1.05);
    float w2 = sin(pos.x * 2.4 - uTime * 2.1 + pos.y * 1.7) * 0.42;
    float elevation = (w1 + w2) * 0.28 * seaMask;
    pos.z += elevation;
    vWave = elevation;
    vWorldX = pos.x;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const OCEAN_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uShipX;
  varying vec2 vUv;
  varying float vWave;
  varying float vWorldX;

  void main() {
    // Chuyển tiếp mượt từ Đại dương Ngọc lục bảo (trái) sang Lưới Quỹ đạo Tinh vân (phải)
    float spaceMix = smoothstep(-1.2, 4.8, vWorldX);

    vec3 deepSea = vec3(0.016, 0.115, 0.135);
    vec3 crestGlow = vec3(0.22, 0.78, 0.44);
    vec3 seaColor = mix(deepSea, crestGlow, clamp(vWave * 2.2 + 0.22, 0.0, 1.0));

    // Vệt lưới thiên văn tinh tế phía vũ trụ
    float gridX = abs(fract(vWorldX * 0.65 - uTime * 0.18) - 0.5);
    float gridY = abs(fract(vUv.y * 12.0) - 0.5);
    float gridLine = 1.0 - smoothstep(0.0, 0.035, min(gridX, gridY));
    vec3 cosmosFloor = vec3(0.012, 0.045, 0.105) + vec3(0.08, 0.48, 0.78) * gridLine * 0.36;

    // Ánh phản chiếu rực sáng dưới thân con thuyền / tàu vũ trụ đang bay ngang
    float distToCraft = abs(vWorldX - uShipX);
    float wakeGlow = exp(-distToCraft * 0.65) * (1.0 - abs(vUv.y - 0.5) * 1.7);
    vec3 wakeTint = mix(vec3(0.96, 0.76, 0.31), vec3(0.28, 0.85, 0.96), spaceMix);

    vec3 finalColor = mix(seaColor, cosmosFloor, spaceMix) + wakeTint * max(wakeGlow, 0.0) * 0.42;
    float edgeFade = smoothstep(0.0, 0.16, vUv.y) * smoothstep(1.0, 0.78, vUv.y) *
                     smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x);
    float alpha = mix(0.88, 0.46, spaceMix) * edgeFade;

    gl_FragColor = vec4(finalColor, alpha);
  }
`;

export function KnowledgeOdyssey3D({
  schoolCount,
  majorCount,
  programCount,
}: {
  schoolCount: number;
  majorCount: number;
  programCount: number;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [webglReady, setWebglReady] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [autoPilot, setAutoPilot] = useState(true);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [displayProgress, setDisplayProgress] = useState(0.08);

  const scrollProgressRef = useRef(0.08);
  const manualTargetRef = useRef<number | null>(null);
  const autoPilotRef = useRef(true);
  const pointerRef = useRef({ x: 0, y: 0 });
  const draggingRef = useRef(false);

  autoPilotRef.current = autoPilot;

  useEffect(() => {
    if (typeof window === "undefined") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReducedMotion(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Tính p thuộc [0, 1] thuần túy từ boundingClientRect của section (chuẩn AETumi scroll-scene)
  const updateScrollProgress = useCallback(() => {
    const el = sectionRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const scrollable = Math.max(1, rect.height - window.innerHeight);
    const raw = clamp01(-rect.top / scrollable);
    scrollProgressRef.current = raw;
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    updateScrollProgress();
    const onScroll = () => {
      manualTargetRef.current = null;
      updateScrollProgress();
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", updateScrollProgress, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", updateScrollProgress);
    };
  }, [reducedMotion, updateScrollProgress]);

  const jumpToChapter = (idx: number) => {
    const target = CHAPTERS[idx]?.progressTarget ?? 0;
    setChapterIdx(idx);
    setAutoPilot(false);
    manualTargetRef.current = target;

    const el = sectionRef.current;
    if (el && typeof window !== "undefined" && !reducedMotion) {
      const rect = el.getBoundingClientRect();
      const absTop = window.scrollY + rect.top;
      const scrollable = Math.max(0, rect.height - window.innerHeight);
      window.scrollTo({ top: absTop + scrollable * target, behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (reducedMotion) return;
    const host = canvasHostRef.current;
    const sectionEl = sectionRef.current;
    if (!host || !sectionEl) return;

    let disposed = false;
    let rafId = 0;
    let inViewport = true;
    let tabVisible = typeof document !== "undefined" ? !document.hidden : true;
    let cleanupScene: (() => void) | undefined;

    (async () => {
      try {
        const THREE = await import("three");
        if (disposed || !canvasHostRef.current) return;

        const tier = detectQualityTier();
        const maxDpr = tier === "low" ? 1.35 : tier === "medium" ? 1.75 : 2;

        const renderer = new THREE.WebGLRenderer({
          antialias: tier !== "low",
          alpha: true,
          powerPreference: "high-performance",
        });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
        renderer.setSize(host.clientWidth, host.clientHeight);
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.18;
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        const canvas = renderer.domElement;
        canvas.setAttribute("aria-hidden", "true");
        host.innerHTML = "";
        host.appendChild(canvas);

        const scene = new THREE.Scene();
        scene.fog = new THREE.FogExp2(0x031118, 0.028);

        const camera = new THREE.PerspectiveCamera(42, host.clientWidth / Math.max(1, host.clientHeight), 0.1, 120);
        camera.position.set(0, 1.55, 13.4);

        // Ánh sáng điện ảnh có chủ đích: Ánh trăng ngọc lục bảo + Đèn lồng tri thức vàng ấm + Ánh phản lực lam vũ trụ
        const hemiLight = new THREE.HemisphereLight(0x96d962, 0x04151f, 0.72);
        scene.add(hemiLight);

        const keyLight = new THREE.DirectionalLight(0xfff3d1, 2.1);
        keyLight.position.set(-5, 8.5, 7.5);
        scene.add(keyLight);

        const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.65);
        rimLight.position.set(7.5, 4.5, -5.5);
        scene.add(rimLight);

        const portalLight = new THREE.PointLight(0x57d061, 2.8, 14, 1.6);
        portalLight.position.set(0, 0.65, 0.5);
        scene.add(portalLight);

        // 1. Bầu sao đa tầng phía Vũ trụ & Chòm sao Học thuật
        const starCount = tier === "high" ? 900 : tier === "medium" ? 560 : 300;
        const starPositions = new Float32Array(starCount * 3);
        const starColors = new Float32Array(starCount * 3);
        const cGold = new THREE.Color(0xfde68a);
        const cMint = new THREE.Color(0x96d962);
        const cSky = new THREE.Color(0x7dd3fc);
        const cWhite = new THREE.Color(0xf8fafc);

        for (let i = 0; i < starCount; i++) {
          const i3 = i * 3;
          // Mật độ sao dày hơn về nửa phải (vũ trụ) nhưng vẫn lấp lánh nhẹ trên bầu trời biển đêm bên trái
          const biasRight = Math.random() < 0.7 ? lerp(-2, 18, Math.random()) : lerp(-18, -2, Math.random());
          starPositions[i3] = biasRight;
          starPositions[i3 + 1] = lerp(-3.2, 9.5, Math.random());
          starPositions[i3 + 2] = lerp(-24, -2.5, Math.random());

          const pick = i % 5 === 0 ? cGold : i % 4 === 0 ? cMint : i % 3 === 0 ? cSky : cWhite;
          starColors[i3] = pick.r;
          starColors[i3 + 1] = pick.g;
          starColors[i3 + 2] = pick.b;
        }
        const starGeo = new THREE.BufferGeometry();
        starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
        starGeo.setAttribute("color", new THREE.BufferAttribute(starColors, 3));
        const starMat = new THREE.PointsMaterial({
          size: tier === "low" ? 0.08 : 0.065,
          vertexColors: true,
          transparent: true,
          opacity: 0.88,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const starField = new THREE.Points(starGeo, starMat);
        scene.add(starField);

        // 2. Mặt biển phát quang chuyển tiếp sang Lưới Quỹ đạo Vũ trụ
        const segX = tier === "low" ? 48 : 88;
        const segY = tier === "low" ? 24 : 40;
        const oceanGeo = new THREE.PlaneGeometry(34, 13, segX, segY);
        const oceanUniforms = {
          uTime: { value: 0 },
          uShipX: { value: -5.2 },
        };
        const oceanMat = new THREE.ShaderMaterial({
          vertexShader: OCEAN_VERTEX_SHADER,
          fragmentShader: OCEAN_FRAGMENT_SHADER,
          uniforms: oceanUniforms,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const oceanMesh = new THREE.Mesh(oceanGeo, oceanMat);
        oceanMesh.rotation.x = -Math.PI * 0.47;
        oceanMesh.position.set(0, -1.55, 0);
        scene.add(oceanMesh);

        // 3. Cổng Tinh Tú Chuyển Hóa (Celestial Astrolabe Portal) tại trung tâm x = 0
        const portalGroup = new THREE.Group();
        portalGroup.position.set(0, 0.55, 0);
        scene.add(portalGroup);

        const brassMat = new THREE.MeshStandardMaterial({
          color: 0xf5c451,
          emissive: 0x92400e,
          emissiveIntensity: 0.35,
          metalness: 0.88,
          roughness: 0.2,
        });
        const emeraldCrystalMat = new THREE.MeshStandardMaterial({
          color: 0x57d061,
          emissive: 0x57d061,
          emissiveIntensity: 0.75,
          metalness: 0.5,
          roughness: 0.18,
        });
        const cyanGlowMat = new THREE.MeshBasicMaterial({
          color: 0x7dd3fc,
          transparent: true,
          opacity: 0.2,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });

        const outerAstrolabe = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.042, 16, 72), brassMat);
        outerAstrolabe.rotation.y = Math.PI * 0.36;
        portalGroup.add(outerAstrolabe);

        const midAstrolabe = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.03, 14, 64), emeraldCrystalMat);
        midAstrolabe.rotation.y = Math.PI * 0.36;
        midAstrolabe.rotation.x = 0.28;
        portalGroup.add(midAstrolabe);

        const innerAstrolabe = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.022, 12, 56), brassMat);
        innerAstrolabe.rotation.y = Math.PI * 0.36;
        innerAstrolabe.rotation.z = -0.35;
        portalGroup.add(innerAstrolabe);

        const portalVeil = new THREE.Mesh(new THREE.CircleGeometry(1.86, 48), cyanGlowMat);
        portalVeil.rotation.y = Math.PI * 0.36;
        portalGroup.add(portalVeil);

        // 4. Hành tinh Tri thức có vành đai ở chân trời bên phải (Đích đến Vũ trụ Tương lai)
        const destinyGroup = new THREE.Group();
        destinyGroup.position.set(8.6, 2.35, -6.2);
        scene.add(destinyGroup);

        const planetMat = new THREE.MeshStandardMaterial({
          color: 0x0e4f5c,
          emissive: 0x0b3b49,
          emissiveIntensity: 0.5,
          metalness: 0.35,
          roughness: 0.45,
        });
        const planet = new THREE.Mesh(new THREE.SphereGeometry(1.35, 32, 32), planetMat);
        destinyGroup.add(planet);

        const planetRingMat = new THREE.MeshBasicMaterial({
          color: 0x96d962,
          transparent: true,
          opacity: 0.45,
          side: THREE.DoubleSide,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const planetRing = new THREE.Mesh(new THREE.RingGeometry(1.75, 2.45, 56), planetRingMat);
        planetRing.rotation.x = Math.PI * 0.38;
        planetRing.rotation.y = -0.32;
        destinyGroup.add(planetRing);

        // Ngọn hải đăng Học thuật ở bờ biển bên trái (Điểm xuất phát)
        const beaconGroup = new THREE.Group();
        beaconGroup.position.set(-8.5, -0.7, -4.4);
        scene.add(beaconGroup);
        const towerMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.18, 0.34, 2.1, 12),
          new THREE.MeshStandardMaterial({ color: 0x164e52, metalness: 0.4, roughness: 0.5 }),
        );
        towerMesh.position.y = 0.7;
        beaconGroup.add(towerMesh);
        const beaconOrb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.26, 0),
          new THREE.MeshBasicMaterial({ color: 0xfde68a }),
        );
        beaconOrb.position.y = 1.98;
        beaconGroup.add(beaconOrb);

        // 5. TỔ HỢP PHƯƠNG TIỆN CHÍNH CHẠY SANG NGANG: CON THUYỀN HỌC THỨC -> TÀU VŨ TRỤ TƯƠNG LAI
        const craftRoot = new THREE.Group();
        scene.add(craftRoot);

        // --- 5A. CON THUYỀN HỌC THỨC (BOAT OF KNOWLEDGE) ---
        const boatGroup = new THREE.Group();
        craftRoot.add(boatGroup);

        const woodHullMat = new THREE.MeshStandardMaterial({
          color: 0x6e3f20,
          emissive: 0x291306,
          emissiveIntensity: 0.25,
          metalness: 0.32,
          roughness: 0.44,
        });
        const goldTrimMat = new THREE.MeshStandardMaterial({
          color: 0xf5c451,
          emissive: 0xb45309,
          emissiveIntensity: 0.42,
          metalness: 0.85,
          roughness: 0.22,
        });
        const sailMat = new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.3,
          roughness: 0.36,
          metalness: 0.08,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 1,
        });

        // Thân thuyền vuốt cong thanh thoát theo trục X (mũi hướng sang phải +X)
        const hullShape = new THREE.Shape();
        hullShape.moveTo(-1.35, 0.24);
        hullShape.quadraticCurveTo(-1.45, -0.22, -0.95, -0.36);
        hullShape.lineTo(0.85, -0.36);
        hullShape.quadraticCurveTo(1.38, -0.16, 1.62, 0.28);
        hullShape.lineTo(1.15, 0.22);
        hullShape.quadraticCurveTo(0, 0.12, -1.35, 0.24);

        const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
          depth: 0.68,
          bevelEnabled: true,
          bevelThickness: 0.08,
          bevelSize: 0.07,
          bevelSegments: 3,
        });
        hullGeo.center();
        const hullMesh = new THREE.Mesh(hullGeo, woodHullMat);
        boatGroup.add(hullMesh);

        // Viền vàng đồng chạy dọc mạn thuyền
        const keelRibbon = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.055, 0.84), goldTrimMat);
        keelRibbon.position.set(0.05, 0.12, 0);
        boatGroup.add(keelRibbon);

        // Cột buồm chính + Cần mũi thuyền (Bowsprit) + Đèn lồng Minh triết
        const mainMast = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.052, 2.35, 12), goldTrimMat);
        mainMast.position.set(-0.05, 1.12, 0);
        boatGroup.add(mainMast);

        const foreMast = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 1.68, 10), goldTrimMat);
        foreMast.position.set(0.68, 0.82, 0);
        foreMast.rotation.z = -0.08;
        boatGroup.add(foreMast);

        const bowsprit = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.034, 0.95, 8), goldTrimMat);
        bowsprit.position.set(1.58, 0.34, 0);
        bowsprit.rotation.z = -Math.PI * 0.36;
        boatGroup.add(bowsprit);

        const lanternOrb = new THREE.Mesh(
          new THREE.OctahedronGeometry(0.14, 1),
          new THREE.MeshBasicMaterial({ color: 0xfde68a }),
        );
        lanternOrb.position.set(1.95, 0.48, 0);
        boatGroup.add(lanternOrb);

        // Cánh buồm chính và cánh buồm mũi căng gió cong mềm bằng biến dạng đỉnh
        const makeCurvedSail = (w: number, h: number, belly: number) => {
          const g = new THREE.PlaneGeometry(w, h, 14, 14);
          const pos = g.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const x = pos.getX(i);
            const y = pos.getY(i);
            const nx = (x / w) + 0.5;
            const ny = (y / h) + 0.5;
            const curve = Math.sin(ny * Math.PI) * belly + Math.sin(nx * Math.PI) * (belly * 0.45);
            pos.setX(i, x + curve);
            pos.setZ(i, Math.sin(ny * Math.PI) * 0.18);
          }
          g.computeVertexNormals();
          return g;
        };

        const mainSail = new THREE.Mesh(makeCurvedSail(0.95, 1.55, 0.28), sailMat);
        mainSail.position.set(0.02, 1.24, 0);
        boatGroup.add(mainSail);

        const foreSail = new THREE.Mesh(makeCurvedSail(0.68, 1.12, 0.22), sailMat);
        foreSail.position.set(0.76, 0.94, 0);
        boatGroup.add(foreSail);

        // Biểu tượng ngôi sao la bàn tri thức đính trên đỉnh cột buồm
        const mastStar = new THREE.Mesh(new THREE.OctahedronGeometry(0.13, 0), emeraldCrystalMat);
        mastStar.position.set(-0.05, 2.36, 0);
        boatGroup.add(mastStar);

        // --- 5B. TÀU VŨ TRỤ TƯƠNG LAI (STARSHIP OF KNOWLEDGE) ---
        const starshipGroup = new THREE.Group();
        craftRoot.add(starshipGroup);

        const hullTitaniumMat = new THREE.MeshStandardMaterial({
          color: 0xe2e8f0,
          emissive: 0x0f172a,
          emissiveIntensity: 0.3,
          metalness: 0.78,
          roughness: 0.18,
          transparent: true,
          opacity: 0,
        });
        const wingAccentMat = new THREE.MeshStandardMaterial({
          color: 0x57d061,
          emissive: 0x57d061,
          emissiveIntensity: 0.85,
          metalness: 0.45,
          roughness: 0.2,
          transparent: true,
          opacity: 0,
        });
        const canopyGlassMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0284c7,
          emissiveIntensity: 0.9,
          metalness: 0.92,
          roughness: 0.08,
          transparent: true,
          opacity: 0,
        });
        const thrusterPlumeMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const thrusterCoreMat = new THREE.MeshBasicMaterial({
          color: 0x96d962,
          transparent: true,
          opacity: 0,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });

        // Thân chính khí động học hướng mũi sang phải (+X)
        const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.42, 2.35, 20), hullTitaniumMat);
        fuselage.rotation.z = -Math.PI / 2;
        fuselage.scale.set(1, 1, 0.76);
        starshipGroup.add(fuselage);

        const noseCone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.05, 20), hullTitaniumMat);
        noseCone.rotation.z = -Math.PI / 2;
        noseCone.position.set(1.68, 0, 0);
        noseCone.scale.set(1, 1, 0.76);
        starshipGroup.add(noseCone);

        // Buồng lái pha lê xanh thiên thanh
        const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.26, 18, 14), canopyGlassMat);
        canopy.position.set(0.55, 0.18, 0);
        canopy.scale.set(2.1, 0.65, 0.72);
        starshipGroup.add(canopy);

        // Cánh tam giác Delta vuốt ngược + viền năng lượng xanh lục bảo Trovio
        const wingShape = new THREE.Shape();
        wingShape.moveTo(0.65, 0);
        wingShape.lineTo(-0.95, 1.52);
        wingShape.lineTo(-1.28, 1.48);
        wingShape.lineTo(-0.62, 0);
        wingShape.lineTo(-1.28, -1.48);
        wingShape.lineTo(-0.95, -1.52);
        wingShape.closePath();

        const deltaWingGeo = new THREE.ExtrudeGeometry(wingShape, {
          depth: 0.06,
          bevelEnabled: true,
          bevelThickness: 0.02,
          bevelSize: 0.02,
          bevelSegments: 2,
        });
        deltaWingGeo.center();
        const deltaWing = new THREE.Mesh(deltaWingGeo, hullTitaniumMat);
        deltaWing.rotation.x = Math.PI / 2;
        deltaWing.position.set(-0.18, -0.02, 0);
        starshipGroup.add(deltaWing);

        const wingTrimLeft = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.035, 0.08), wingAccentMat);
        wingTrimLeft.position.set(-0.15, 0.01, 0.78);
        wingTrimLeft.rotation.y = -0.68;
        starshipGroup.add(wingTrimLeft);

        const wingTrimRight = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.035, 0.08), wingAccentMat);
        wingTrimRight.position.set(-0.15, 0.01, -0.78);
        wingTrimRight.rotation.y = 0.68;
        starshipGroup.add(wingTrimRight);

        // Vây đuôi đứng & Vòng Halo Tri thức quay quanh thân tàu vũ trụ
        const tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.05), hullTitaniumMat);
        tailFin.position.set(-0.82, 0.36, 0);
        tailFin.rotation.z = 0.38;
        starshipGroup.add(tailFin);

        const shipHaloRing = new THREE.Mesh(new THREE.TorusGeometry(0.74, 0.022, 12, 48), wingAccentMat);
        shipHaloRing.rotation.y = Math.PI / 2;
        shipHaloRing.position.set(-0.28, 0, 0);
        starshipGroup.add(shipHaloRing);

        // Luồng lửa phản lực Ion-Plasma phía đuôi (-X)
        const outerPlume = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.2, 16, 1, true), thrusterPlumeMat);
        outerPlume.rotation.z = Math.PI / 2;
        outerPlume.position.set(-2.15, 0, 0);
        starshipGroup.add(outerPlume);

        const innerPlume = new THREE.Mesh(new THREE.ConeGeometry(0.17, 1.45, 12), thrusterCoreMat);
        innerPlume.rotation.z = Math.PI / 2;
        innerPlume.position.set(-1.75, 0, 0);
        starshipGroup.add(innerPlume);

        // --- 5C. 6 CUỐN SÁCH TRI THỨC BAY QUANH (Biến đổi từ Sách mở -> Vệ tinh Tri thức quanh Tàu Vũ Trụ) ---
        const bookPageMat = new THREE.MeshStandardMaterial({
          color: 0xfef9c3,
          emissive: 0xf5c451,
          emissiveIntensity: 0.45,
          roughness: 0.3,
        });
        const books: Array<{
          pivot: InstanceType<typeof THREE.Group>;
          leftWing: InstanceType<typeof THREE.Mesh>;
          rightWing: InstanceType<typeof THREE.Mesh>;
          phase: number;
          radius: number;
          heightOffset: number;
        }> = [];

        const pageGeo = new THREE.BoxGeometry(0.22, 0.018, 0.28);
        for (let b = 0; b < 6; b++) {
          const pivot = new THREE.Group();
          const leftWing = new THREE.Mesh(pageGeo, bookPageMat);
          leftWing.position.x = -0.1;
          const rightWing = new THREE.Mesh(pageGeo, bookPageMat);
          rightWing.position.x = 0.1;
          pivot.add(leftWing, rightWing);
          craftRoot.add(pivot);
          books.push({
            pivot,
            leftWing,
            rightWing,
            phase: (b / 6) * Math.PI * 2,
            radius: 1.15 + (b % 2) * 0.32,
            heightOffset: 0.35 + (b % 3) * 0.36,
          });
        }

        // 6. Luồng hạt ánh sáng chuyển hóa đi theo hành trình ngang
        const trailCount = tier === "low" ? 80 : 160;
        const trailPositions = new Float32Array(trailCount * 3);
        const trailSeeds = new Float32Array(trailCount * 3);
        for (let i = 0; i < trailCount; i++) {
          const i3 = i * 3;
          trailSeeds[i3] = Math.random(); // tiến độ dọc đuôi
          trailSeeds[i3 + 1] = (Math.random() - 0.5) * 2; // góc xoáy
          trailSeeds[i3 + 2] = 0.25 + Math.random() * 0.85; // bán kính xoáy
        }
        const trailGeo = new THREE.BufferGeometry();
        trailGeo.setAttribute("position", new THREE.BufferAttribute(trailPositions, 3));
        const trailMat = new THREE.PointsMaterial({
          color: 0x96d962,
          size: 0.09,
          transparent: true,
          opacity: 0.82,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const trailPoints = new THREE.Points(trailGeo, trailMat);
        scene.add(trailPoints);

        // Scratch vectors dùng lại mỗi frame — KHÔNG cấp phát bộ nhớ mới trong vòng lặp 60fps
        const lookAtTarget = new THREE.Vector3(0, 0.35, 0);
        let smoothedP = scrollProgressRef.current;
        let autoClock = 0;
        let lastFrameTime = performance.now();
        let lastUiSync = 0;

        setWebglReady(true);

        const renderFrame = (now: number) => {
          if (disposed) return;
          rafId = window.requestAnimationFrame(renderFrame);
          if (!inViewport || !tabVisible) {
            lastFrameTime = now;
            return;
          }

          const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
          lastFrameTime = now;
          const elapsed = now * 0.001;

          // Xác định tiến độ mục tiêu p thuộc [0, 1]
          let targetP: number;
          if (manualTargetRef.current !== null) {
            targetP = manualTargetRef.current;
          } else if (autoPilotRef.current) {
            // Hải trình tự động lướt ngang mượt mà qua cả 4 chặng (chu kỳ 18 giây) kết hợp vị trí cuộn
            autoClock += dt * 0.062;
            const cycle = autoClock % 1;
            // Sóng tam giác êm dịu đi từ Thuyền (0.04) -> Tàu Vũ Trụ (0.96) rồi khởi hành chuyến mới
            targetP = cycle < 0.86 ? lerp(0.04, 0.96, smoothstep(0, 0.86, cycle)) : lerp(0.96, 0.04, smoothstep(0.86, 1, cycle));
          } else {
            targetP = scrollProgressRef.current;
          }

          const damp = 1 - Math.exp(-dt * 6.5);
          smoothedP = lerp(smoothedP, targetP, damp);

          // Đồng bộ UI React tối đa ~12 lần/giây để giữ 60fps tuyệt đối không gây re-render thừa
          if (now - lastUiSync > 85) {
            lastUiSync = now;
            setDisplayProgress(smoothedP);
            const nextChapter = smoothedP < 0.24 ? 0 : smoothedP < 0.45 ? 1 : smoothedP < 0.7 ? 2 : 3;
            setChapterIdx((prev) => (prev === nextChapter ? prev : nextChapter));
          }

          // HỆ SỐ CHUYỂN HÓA (morph thuộc [0, 1]) khi đi ngang qua Cổng Tinh Tú tại p = 0.40 -> 0.60
          const morph = smoothstep(0.38, 0.62, smoothedP);
          const portalFlare = Math.exp(-Math.pow((smoothedP - 0.5) / 0.11, 2));

          // Quỹ đạo ngang từ Trái (-5.8) sang Phải (+5.8) và bay vút lên cao khi thành Tàu Vũ Trụ
          const shipX = lerp(-5.7, 5.7, smoothedP);
          const waveBob = Math.sin(elapsed * 2.1 + shipX * 0.5) * 0.14 * (1 - morph);
          const spaceClimb = smoothstep(0.46, 1.0, smoothedP) * 1.45;
          const shipY = -0.68 + waveBob + spaceClimb;

          craftRoot.position.set(shipX, shipY, 0.35);
          // Khi là Thuyền: nhấp nhô theo sóng; khi hóa Tàu Vũ Trụ: ngẩng mũi vươn lên quỹ đạo
          const boatPitch = Math.cos(elapsed * 1.9) * 0.055 * (1 - morph);
          const spacePitch = smoothstep(0.45, 0.95, smoothedP) * 0.16;
          craftRoot.rotation.z = boatPitch + spacePitch;
          craftRoot.rotation.x = Math.sin(elapsed * 1.4) * 0.04 + pointerRef.current.y * 0.14;
          craftRoot.rotation.y = pointerRef.current.x * 0.22;

          // Ẩn/hiện & co giãn mượt giữa Thuyền Buồm Tri Thức và Tàu Vũ Trụ Tương Lai
          const boatScale = Math.max(0.001, 1 - smoothstep(0.44, 0.62, smoothedP));
          const shipScale = Math.max(0.001, smoothstep(0.38, 0.58, smoothedP));

          boatGroup.visible = boatScale > 0.01;
          boatGroup.scale.setScalar(boatScale);
          sailMat.opacity = clamp01(1 - smoothstep(0.42, 0.58, smoothedP));

          starshipGroup.visible = shipScale > 0.01;
          starshipGroup.scale.setScalar(shipScale * (1 + portalFlare * 0.08));
          const shipOpacity = clamp01(smoothstep(0.38, 0.55, smoothedP));
          hullTitaniumMat.opacity = shipOpacity;
          wingAccentMat.opacity = shipOpacity;
          canopyGlassMat.opacity = shipOpacity * 0.92;
          thrusterPlumeMat.opacity = shipOpacity * (0.52 + 0.22 * Math.sin(elapsed * 18));
          thrusterCoreMat.opacity = shipOpacity * 0.92;

          // Hiệu ứng luồng lửa phản lực co giãn sống động
          const thrustStretch = 0.85 + smoothstep(0.5, 1.0, smoothedP) * 0.75 + Math.sin(elapsed * 22) * 0.08;
          outerPlume.scale.set(1, thrustStretch, 1);
          innerPlume.scale.set(1, thrustStretch * 0.95, 1);
          shipHaloRing.rotation.x = elapsed * 1.8;

          // 6 cuốn sách mở vỗ cánh quanh cột buồm -> hội tụ thành vệ tinh tri thức quay quanh Tàu Vũ Trụ
          for (let b = 0; b < books.length; b++) {
            const bk = books[b];
            const angle = elapsed * (1.1 + morph * 1.4) + bk.phase;
            const rad = lerp(bk.radius, 0.92, morph);
            const yLocal = lerp(bk.heightOffset + 0.55, Math.sin(angle * 2) * 0.42, morph);
            bk.pivot.position.set(
              Math.cos(angle) * rad * lerp(1, 0.45, morph) - morph * 0.2,
              yLocal,
              Math.sin(angle) * rad,
            );
            bk.pivot.rotation.y = -angle;
            const flap = Math.sin(elapsed * 5.2 + bk.phase) * lerp(0.48, 0.12, morph);
            bk.leftWing.rotation.z = flap;
            bk.rightWing.rotation.z = -flap;
          }

          // Cập nhật vệt hạt bụi sao / bọt sóng phát quang phía sau phương tiện
          const trailAttr = trailGeo.attributes.position as InstanceType<typeof THREE.BufferAttribute>;
          const tArr = trailAttr.array as Float32Array;
          for (let i = 0; i < trailCount; i++) {
            const i3 = i * 3;
            const progressAlongTail = (trailSeeds[i3] + elapsed * (0.45 + morph * 0.85)) % 1;
            const tailLen = lerp(2.6, 4.8, morph);
            const swirl = trailSeeds[i3 + 1] * Math.PI + elapsed * 2.4;
            const spread = trailSeeds[i3 + 2] * progressAlongTail * lerp(0.55, 0.9, morph);
            tArr[i3] = shipX - 1.1 - progressAlongTail * tailLen;
            tArr[i3 + 1] = shipY + Math.sin(swirl) * spread * 0.55;
            tArr[i3 + 2] = 0.35 + Math.cos(swirl) * spread;
          }
          trailAttr.needsUpdate = true;
          trailMat.color.setHex(morph > 0.5 ? 0x7dd3fc : 0xfde68a);

          // Quay Cổng Tinh Tú Astrolabe & bùng sáng khi thuyền đi xuyên qua
          outerAstrolabe.rotation.z = elapsed * 0.32;
          midAstrolabe.rotation.x = elapsed * -0.54;
          innerAstrolabe.rotation.y = Math.PI * 0.36 + Math.sin(elapsed * 0.9) * 0.25;
          const pScale = 1 + portalFlare * 0.16;
          portalGroup.scale.setScalar(pScale);
          cyanGlowMat.opacity = 0.14 + portalFlare * 0.42;
          portalLight.intensity = 2.4 + portalFlare * 4.5;

          // Chuyển động nhẹ cho Hành tinh Tri thức & Sao trời
          planet.rotation.y = elapsed * 0.22;
          planetRing.rotation.z = elapsed * 0.15;
          beaconOrb.rotation.y = elapsed * 1.4;
          starField.rotation.y = elapsed * 0.012;

          // Đồng bộ Shader mặt biển
          oceanUniforms.uTime.value = elapsed;
          oceanUniforms.uShipX.value = shipX;

          // Camera điện ảnh trượt ngang mượt mà theo hải trình + parallax chuột tinh tế
          const camTargetX = lerp(-2.1, 2.2, smoothedP) + pointerRef.current.x * 0.65;
          const camTargetY = lerp(1.35, 1.95, smoothedP) - pointerRef.current.y * 0.35;
          const camTargetZ = lerp(13.2, 12.1, Math.sin(smoothedP * Math.PI));
          camera.position.x = lerp(camera.position.x, camTargetX, 0.08);
          camera.position.y = lerp(camera.position.y, camTargetY, 0.08);
          camera.position.z = lerp(camera.position.z, camTargetZ, 0.08);

          lookAtTarget.set(lerp(-1.4, 1.8, smoothedP), lerp(-0.1, 0.65, smoothedP), 0);
          camera.lookAt(lookAtTarget);

          renderer.render(scene, camera);
        };

        rafId = window.requestAnimationFrame(renderFrame);

        // Xử lý resize, ẩn tab, ra khỏi khung nhìn và mất ngữ cảnh WebGL
        const onResize = () => {
          if (!canvasHostRef.current) return;
          const w = canvasHostRef.current.clientWidth;
          const h = Math.max(1, canvasHostRef.current.clientHeight);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        };

        const onVisibility = () => {
          tabVisible = !document.hidden;
        };

        const onContextLost = (e: Event) => {
          e.preventDefault();
          setWebglLost(true);
        };

        const observer = new IntersectionObserver(
          (entries) => {
            inViewport = entries.some((entry) => entry.isIntersecting);
          },
          { threshold: 0.02 },
        );
        observer.observe(sectionEl);

        window.addEventListener("resize", onResize, { passive: true });
        document.addEventListener("visibilitychange", onVisibility);
        canvas.addEventListener("webglcontextlost", onContextLost);

        cleanupScene = () => {
          observer.disconnect();
          window.removeEventListener("resize", onResize);
          document.removeEventListener("visibilitychange", onVisibility);
          canvas.removeEventListener("webglcontextlost", onContextLost);
          scene.traverse((obj) => {
            const mesh = obj as InstanceType<typeof THREE.Mesh>;
            if (mesh.geometry) mesh.geometry.dispose();
            if (mesh.material) {
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) m.dispose();
            }
          });
          renderer.dispose();
          if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
        };
      } catch {
        setWebglLost(true);
      }
    })();

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      cleanupScene?.();
    };
  }, [reducedMotion]);

  const activeChapter = CHAPTERS[chapterIdx] ?? CHAPTERS[0];
  const percentText = `${Math.round(displayProgress * 100)}%`;

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
    pointerRef.current.x = nx;
    pointerRef.current.y = ny;

    if (draggingRef.current) {
      setAutoPilot(false);
      manualTargetRef.current = clamp01((e.clientX - rect.left) / Math.max(1, rect.width));
    }
  };

  if (reducedMotion) {
    return (
      <section
        ref={sectionRef}
        className={cn(styles.odysseyTrack, styles.odysseyTrackReduced)}
        aria-labelledby="odyssey-heading"
      >
        <OdysseyPosterSvg />
        <div className="container-page relative z-10">
          <span className={styles.eyebrowPill}>
            <span className={styles.pulseDot} aria-hidden="true" />
            Hành trình Học thức 3D · Trovio Odyssey
          </span>
          <h2 id="odyssey-heading" className={styles.heading}>
            Từ Con thuyền Học thức vươn mình thành{" "}
            <span className={styles.headingAccent}>Tàu vũ trụ Tương lai.</span>
          </h2>
          <p className={styles.subtitle}>
            Kết nối {schoolCount.toLocaleString("vi-VN")} trường đại học &amp; cao đẳng,{" "}
            {majorCount.toLocaleString("vi-VN")} ngành đào tạo và {programCount.toLocaleString("vi-VN")} chương trình tuyển sinh.
          </p>
          <div className={styles.reducedStack}>
            {CHAPTERS.map((ch) => (
              <article key={ch.index} className={styles.storyCard}>
                <div className={styles.storyMeta}>
                  <span>{ch.phaseLabel}</span>
                  <span className={styles.storyPhaseBadge}>CHẶNG {ch.index}</span>
                </div>
                <h3 className={styles.storyTitle}>{ch.title}</h3>
                <p className={styles.storyDesc}>{ch.description}</p>
                <div className={styles.storyActions}>
                  <Link href={ch.primaryHref} className={styles.storyPrimaryCta}>
                    {ch.primaryLabel} <LuArrowUpRight aria-hidden />
                  </Link>
                  <Link href={ch.secondaryHref} className={styles.storySecondaryCta}>
                    {ch.secondaryLabel} <LuArrowRight aria-hidden />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section ref={sectionRef} className={styles.odysseyTrack} aria-labelledby="odyssey-heading">
      <div
        className={styles.stickyViewport}
        onPointerMove={handlePointerMove}
        onPointerDown={() => {
          draggingRef.current = true;
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onPointerLeave={() => {
          draggingRef.current = false;
          pointerRef.current.x = 0;
          pointerRef.current.y = 0;
        }}
      >
        {/* Poster tĩnh chống nhảy bố cục (CLS = 0) và dự phòng khi mất WebGL */}
        {(!webglReady || webglLost) && <OdysseyPosterSvg />}

        {/* Khung WebGL Three.js */}
        {!webglLost && <div ref={canvasHostRef} className={cn(styles.canvasWrap, styles.canvasInteractive)} />}

        <div className={styles.vignetteOverlay} aria-hidden="true" />

        {/* Thanh HUD phía trên: Tiêu đề biểu tượng & Thông số Hải trình Học thức */}
        <div className={styles.hudTop}>
          <div className={cn("container-page", styles.hudTopInner)}>
            <div className={styles.titleBlock}>
              <span className={styles.eyebrowPill}>
                <span className={styles.pulseDot} aria-hidden="true" />
                Hải trình Học thức 3D · Thuyền Tri thức → Tàu Vũ trụ
              </span>
              <h2 id="odyssey-heading" className={styles.heading}>
                Căng buồm từ biển sách,{" "}
                <span className={styles.headingAccent}>bứt tốc vào vũ trụ tương lai.</span>
              </h2>
              <p className={styles.subtitle}>
                Cuộn trang hoặc kéo ngang không gian 3D để dẫn lối con thuyền học thức băng qua Cổng Tinh Tú — hóa thân thành tàu vũ trụ định hướng{" "}
                {schoolCount.toLocaleString("vi-VN")} trường &amp; {programCount.toLocaleString("vi-VN")} chương trình đào tạo.
              </p>
            </div>

            <div className={styles.telemetryBox} aria-label="Thông số hải trình tri thức">
              <div className={styles.telemetryRow}>
                <span className={styles.telemetryLabel}>Phương tiện</span>
                <span className={styles.telemetryValue}>{activeChapter.vesselState}</span>
              </div>
              <div className={styles.telemetryRow}>
                <span className={styles.telemetryLabel}>Tiến độ chuyển hóa</span>
                <span className={styles.telemetryValue}>{percentText}</span>
              </div>
              <div className={styles.telemetryRow}>
                <span className={styles.telemetryLabel}>Cơ sở dữ liệu</span>
                <span className={styles.telemetryValue}>
                  {schoolCount.toLocaleString("vi-VN")} trường · {majorCount.toLocaleString("vi-VN")} ngành
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  manualTargetRef.current = null;
                  setAutoPilot((v) => !v);
                }}
                className={styles.modeButton}
              >
                {autoPilot ? <LuPause className="size-3.5" aria-hidden /> : <LuPlay className="size-3.5" aria-hidden />}
                <span>{autoPilot ? "Đang tự động hải trình (Bấm để điều khiển theo cuộn)" : "Bật tự động lướt ngang"}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Thanh HUD phía dưới: Nội dung chặng hiện tại & 4 mốc chọn nhanh */}
        <div className={styles.hudBottom}>
          <div className={cn("container-page", styles.hudBottomGrid)}>
            <article className={styles.storyCard} aria-live="polite">
              <div className={styles.storyMeta}>
                <span className="inline-flex items-center gap-1.5">
                  <LuSparkles className="size-3.5 text-[#96D962]" aria-hidden />
                  {activeChapter.phaseLabel}
                </span>
                <span className={styles.storyPhaseBadge}>
                  CHẶNG {activeChapter.index}/04
                </span>
              </div>
              <h3 className={styles.storyTitle}>{activeChapter.title}</h3>
              <p className={styles.storyDesc}>{activeChapter.description}</p>
              <div className={styles.storyActions}>
                <Link href={activeChapter.primaryHref} className={styles.storyPrimaryCta}>
                  {activeChapter.primaryLabel} <LuArrowUpRight className="size-4" aria-hidden />
                </Link>
                <Link href={activeChapter.secondaryHref} className={styles.storySecondaryCta}>
                  {activeChapter.secondaryLabel} <LuArrowRight className="size-3.5" aria-hidden />
                </Link>
              </div>
            </article>

            <div className={styles.timelinePanel}>
              <div className={styles.progressTrackWrap} aria-hidden="true">
                <div className={styles.progressFill} style={{ width: `${Math.max(4, displayProgress * 100)}%` }} />
              </div>
              <div className={styles.chapterTabs} role="tablist" aria-label="Các chặng hành trình học thức">
                {CHAPTERS.map((ch, idx) => {
                  const active = idx === chapterIdx;
                  return (
                    <button
                      key={ch.index}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => jumpToChapter(idx)}
                      className={cn(styles.chapterBtn, active && styles.chapterBtnActive)}
                    >
                      <span className={styles.chapterIndex}>CHẶNG {ch.index}</span>
                      <span className={styles.chapterName}>{ch.shortTitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
