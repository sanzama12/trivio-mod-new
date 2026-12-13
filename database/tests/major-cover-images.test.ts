import { test } from "node:test";
import assert from "node:assert/strict";
import { MAJOR_COVER_ASSETS, resolveMajorCoverImage } from "../../src/lib/major-cover-images";

test("resolveMajorCoverImage matches specific Vietnamese career fields accurately", () => {
  const cases: Array<[Parameters<typeof resolveMajorCoverImage>[0], keyof typeof MAJOR_COVER_ASSETS]> = [
    [{ name: "(4) Bảo hiểm tích hợp chứng chỉ ANZIIF", groupId: "kinh-te" }, "insurance"],
    [{ name: "Tài chính - Ngân hàng", code: "7340201", groupId: "kinh-te" }, "banking-finance"],
    [{ name: "Kế toán", code: "7340301", groupId: "kinh-te" }, "accounting"],
    [{ name: "Marketing", groupId: "kinh-te" }, "marketing"],
    [{ name: "Logistics và Quản lý chuỗi cung ứng", groupId: "kinh-te" }, "logistics"],
    [{ name: "Quản trị khách sạn", groupId: "kinh-te" }, "hospitality"],
    [{ name: "Kỹ thuật chế biến món ăn", groupId: "kinh-te" }, "culinary"],
    [{ name: "Bất động sản", groupId: "kinh-te" }, "real-estate"],
    [{ name: "Trí tuệ nhân tạo", groupId: "cntt" }, "ai-data"],
    [{ name: "An toàn thông tin", groupId: "cntt" }, "cybersecurity"],
    [{ name: "Kỹ thuật phần mềm", groupId: "cntt" }, "software-it"],
    [{ name: "Công nghệ kỹ thuật ô tô", groupId: "ky-thuat" }, "automotive"],
    [{ name: "Thiết kế vi mạch bán dẫn", groupId: "ky-thuat" }, "semiconductor"],
    [{ name: "Kiến trúc", groupId: "ky-thuat" }, "architecture-civil"],
    [{ name: "Kỹ thuật hàng không", groupId: "ky-thuat" }, "aviation"],
    [{ name: "Bác sĩ thú y", groupId: "nong-lam" }, "veterinary"],
    [{ name: "Y khoa", code: "7720101", groupId: "y-duoc" }, "medicine"],
    [{ name: "Dược học", code: "7720201", groupId: "y-duoc" }, "pharmacy"],
    [{ name: "Răng - Hàm - Mặt", code: "7720501", groupId: "y-duoc" }, "dentistry"],
    [{ name: "Điều dưỡng", code: "7720301", groupId: "y-duoc" }, "nursing-lab"],
    [{ name: "Luật kinh tế", groupId: "xa-hoi" }, "law-security"],
    [{ name: "Ngôn ngữ Anh", groupId: "xa-hoi" }, "languages"],
    [{ name: "Truyền thông đa phương tiện", groupId: "xa-hoi" }, "media-journalism"],
    [{ name: "Tâm lý học", groupId: "xa-hoi" }, "psychology-social"],
    [{ name: "Giáo dục Tiểu học", groupId: "giao-duc" }, "education"],
    [{ name: "Thiết kế thời trang", groupId: "nghe-thuat" }, "fashion"],
    [{ name: "Thiết kế đồ họa", groupId: "nghe-thuat" }, "design-art"],
    [{ name: "Thanh nhạc", groupId: "nghe-thuat" }, "music-stage"],
    [{ name: "Khoa học cây trồng", groupId: "nong-lam" }, "agriculture-biotech"],
    [{ name: "Quản lý tài nguyên và môi trường", groupId: "nong-lam" }, "environment-forestry"],
  ];

  for (const [input, expectedTheme] of cases) {
    const resolved = resolveMajorCoverImage(input);
    assert.equal(
      resolved.theme,
      expectedTheme,
      `Expected "${input.name}" -> "${expectedTheme}", got "${resolved.theme}"`,
    );
    assert.match(resolved.url, /^https:\/\/images\.unsplash\.com\/photo-/);
    assert.ok(resolved.caption.length > 0);
  }
});
