/**
 * Lớp nền khí quyển Alpine Azure & Glacial Snow hiện đại dùng chung cho các trang so sánh, trắc nghiệm và liên hệ.
 * Đặt cố định ở z-index -10 trên root stacking context, tạo chiều sâu trong trẻo mà không làm giảm tương phản chữ.
 */
export function EtherealBackdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#F3F8FF]">
      <div className="absolute -top-32 -right-24 h-[520px] w-[520px] rounded-full bg-[#1D9BF0]/14 blur-[110px]" />
      <div className="absolute top-[28%] -left-28 h-[440px] w-[440px] rounded-full bg-[#FFE600]/14 blur-[115px]" />
      <div className="absolute -bottom-32 right-[18%] h-[460px] w-[460px] rounded-full bg-[#0B64C0]/10 blur-[120px]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(235,244,255,0.65)_0%,rgba(243,248,255,0.85)_50%,#F3F8FF_100%)]" />
    </div>
  );
}
