/**
 * ÁNH XẠ ẢNH ĐẠI DIỆN ĐÚNG CHUYÊN NGÀNH NGHỀ NGHIỆP (32 phân ngành chuẩn, đã xác thực ảnh thực tế).
 * Dùng chung cho cả giao diện Cabin (`src/app/(site)/nganh/[slug]`) và Classic (`src/classic/app/(site)/nganh/[slug]`).
 */
import { normalizeVi } from "./text";

export type MajorCoverTheme =
  | "insurance"
  | "banking-finance"
  | "accounting"
  | "marketing"
  | "logistics"
  | "hospitality"
  | "culinary"
  | "business"
  | "real-estate"
  | "software-it"
  | "ai-data"
  | "cybersecurity"
  | "semiconductor"
  | "automotive"
  | "architecture-civil"
  | "mechanical-energy"
  | "aviation"
  | "medicine"
  | "pharmacy"
  | "dentistry"
  | "nursing-lab"
  | "law-security"
  | "languages"
  | "media-journalism"
  | "psychology-social"
  | "education"
  | "design-art"
  | "fashion"
  | "music-stage"
  | "agriculture-biotech"
  | "veterinary"
  | "environment-forestry";

export interface MajorCoverAsset {
  theme: MajorCoverTheme;
  url: string;
  alt: string;
  caption: string;
}

export const MAJOR_COVER_ASSETS: Record<MajorCoverTheme, MajorCoverAsset> = {
  insurance: {
    theme: "insurance",
    url: "https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=960&q=80",
    alt: "Chuyên viên tư vấn ký kết hợp đồng và thẩm định hồ sơ bảo hiểm",
    caption: "Bảo hiểm & Quản trị rủi ro",
  },
  "banking-finance": {
    theme: "banking-finance",
    url: "https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=960&q=80",
    alt: "Trung tâm tài chính và ngân hàng hiện đại",
    caption: "Tài chính & Ngân hàng",
  },
  accounting: {
    theme: "accounting",
    url: "https://images.unsplash.com/photo-1554224154-26032ffc0d07?auto=format&fit=crop&w=960&q=80",
    alt: "Sổ sách kế toán, chứng từ tài chính và máy tính kiểm toán",
    caption: "Kế toán & Kiểm toán",
  },
  marketing: {
    theme: "marketing",
    url: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=960&q=80",
    alt: "Đội ngũ lập kế hoạch chiến lược marketing và phát triển thương hiệu",
    caption: "Marketing & Thương mại số",
  },
  logistics: {
    theme: "logistics",
    url: "https://images.unsplash.com/photo-1714638769201-fb0b88589eb6?auto=format&fit=crop&w=960&q=80",
    alt: "Tàu container vận tải hàng hóa và chuỗi cung ứng quốc tế",
    caption: "Logistics & Chuỗi cung ứng",
  },
  hospitality: {
    theme: "hospitality",
    url: "https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=960&q=80",
    alt: "Không gian lưu trú nghỉ dưỡng và quản trị khách sạn cao cấp",
    caption: "Du lịch & Khách sạn",
  },
  culinary: {
    theme: "culinary",
    url: "https://images.unsplash.com/photo-1577219491135-ce391730fb2c?auto=format&fit=crop&w=960&q=80",
    alt: "Đầu bếp chuyên nghiệp chế biến món ăn trong gian bếp nhà hàng",
    caption: "Ẩm thực & Chế biến món ăn",
  },
  business: {
    theme: "business",
    url: "https://images.unsplash.com/photo-1542744173-8e7e53415bb0?auto=format&fit=crop&w=960&q=80",
    alt: "Buổi họp điều hành chiến lược doanh nghiệp hiện đại",
    caption: "Quản trị & Kinh doanh",
  },
  "real-estate": {
    theme: "real-estate",
    url: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=960&q=80",
    alt: "Công trình nhà ở và phát triển dự án bất động sản hiện đại",
    caption: "Bất động sản & Đô thị",
  },
  "software-it": {
    theme: "software-it",
    url: "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=960&q=80",
    alt: "Không gian lập trình và phát triển phần mềm trên máy tính",
    caption: "Công nghệ thông tin & Phần mềm",
  },
  "ai-data": {
    theme: "ai-data",
    url: "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=960&q=80",
    alt: "Biểu đồ phân tích dữ liệu và hệ thống khoa học dữ liệu",
    caption: "Trí tuệ nhân tạo & Dữ liệu",
  },
  cybersecurity: {
    theme: "cybersecurity",
    url: "https://images.unsplash.com/photo-1558494949-ef010cbdcc31?auto=format&fit=crop&w=960&q=80",
    alt: "Hệ thống máy chủ trung tâm dữ liệu và hạ tầng an ninh mạng",
    caption: "An toàn thông tin & Mạng",
  },
  semiconductor: {
    theme: "semiconductor",
    url: "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=960&q=80",
    alt: "Bảng mạch vi điện tử và linh kiện vi mạch bán dẫn",
    caption: "Vi mạch, Điện tử & Tự động hóa",
  },
  automotive: {
    theme: "automotive",
    url: "https://images.unsplash.com/photo-1487754180451-c456f719a1fc?auto=format&fit=crop&w=960&q=80",
    alt: "Kỹ thuật viên bảo dưỡng và kiểm tra động cơ ô tô tại xưởng",
    caption: "Công nghệ kỹ thuật Ô tô",
  },
  "architecture-civil": {
    theme: "architecture-civil",
    url: "https://images.unsplash.com/photo-1503387762-592deb58ef4e?auto=format&fit=crop&w=960&q=80",
    alt: "Kiến trúc sư triển khai bản vẽ kỹ thuật công trình xây dựng",
    caption: "Kiến trúc & Xây dựng",
  },
  "mechanical-energy": {
    theme: "mechanical-energy",
    url: "https://images.unsplash.com/photo-1581091226825-a6a2a5aee158?auto=format&fit=crop&w=960&q=80",
    alt: "Kỹ sư vận hành dây chuyền cơ khí và thiết bị công nghiệp",
    caption: "Kỹ thuật Cơ khí & Công nghiệp",
  },
  aviation: {
    theme: "aviation",
    url: "https://images.unsplash.com/photo-1485310818226-f01c4269687f?auto=format&fit=crop&w=960&q=80",
    alt: "Kỹ sư hàng không kiểm tra kỹ thuật thân vỏ tàu bay",
    caption: "Kỹ thuật & Khai thác Hàng không",
  },
  medicine: {
    theme: "medicine",
    url: "https://images.unsplash.com/photo-1666886573583-9839aafe43cf?auto=format&fit=crop&w=960&q=80",
    alt: "Bác sĩ áo blouse trắng cùng ống nghe trong bệnh viện",
    caption: "Y khoa & Sức khỏe lâm sàng",
  },
  pharmacy: {
    theme: "pharmacy",
    url: "https://images.unsplash.com/photo-1587854692152-cbe660dbde88?auto=format&fit=crop&w=960&q=80",
    alt: "Dược phẩm và nghiên cứu bào chế ngành dược học",
    caption: "Dược học & Hóa dược",
  },
  dentistry: {
    theme: "dentistry",
    url: "https://images.unsplash.com/photo-1606811841689-23dfddce3e95?auto=format&fit=crop&w=960&q=80",
    alt: "Bác sĩ nha khoa thăm khám và phân tích phim chụp tại phòng khám",
    caption: "Răng – Hàm – Mặt",
  },
  "nursing-lab": {
    theme: "nursing-lab",
    url: "https://images.unsplash.com/photo-1579154204601-01588f351e67?auto=format&fit=crop&w=960&q=80",
    alt: "Phòng xét nghiệm y học hiện đại và chăm sóc điều dưỡng",
    caption: "Điều dưỡng & Xét nghiệm y học",
  },
  "law-security": {
    theme: "law-security",
    url: "https://images.unsplash.com/photo-1593115057322-e94b77572f20?auto=format&fit=crop&w=960&q=80",
    alt: "Búa thẩm phán biểu tượng ngành luật và tư pháp",
    caption: "Luật, Tư pháp & An ninh",
  },
  languages: {
    theme: "languages",
    url: "https://images.unsplash.com/photo-1524995997946-a1c2e315a42f?auto=format&fit=crop&w=960&q=80",
    alt: "Thư viện học thuật đa ngôn ngữ và nghiên cứu quốc tế",
    caption: "Ngôn ngữ & Quan hệ quốc tế",
  },
  "media-journalism": {
    theme: "media-journalism",
    url: "https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=960&q=80",
    alt: "Dựng phim và sản xuất nội dung truyền thông đa phương tiện",
    caption: "Báo chí & Truyền thông",
  },
  "psychology-social": {
    theme: "psychology-social",
    url: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?auto=format&fit=crop&w=960&q=80",
    alt: "Trao đổi tư vấn tâm lý và thảo luận nhóm khoa học xã hội",
    caption: "Tâm lý & Khoa học xã hội",
  },
  education: {
    theme: "education",
    url: "https://images.unsplash.com/photo-1503676260728-1c00da094a0b?auto=format&fit=crop&w=960&q=80",
    alt: "Sách vở và học liệu sư phạm giáo dục",
    caption: "Giáo dục & Sư phạm",
  },
  "design-art": {
    theme: "design-art",
    url: "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=960&q=80",
    alt: "Bảng màu thiết kế đồ họa và bút vẽ kỹ thuật số",
    caption: "Thiết kế Đồ họa & Mỹ thuật",
  },
  fashion: {
    theme: "fashion",
    url: "https://images.unsplash.com/photo-1558769132-cb1aea458c5e?auto=format&fit=crop&w=960&q=80",
    alt: "Bộ sưu tập trang phục tại xưởng thiết kế thời trang",
    caption: "Thời trang & Công nghệ may",
  },
  "music-stage": {
    theme: "music-stage",
    url: "https://images.unsplash.com/photo-1511379938547-c1f69419868d?auto=format&fit=crop&w=960&q=80",
    alt: "Phòng thu nhạc cụ và nghệ thuật biểu diễn âm nhạc",
    caption: "Âm nhạc & Biểu diễn",
  },
  "agriculture-biotech": {
    theme: "agriculture-biotech",
    url: "https://images.unsplash.com/photo-1530836369250-ef72a3f5cda8?auto=format&fit=crop&w=960&q=80",
    alt: "Ươm giống cây trồng và nông nghiệp công nghệ cao",
    caption: "Nông nghiệp & Sinh học",
  },
  veterinary: {
    theme: "veterinary",
    url: "https://images.unsplash.com/photo-1628009368231-7bb7cfcb0def?auto=format&fit=crop&w=960&q=80",
    alt: "Bác sĩ thú y thăm khám chăm sóc vật nuôi tại phòng khám",
    caption: "Thú y & Chăn nuôi",
  },
  "environment-forestry": {
    theme: "environment-forestry",
    url: "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=960&q=80",
    alt: "Hệ sinh thái rừng tự nhiên và quản lý tài nguyên môi trường",
    caption: "Môi trường & Lâm nghiệp",
  },
};

const GROUP_DEFAULT_THEME: Record<string, MajorCoverTheme> = {
  cntt: "software-it",
  "kinh-te": "business",
  "y-duoc": "medicine",
  "ky-thuat": "mechanical-energy",
  "xa-hoi": "psychology-social",
  "nghe-thuat": "design-art",
  "giao-duc": "education",
  "nong-lam": "agriculture-biotech",
};

/** Quy tắc khớp từ khóa chuyên ngành (sắp từ đặc thù cao -> tổng quát). */
const KEYWORD_RULES: ReadonlyArray<{ theme: MajorCoverTheme; pattern: RegExp }> = [
  // Kinh tế, tài chính, bảo hiểm, dịch vụ đặc thù
  { theme: "insurance", pattern: /\b(bao hiem|dinh phi|actuary|anziif|quan tri rui ro)\b/ },
  { theme: "accounting", pattern: /\b(ke toan|kiem toan|thue)\b/ },
  { theme: "banking-finance", pattern: /\b(tai chinh|ngan hang|fintech|chung khoan|dau tu|tien te)\b/ },
  { theme: "culinary", pattern: /\b(che bien mon an|am thuc|lam banh|dau bep|pha che)\b/ },
  { theme: "hospitality", pattern: /\b(du lich|lu hanh|khach san|nha hang|su kien|le tan|resort)\b/ },
  { theme: "logistics", pattern: /\b(logistics|chuoi cung ung|xuat nhap khau|ngoai thuong|hang hai|tau bien|tau thuy|khai thac van tai|kinh te van tai|cang bien)\b/ },
  { theme: "real-estate", pattern: /\b(bat dong san|dia oc|tham dinh gia)\b/ },
  { theme: "marketing", pattern: /\b(marketing|thuong mai dien tu|quang cao|truyen thong so|digital|quan he cong chung|pr|thuong hieu)\b/ },

  // Y dược, Thú y & Sức khỏe đặc thù (thú y đặt trước y khoa để "Bác sĩ thú y" không nhầm bác sĩ người)
  { theme: "veterinary", pattern: /\b(thu y|chan nuoi)\b/ },
  { theme: "dentistry", pattern: /\b(rang ham mat|nha khoa|phuc hinh rang)\b/ },
  { theme: "pharmacy", pattern: /\b(duoc hoc|duoc si|hoa duoc|nganh duoc|duoc)\b/ },
  { theme: "nursing-lab", pattern: /\b(dieu duong|ho sinh|xet nghiem|phuc hoi chuc nang|hinh anh y hoc|ky thuat y hoc|dinh duong|cham soc sac dep)\b/ },
  { theme: "medicine", pattern: /\b(y khoa|bac si|y hoc|y si|y te cong cong|khuc xa nhan khoa)\b/ },

  // Công nghệ thông tin & AI
  { theme: "cybersecurity", pattern: /\b(an toan thong tin|an ninh mang|mang may tinh|truyen thong du lieu|vien thong|bao mat)\b/ },
  { theme: "ai-data", pattern: /\b(tri tue nhan tao|khoa hoc du lieu|phan tich du lieu|big data|hoc may|machine learning|\bai\b|data science|thong ke)\b/ },
  { theme: "software-it", pattern: /\b(cong nghe thong tin|khoa hoc may tinh|ky thuat phan mem|lap trinh|he thong thong tin|tin hoc|may tinh|chuyen doi so)\b/ },

  // Kỹ thuật & Công nghiệp đặc thù
  { theme: "aviation", pattern: /\b(hang khong|tau bay|phi cong|khong luu|san bay)\b/ },
  { theme: "automotive", pattern: /\b(o to|xe may|co khi dong luc)\b/ },
  { theme: "semiconductor", pattern: /\b(vi mach|ban dan|dien tu|tu dong hoa|co dien tu|robot|iot|nhung|dieu khien)\b/ },
  { theme: "architecture-civil", pattern: /\b(kien truc|xay dung|cau duong|giao thong|quy hoach|do thi|noi that|trac dia|thuy loi|ha tang)\b/ },
  { theme: "mechanical-energy", pattern: /\b(co khi|che tao may|cat got|han|nhiet lanh|dieu hoa|dien cong nghiep|ky thuat dien|nang luong|hoa hoc|vat lieu|dau khi|mo|luyen kim|duong sat)\b/ },

  // Luật, Ngôn ngữ, Truyền thông, Xã hội
  { theme: "law-security", pattern: /\b(luat|phap ly|kiem sat|toa an|canh sat|an ninh|quan su|quoc phong|trinh sat|bien phong|phong chay|chi huy|quan doi)\b/ },
  { theme: "media-journalism", pattern: /\b(bao chi|truyen thong|da phuong tien|dien anh|truyen hinh|nhiep anh|xuat ban|quay phim)\b/ },
  { theme: "languages", pattern: /\b(ngon ngu|tieng anh|tieng trung|tieng nhat|tieng han|tieng phap|tieng duc|tieng nga|phien dich|bien dich|quan he quoc te|ngoai giao|dong phuong|han quoc hoc|nhat ban hoc|trung quoc hoc|viet nam hoc)\b/ },
  { theme: "psychology-social", pattern: /\b(tam ly|cong tac xa hoi|xa hoi hoc|nhan hoc|triet hoc|lich su|van hoc|chinh tri|quan ly nha nuoc|hanh chinh|van thu|luu tru|thu vien|van hoa|ton giao)\b/ },

  // Giáo dục & Sư phạm
  { theme: "education", pattern: /\b(su pham|giao duc|mam non|tieu hoc|giang day|huan luyen the thao|the duc)\b/ },

  // Nghệ thuật & Thiết kế
  { theme: "fashion", pattern: /\b(thoi trang|det may|cong nghe may|may mac|da giay)\b/ },
  { theme: "music-stage", pattern: /\b(am nhac|thanh nhac|nhac cu|piano|san khau|mua|dien vien|dao dien|bieu dien)\b/ },
  { theme: "design-art", pattern: /\b(do hoa|my thuat|hoi hoa|dieu khac|thiet ke|nghe thuat|game|hoat hinh|gom)\b/ },

  // Nông - Lâm - Ngư nghiệp & Môi trường
  { theme: "environment-forestry", pattern: /\b(moi truong|lam nghiep|lam sinh|thuy san|tai nguyen|dat dai|khi tuong|thuy van|hai duong|bien)\b/ },
  { theme: "agriculture-biotech", pattern: /\b(nong nghiep|cay trong|bao ve thuc vat|cong nghe sinh hoc|sinh hoc|thuc pham|nong hoc|khuyen nong|phat trien nong thon|sau thu hoach)\b/ },

  // Kinh doanh / Kinh tế chung
  { theme: "business", pattern: /\b(quan tri|kinh doanh|kinh te|nhan luc|thuong mai|doanh nghiep|khoi nghiep|van phong)\b/ },
];

export function resolveMajorCoverImage(input: {
  name: string;
  code?: string;
  groupId?: string;
}): MajorCoverAsset {
  const norm = normalizeVi(input.name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  for (const rule of KEYWORD_RULES) {
    if (rule.pattern.test(norm)) {
      return MAJOR_COVER_ASSETS[rule.theme];
    }
  }

  // Fallback theo mã ngành 7 chữ số Bộ GD&ĐT nếu tên viết tắt đặc thù
  const code = (input.code || "").trim();
  if (/^[567]14/.test(code)) return MAJOR_COVER_ASSETS.education;
  if (/^[567]21/.test(code)) return MAJOR_COVER_ASSETS["design-art"];
  if (/^[567]22/.test(code)) return MAJOR_COVER_ASSETS.languages;
  if (/^[567]32/.test(code)) return MAJOR_COVER_ASSETS["media-journalism"];
  if (/^[567]3402/.test(code)) return MAJOR_COVER_ASSETS["banking-finance"];
  if (/^[567]3403/.test(code)) return MAJOR_COVER_ASSETS.accounting;
  if (/^[567]38/.test(code)) return MAJOR_COVER_ASSETS["law-security"];
  if (/^[567]48/.test(code)) return MAJOR_COVER_ASSETS["software-it"];
  if (/^[567]58/.test(code)) return MAJOR_COVER_ASSETS["architecture-civil"];
  if (/^[567]62/.test(code)) return MAJOR_COVER_ASSETS["agriculture-biotech"];
  if (/^[567]64/.test(code)) return MAJOR_COVER_ASSETS.veterinary;
  if (/^[567]7202/.test(code)) return MAJOR_COVER_ASSETS.pharmacy;
  if (/^[567]7203/.test(code)) return MAJOR_COVER_ASSETS["nursing-lab"];
  if (/^[567]7205/.test(code)) return MAJOR_COVER_ASSETS.dentistry;
  if (/^[567]72/.test(code)) return MAJOR_COVER_ASSETS.medicine;
  if (/^[567]81/.test(code)) return MAJOR_COVER_ASSETS.hospitality;

  const fallbackTheme = (input.groupId && GROUP_DEFAULT_THEME[input.groupId]) || "business";
  return MAJOR_COVER_ASSETS[fallbackTheme];
}
