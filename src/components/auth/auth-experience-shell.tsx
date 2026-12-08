import type { ReactNode } from "react";
import Link from "next/link";
import { LuArrowLeft, LuSparkles } from "@/components/ui/icons";
import { LogoMark } from "@/components/layout/logo";
import { StudentMascot } from "./student-mascot";
import styles from "./auth-experience.module.css";

export function AuthExperienceShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.page}>
      {/* Nền cắt chéo tuyết trắng Swiss-Alpine đồng bộ trang chủ */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className={styles.alpineBg}
      >
        <polygon points="0,0 620,0 320,900 0,900" fill="#6AB7EC" opacity="0.14" />
        <polygon points="980,0 1440,0 1440,900 720,900" fill="#FFFFFF" />
        <line x1="0" y1="140" x2="1440" y2="680" stroke="#041E42" strokeOpacity="0.08" strokeWidth="2.5" />
      </svg>

      <header className={styles.header}>
        <Link href="/" className={styles.brandTop}>
          <LogoMark className="size-9 rounded-xl border-2 border-[#041E42] shadow-[2px_2px_0_#041E42]" />
          <span className={styles.brandWordmark}>
            <strong>TROVIO</strong>
            <small>ĐỊNH HƯỚNG TƯƠNG LAI</small>
          </span>
        </Link>
        <Link href="/dang-nhap" className={styles.back}>
          <LuArrowLeft aria-hidden /> Quay lại đăng nhập
        </Link>
      </header>

      <div className={styles.card}>
        <section className={styles.story} aria-label="Tài khoản Trovio">
          {/* Mảng cắt tuyết trắng góc dưới đặc trưng ALTAVAL */}
          <svg
            aria-hidden="true"
            viewBox="0 0 500 640"
            preserveAspectRatio="none"
            className={styles.storySlope}
          >
            <polygon points="330,0 500,0 500,210" fill="#FFFFFF" fillOpacity="0.18" />
            <path d="M 0 555 C 165 510 330 525 500 470 L 500 640 L 0 640 Z" fill="#041E42" />
          </svg>

          <div className={styles.storyTop}>
            <span className={styles.eyebrow}>
              <LuSparkles aria-hidden /> TÀI KHOẢN CỦA BẠN
            </span>
            <h2>
              LƯU HỒ SƠ.
              <br />
              <em>THEO DÕI NGUYỆN VỌNG.</em>
            </h2>
          </div>

          <StudentMascot covered={false} looking={false} progress={0} />

          <p className={styles.storyFoot}>
            Khôi phục quyền truy cập để tiếp tục đồng bộ hồ sơ &amp; nguyện vọng trên Trovio.
          </p>
        </section>

        <section className={styles.formSide} aria-label="Khôi phục tài khoản Trovio">
          <div className={styles.formBrand}>
            <LogoMark className="size-9 rounded-xl border-2 border-[#041E42] shadow-[2px_2px_0_#041E42]" />
            <span>TROVIO</span>
            <em className={styles.formBrandTag}>BẢO MẬT</em>
          </div>
          {children}
        </section>
      </div>

      <footer className={styles.footer}>
        <span>© {new Date().getFullYear()} TROVIO · ĐỊNH HƯỚNG TƯƠNG LAI</span>
        <Link href="/tro-giup">Cần trợ giúp?</Link>
      </footer>
    </div>
  );
}
