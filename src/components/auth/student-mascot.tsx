import type { CSSProperties } from "react";
import styles from "./auth-experience.module.css";

/**
 * Minh họa poster Swiss-Alpine ALTAVAL: Cáp treo Gondola vàng #FFF000 vượt đỉnh tuyết trắng #FFFFFF
 * trên nền trời xanh #28A0FA và nét viền #041E42 sắc nét.
 */
export function StudentMascot({
  covered,
  looking,
  progress,
}: {
  covered: boolean;
  looking: boolean;
  progress: number;
}) {
  return (
    <div
      className={styles.scene}
      data-covered={covered}
      data-looking={looking}
      style={{ "--look": `${Math.min(progress, 24) / 4}px` } as CSSProperties}
    >
      <div className={styles.speech}>
        {covered ? "Bảo mật tuyệt đối!" : looking ? "Đang xác thực…" : "Cùng bắt đầu nhé!"}
      </div>

      <svg
        className={styles.student}
        viewBox="0 0 400 320"
        role="img"
        aria-label="Minh họa cáp treo định hướng Trovio phong cách Swiss-Alpine"
      >
        {/* Khung thẻ poster tròn nền trời sâu */}
        <circle
          cx="200"
          cy="168"
          r="124"
          fill="#041E42"
          stroke="#041E42"
          strokeWidth="4"
        />
        <circle
          cx="196"
          cy="164"
          r="122"
          fill="#1B8CE6"
          stroke="#041E42"
          strokeWidth="4"
        />

        {/* Mặt trời Solar Yellow */}
        <circle
          cx="124"
          cy="96"
          r="24"
          fill="#FFF000"
          stroke="#041E42"
          strokeWidth="3.5"
        />

        {/* Dãy núi tuyết trắng Alpine cắt chéo */}
        <clipPath id="auth-alpine-circle">
          <circle cx="196" cy="164" r="120" />
        </clipPath>

        <g clipPath="url(#auth-alpine-circle)">
          {/* Đỉnh núi xa */}
          <polygon
            points="58,275 152,148 242,275"
            fill="#E8F4FF"
            stroke="#041E42"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />
          <polygon
            points="152,148 242,275 186,275"
            fill="#9FD2FF"
            stroke="#041E42"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Đỉnh núi chính bên phải */}
          <polygon
            points="146,286 258,118 362,286"
            fill="#FFFFFF"
            stroke="#041E42"
            strokeWidth="4"
            strokeLinejoin="round"
          />
          <polygon
            points="258,118 362,286 278,286"
            fill="#D6ECFF"
            stroke="#041E42"
            strokeWidth="3.5"
            strokeLinejoin="round"
          />

          {/* Cờ đỉnh núi */}
          <line
            x1="258"
            y1="88"
            x2="258"
            y2="120"
            stroke="#041E42"
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <polygon
            points="258,90 286,98 258,107"
            fill="#FFF000"
            stroke="#041E42"
            strokeWidth="3"
            strokeLinejoin="round"
          />

          {/* Dây cáp treo chéo */}
          <line
            x1="64"
            y1="96"
            x2="334"
            y2="196"
            stroke="#041E42"
            strokeWidth="4"
          />

          {/* Cabin Gondola vàng #FFF000 */}
          <g className={styles.head}>
            {/* Thanh treo cabin */}
            <circle cx="192" cy="143" r="5" fill="#FFF000" stroke="#041E42" strokeWidth="3" />
            <line x1="192" y1="148" x2="192" y2="168" stroke="#041E42" strokeWidth="4" />
            <rect
              x="176"
              y="165"
              width="32"
              height="7"
              rx="3.5"
              fill="#041E42"
            />

            {/* Đổ bóng cứng của Cabin */}
            <rect
              x="151"
              y="177"
              width="90"
              height="60"
              rx="15"
              fill="#041E42"
            />
            {/* Thân Cabin vàng Solar Yellow */}
            <rect
              x="147"
              y="172"
              width="90"
              height="60"
              rx="15"
              fill="#FFF000"
              stroke="#041E42"
              strokeWidth="4"
            />
            {/* Khung cửa sổ kính Cabin */}
            <rect
              x="157"
              y="182"
              width="70"
              height="30"
              rx="8"
              fill="#FFFFFF"
              stroke="#041E42"
              strokeWidth="3.2"
            />
            <line
              x1="192"
              y1="182"
              x2="192"
              y2="212"
              stroke="#041E42"
              strokeWidth="3"
            />
            {/* Ánh phản chiếu kính & biểu tượng khóa bảo mật */}
            <g className={styles.eyes}>
              <path
                d="M164 190 L171 190"
                stroke="#28A0FA"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx="209" cy="197" r="6" fill="#28A0FA" stroke="#041E42" strokeWidth="2.5" />
            </g>
            {/* Sọc xanh dưới thân cabin */}
            <rect
              x="159"
              y="219"
              width="66"
              height="5"
              rx="2.5"
              fill="#041E42"
            />
          </g>
        </g>

        {/* Nhãn tem bảo mật góc dưới trái */}
        <g transform="translate(56, 248)">
          <rect
            x="3"
            y="3"
            width="138"
            height="32"
            rx="16"
            fill="#041E42"
          />
          <rect
            x="0"
            y="0"
            width="138"
            height="32"
            rx="16"
            fill="#FFFFFF"
            stroke="#041E42"
            strokeWidth="3"
          />
          <circle cx="18" cy="16" r="6" fill="#28A0FA" stroke="#041E42" strokeWidth="2.2" />
          <text
            x="31"
            y="20"
            fill="#041E42"
            fontSize="11"
            fontWeight="900"
            fontFamily="var(--font-display), sans-serif"
            letterSpacing="0.05em"
          >
            OTP 6 SỐ · AN TOÀN
          </text>
        </g>
      </svg>
    </div>
  );
}
