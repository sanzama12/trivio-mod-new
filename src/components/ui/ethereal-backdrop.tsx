import Image from "next/image";

/**
 * Lớp nền sương huyền ảo dùng chung cho các trang định hướng, trắc nghiệm và liên hệ.
 * Đặt cố định ở z-index -10 trên root stacking context để không bao giờ tràn đè lên SiteHeader hay SiteFooter.
 */
export function EtherealBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F3F9FA]">
      <Image
        src="/images/about/about-ethereal-bg.jpg"
        alt=""
        fill
        priority
        sizes="100vw"
        className="object-cover object-center opacity-80"
      />
      <div className="absolute inset-0 bg-gradient-to-b from-white/50 via-[#F3F9FA]/45 to-[#F3F9FA]/85" />
    </div>
  );
}
