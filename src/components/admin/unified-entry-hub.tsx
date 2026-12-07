"use client";

/**
 * UNIFIED ENTRY HUB — Chức năng nhập liệu tuyển sinh tích hợp tinh gọn:
 * Gom Trường & Cơ sở + Ngành đào tạo + Điểm chuẩn + Học phí vào 1 nơi duy nhất.
 * - Cho phép thiếu thông tin (điểm, học phí) vẫn lưu được bình thường.
 * - Hỗ trợ lọc các mục còn thiếu để bổ sung/sửa lại sau.
 * - Hỗ trợ nhập nhanh 1 bản ghi, import Excel/CSV dễ nhất, hoặc sửa trực tiếp.
 */
import { useMemo, useState } from "react";
import {
  LuArrowRight,
  LuBookOpen,
  LuCheck,
  LuCircleAlert,
  LuCloudUpload,
  LuFileSpreadsheet,
  LuFilter,
  LuInfo,
  LuLandmark,
  LuMapPin,
  LuPencil,
  LuPlus,
  LuSearch,
  LuSparkles,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from "@/components/ui/icons";
import type { School, Major, SchoolType } from "@/domain/types";
import { PROVINCES } from "@/domain/provinces";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { normalizeVi } from "@/lib/text";
import { Dialog, Drawer, Pager, paginate } from "./overlay";
import { useAdminPost } from "./use-admin-post";
import { inputCls, Panel, selectCls, td, th } from "./ui";
import type { UnifiedRowItem } from "@/services/unified-entry.service";
import type { ImportPreview, ImportRow, ImportRowData } from "@/services/import.service";
import { parseSpreadsheetFileInBrowser } from "@/lib/client-sheet";

interface Props {
  userName: string;
  schools: School[];
  majors: Major[];
  initialRows: UnifiedRowItem[];
}

const MAX_BYTES = 50 * 1024 * 1024;
const PREVIEW_CHUNK_SIZE = 2000;
const PUBLISH_CHUNK_SIZE = 750;
const fileSize = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
type ImportPhase = "reading" | "checking" | "publishing";

const IMPORT_PHASE_LABEL: Record<ImportPhase, string> = {
  reading: "Đang giải mã bảng tính trên trình duyệt…",
  checking: "Đang kiểm tra trường, ngành và phương thức…",
  publishing: "Đang nạp dữ liệu vào PostgreSQL…",
};

const IMPORT_PHASES: ImportPhase[] = ["reading", "checking", "publishing"];
const IMPORT_PHASE_SHORT: Record<ImportPhase, string> = {
  reading: "Đọc file",
  checking: "Kiểm tra",
  publishing: "Lưu dữ liệu",
};

function ImportProgress({ phase, detail }: { phase: ImportPhase; detail?: string | null }) {
  const activeIndex = IMPORT_PHASES.indexOf(phase);

  return (
    <div
      className="mx-auto flex w-full max-w-xl flex-col items-center py-1"
      role="status"
      aria-live="polite"
      aria-label={detail || IMPORT_PHASE_LABEL[phase]}
    >
      <div className="import-loader-scene" aria-hidden>
        <span className="import-loader-glow" />
        <span className="import-loader-ring import-loader-ring-outer" />
        <span className="import-loader-ring import-loader-ring-inner" />
        <span className="import-loader-core">
          <LuFileSpreadsheet className="size-7" />
        </span>
        <span className="import-loader-spark import-loader-spark-one" />
        <span className="import-loader-spark import-loader-spark-two" />
        <span className="import-loader-spark import-loader-spark-three" />
      </div>

      <div className="mt-4 flex items-center gap-2 text-base font-extrabold text-slate-900">
        <LuSparkles className="size-4 animate-pulse text-primary-600" aria-hidden />
        {IMPORT_PHASE_LABEL[phase]}
      </div>
      {detail ? (
        <p className="mt-1 text-xs font-semibold text-primary-700">{detail}</p>
      ) : (
        <p className="mt-1 text-xs text-slate-500">Vui lòng giữ trang này mở, hệ thống đang xử lý tự động theo từng lô an toàn.</p>
      )}

      <div className="import-progress-track mt-5 h-2 w-full overflow-hidden rounded-full bg-primary-100 shadow-inner" aria-hidden />
      <div className="mt-3 grid w-full grid-cols-3 gap-2" aria-hidden>
        {IMPORT_PHASES.map((item, index) => (
          <div
            key={item}
            className={cn(
              "flex items-center justify-center gap-1.5 rounded-full px-2 py-1.5 text-[11px] font-bold transition-colors",
              index < activeIndex && "bg-emerald-50 text-emerald-700",
              index === activeIndex && "bg-primary-100 text-primary-800 ring-1 ring-primary-200",
              index > activeIndex && "bg-white/70 text-slate-400",
            )}
          >
            <span
              className={cn(
                "flex size-4 items-center justify-center rounded-full text-[9px]",
                index < activeIndex ? "bg-emerald-600 text-white" : index === activeIndex ? "bg-primary-600 text-white" : "bg-slate-200 text-slate-500",
              )}
            >
              {index < activeIndex ? <LuCheck className="size-2.5" /> : index + 1}
            </span>
            {IMPORT_PHASE_SHORT[item]}
          </div>
        ))}
      </div>
    </div>
  );
}

const BULK_IMPORT_COLUMNS: { key: keyof ImportRowData; label: string; required?: boolean }[] = [
  { key: "vung_mien", label: "Vùng miền" },
  { key: "tinh_thanh", label: "Tỉnh / Thành phố" },
  { key: "ma_truong", label: "Mã trường", required: true },
  { key: "ten_truong", label: "Tên trường" },
  { key: "ten_viet_tat", label: "Tên viết tắt" },
  { key: "he_dao_tao", label: "Hệ đào tạo" },
  { key: "loai_hinh", label: "Loại hình" },
  { key: "co_so", label: "Địa chỉ trường" },
  { key: "website", label: "Website trường" },
  { key: "logo_url", label: "Logo trường" },
  { key: "ma_xet_tuyen", label: "Mã ngành / Mã XT", required: true },
  { key: "ten_chuong_trinh", label: "Tên ngành đào tạo", required: true },
  { key: "chi_tieu", label: "Chỉ tiêu ngành" },
  { key: "to_hop", label: "Tổ hợp xét tuyển" },
  { key: "phuong_thuc", label: "Phương thức xét tuyển" },
  { key: "nam", label: "Năm dữ liệu" },
  { key: "diem_rieng", label: "Điểm chuẩn gốc (Theo PT)" },
  { key: "diem_chuan", label: "Điểm chuẩn (Thang 30)" },
  { key: "hoc_phi_min", label: "Học phí min" },
  { key: "hoc_phi_max", label: "Học phí max" },
  { key: "ghi_chu", label: "Ghi chú thang điểm" },
  { key: "nguon", label: "Link nguồn" },
];

const BULK_IMPORT_EXAMPLES: ImportRowData[] = [
  {
    vung_mien: "Miền Trung",
    tinh_thanh: "Bình Thuận (Lâm Đồng mới)",
    ma_truong: "DPT",
    ten_truong: "Trường Đại Học Phan Thiết",
    ten_viet_tat: "UPT",
    he_dao_tao: "Đại học",
    loai_hinh: "Ngoài công lập",
    co_so: "225 Nguyễn Thông, Phường Phú Thủy, Tỉnh Lâm Đồng",
    website: "https://upt.edu.vn",
    logo_url: "https://www.google.com/s2/favicons?domain=upt.edu.vn&sz=256",
    ma_xet_tuyen: "7220201",
    ma_nganh: "7220201",
    ten_chuong_trinh: "Ngôn ngữ Anh",
    chi_tieu: "100",
    to_hop: "A01; D01; D14; D15",
    phuong_thuc: "Điểm thi THPT",
    nam: "2026",
    diem_rieng: "15",
    diem_chuan: "15",
    hoc_phi_min: "",
    hoc_phi_max: "",
    ghi_chu: "Thang điểm 30",
    nguon: "https://diemthi.tuyensinh247.com/diem-chuan/dai-hoc-phan-thiet-DPT.html",
    trang_thai: "",
  },
  {
    vung_mien: "Miền Nam",
    tinh_thanh: "TP. Hồ Chí Minh",
    ma_truong: "CKC",
    ten_truong: "Trường Cao Đẳng Kỹ Thuật Cao Thắng",
    ten_viet_tat: "CTEC",
    he_dao_tao: "Cao đẳng",
    loai_hinh: "Công lập",
    co_so: "65 Huỳnh Thúc Kháng, Quận 1, TP. Hồ Chí Minh",
    website: "https://caothang.edu.vn",
    logo_url: "https://www.google.com/s2/favicons?domain=caothang.edu.vn&sz=256",
    ma_xet_tuyen: "6480201",
    ma_nganh: "6480201",
    ten_chuong_trinh: "Công nghệ thông tin",
    chi_tieu: "300",
    to_hop: "A00; A01; D01",
    phuong_thuc: "Điểm thi THPT",
    nam: "2026",
    diem_rieng: "22.5",
    diem_chuan: "22.5",
    hoc_phi_min: "12",
    hoc_phi_max: "15",
    ghi_chu: "Thang điểm 30 (Hệ Cao đẳng)",
    nguon: "https://caothang.edu.vn",
    trang_thai: "",
  },
];

function computeClientPreviewSummary(fileName: string, rows: ImportRow[]): ImportPreview {
  const seenTriplet = new Map<string, { line: number; index: number }>();
  const dedupedRows: ImportRow[] = [];

  for (const row of rows) {
    const code = row.data.ma_xet_tuyen.trim().toUpperCase();
    const schoolKey = row.data.ma_truong.trim().toUpperCase();
    const methodKey = normalizeVi(row.data.phuong_thuc || "Điểm thi THPT")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
    const triplet = `${schoolKey}::${code}::${methodKey}`;
    if (code && !row.errors.length && row.action !== null) {
      const prev = seenTriplet.get(triplet);
      if (prev !== undefined) {
        const primary = dedupedRows[prev.index];
        if (primary && row.data.to_hop) {
          const mergedCombos = new Set(primary.data.to_hop.split(/\s+/).filter(Boolean));
          for (const c of row.data.to_hop.split(/\s+/).filter(Boolean)) mergedCombos.add(c);
          primary.data = { ...primary.data, to_hop: [...mergedCombos].join(" ") };
        }
        dedupedRows.push({
          ...row,
          action: null,
          warnings: [
            ...row.warnings,
            {
              field: "row",
              message: `Đã gộp tổ hợp & bỏ qua dòng trùng: trường "${schoolKey}", mã "${code}", phương thức "${row.data.phuong_thuc || "Điểm thi THPT"}" (cùng dòng ${prev.line})`,
            },
          ],
        });
        continue;
      }
      seenTriplet.set(triplet, { line: row.line, index: dedupedRows.length });
    }
    dedupedRows.push(row);
  }

  const identityOf = (row: ImportRow) =>
    row.programId ?? `${row.data.ma_truong.trim().toUpperCase()}::${row.data.ma_xet_tuyen.trim().toUpperCase()}`;

  const uniqueActionCount = (action: ImportRow["action"], warningsOnly = false) =>
    new Set(
      dedupedRows
        .filter((row) => row.action === action && (!warningsOnly || row.warnings.length > 0))
        .map(identityOf),
    ).size;

  return {
    fileName,
    rows: dedupedRows,
    summary: {
      total: dedupedRows.length,
      valid: dedupedRows.filter((r) => !r.errors.length && r.action !== null).length,
      errors: dedupedRows.filter((r) => r.errors.length > 0).length,
      warnings: uniqueActionCount("create", true) + uniqueActionCount("update", true),
      create: uniqueActionCount("create"),
      update: uniqueActionCount("update"),
      skipped: dedupedRows.filter((r) => !r.errors.length && r.action === null).length,
    },
  };
}

function buildPublishChunks(rows: ImportRow[], maxRowsPerChunk: number): ImportRowData[][] {
  const byProgram = new Map<string, ImportRowData[]>();
  for (const r of rows) {
    if (r.errors.length > 0 || r.action === null) continue;
    const key = r.programId ?? `${r.data.ma_truong.trim().toUpperCase()}::${r.data.ma_xet_tuyen.trim().toUpperCase()}`;
    const group = byProgram.get(key);
    if (group) group.push(r.data);
    else byProgram.set(key, [r.data]);
  }

  const chunks: ImportRowData[][] = [];
  let current: ImportRowData[] = [];
  for (const group of byProgram.values()) {
    if (current.length > 0 && current.length + group.length > maxRowsPerChunk) {
      chunks.push(current);
      current = [];
    }
    current.push(...group);
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

export function UnifiedEntryHub({ userName, schools: initialSchools, majors: initialMajors, initialRows }: Props) {
  const { post, busy, refresh, toast } = useAdminPost();

  // Tab chính
  const [activeTab, setActiveTab] = useState<"quick" | "import" | "list">("quick");

  // Dữ liệu danh sách
  const [rows, setRows] = useState<UnifiedRowItem[]>(initialRows);
  const [schools, setSchools] = useState<School[]>(initialSchools);
  const [majors, setMajors] = useState<Major[]>(initialMajors);

  // Form nhập nhanh 1 bản ghi
  const [isNewSchoolMode, setIsNewSchoolMode] = useState(initialSchools.length === 0);
  const [form, setForm] = useState({
    id: "",
    schoolCode: "",
    schoolName: "",
    schoolType: "cong-lap" as SchoolType,
    city: "Thành phố Hà Nội",
    campus: "",
    majorName: "",
    majorCode: "",
    admissionCode: "",
    score: "",
    tuitionMin: "",
    tuitionMax: "",
    combos: "",
    quota: "",
    source: "",
  });
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});

  // Drawer sửa chi tiết
  const [drawerOpen, setDrawerOpen] = useState(false);

  // State cho Tab Import file
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [drag, setDrag] = useState(false);
  const [fileErr, setFileErr] = useState<string | null>(null);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [confirmPublish, setConfirmPublish] = useState(false);
  const [importPhase, setImportPhase] = useState<ImportPhase | null>(null);
  const [importDetail, setImportDetail] = useState<string | null>(null);

  // Thông báo cập nhật bản ghi trùng hoặc thêm mới
  const [updateNotice, setUpdateNotice] = useState<{
    type: "update" | "create";
    title: string;
    message: string;
    details?: string[];
  } | null>(null);

  // Phát hiện trùng ngành theo thời gian thực (Real-time duplicate detection)
  const duplicateMajor = useMemo(() => {
    if (!form.schoolCode.trim() || !form.majorName.trim() || form.id) return null;
    const sCode = form.schoolCode.trim().toUpperCase();
    const normMName = normalizeVi(form.majorName.trim()).toLowerCase();

    return rows.find((r) => {
      if (r.schoolCode.toUpperCase() !== sCode) return false;
      return normalizeVi(r.majorName).toLowerCase() === normMName;
    });
  }, [form.schoolCode, form.majorName, form.id, rows]);

  // Phát hiện chuyên ngành hẹp dùng chung mã ngành trong cùng trường
  const subMajorInfo = useMemo(() => {
    if (!form.schoolCode.trim() || !form.majorName.trim() || form.id || duplicateMajor) return null;
    const sCode = form.schoolCode.trim().toUpperCase();
    const rawAdm = form.admissionCode.trim() || form.majorCode.trim();
    if (!rawAdm) return null;
    const cleaned = rawAdm.replace(/^\((\d+)\)\s*/, "$1-").replace(/^(\d+)[.)\s_-]+([a-zA-Z0-9]+)/, "$1-$2").toUpperCase();
    const baseCode = cleaned.match(/^(\d+)[-._]+([A-Z0-9]+)$/)?.[2] || cleaned;

    return rows.find((r) => {
      if (r.schoolCode.toUpperCase() !== sCode) return false;
      const rCleaned = r.admissionCode.replace(/^\d+-/, "").toUpperCase();
      return r.admissionCode.toUpperCase() === cleaned || rCleaned === baseCode;
    });
  }, [form.schoolCode, form.majorName, form.admissionCode, form.majorCode, form.id, duplicateMajor, rows]);

  // Bộ lọc cho Tab Danh sách
  const [filterStatus, setFilterStatus] = useState<"all" | "missing_score" | "missing_tuition" | "complete">("all");
  const [searchQ, setSearchQ] = useState("");
  const [page, setPage] = useState(1);
  const [removingRow, setRemovingRow] = useState<UnifiedRowItem | null>(null);
  const [clearAllCatalogOpen, setClearAllCatalogOpen] = useState(false);
  const [clearAllConfirmText, setClearAllConfirmText] = useState("");

  // Thống kê nhanh
  const stats = useMemo(() => {
    const total = rows.length;
    const missingScore = rows.filter((r) => r.missingScore).length;
    const missingTuition = rows.filter((r) => r.missingTuition).length;
    const complete = rows.filter((r) => r.isComplete).length;
    return { total, missingScore, missingTuition, complete };
  }, [rows]);

  // Danh sách hiển thị sau khi lọc
  const filteredRows = useMemo(() => {
    let res = rows;
    if (filterStatus === "missing_score") res = res.filter((r) => r.missingScore);
    else if (filterStatus === "missing_tuition") res = res.filter((r) => r.missingTuition);
    else if (filterStatus === "complete") res = res.filter((r) => r.isComplete);

    if (searchQ.trim()) {
      const q = normalizeVi(searchQ.trim().toLowerCase());
      res = res.filter((r) =>
        normalizeVi(`${r.schoolCode} ${r.schoolName} ${r.majorName} ${r.admissionCode} ${r.campus}`).toLowerCase().includes(q),
      );
    }
    return res;
  }, [rows, filterStatus, searchQ]);

  const paged = paginate(filteredRows, page, 10);

  // Tải lại danh sách từ server
  const reloadData = async () => {
    try {
      const res = await fetch("/api/admin/unified-entry");
      const data = await res.json();
      if (data.ok && Array.isArray(data.rows)) {
        setRows(data.rows);
      }
    } catch {
      // ignore
    }
  };

  // Reset form nhập nhanh
  const resetForm = () => {
    setForm({
      id: "",
      schoolCode: "",
      schoolName: "",
      schoolType: "cong-lap",
      city: "Thành phố Hà Nội",
      campus: "",
      majorName: "",
      majorCode: "",
      admissionCode: "",
      score: "",
      tuitionMin: "",
      tuitionMax: "",
      combos: "",
      quota: "",
      source: "",
    });
    setFormErrors({});
    setIsNewSchoolMode(false);
  };

  // Lưu bản ghi từ form
  const handleSaveForm = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setFormErrors({});

    const errors: Record<string, string> = {};
    if (!form.schoolCode.trim()) errors.schoolCode = "Vui lòng nhập hoặc chọn mã trường.";
    if (!form.majorName.trim()) errors.majorName = "Vui lòng nhập tên ngành đào tạo.";

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    const payload = {
      id: form.id || undefined,
      schoolCode: form.schoolCode.trim().toUpperCase(),
      schoolName: form.schoolName.trim() || undefined,
      schoolType: form.schoolType,
      city: form.city,
      campus: form.campus.trim() || undefined,
      majorName: form.majorName.trim(),
      majorCode: form.majorCode.trim() || undefined,
      admissionCode: form.admissionCode.trim() || undefined,
      score: form.score.trim() ? Number(form.score.replace(",", ".")) : null,
      tuitionMin: form.tuitionMin.trim() ? Number(form.tuitionMin.replace(",", ".")) : null,
      tuitionMax: form.tuitionMax.trim() ? Number(form.tuitionMax.replace(",", ".")) : null,
      combos: form.combos.trim() ? form.combos.split(/[\s,;/]+/).filter(Boolean) : undefined,
      quota: form.quota.trim() ? Number(form.quota) : null,
      source: form.source.trim() || undefined,
    };

    try {
      const res = await fetch("/api/admin/unified-entry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.ok) {
        toast(data.message || "Lỗi khi lưu dữ liệu.", "error");
        if (data.field) setFormErrors({ [data.field]: data.message });
        return;
      }

      // Thông báo cập nhật bản ghi trùng hoặc thêm mới
      if (data.isDuplicate || data.action === "updated") {
        toast(data.message || "Đã cập nhật thành công ngành trùng của trường!", "info");
        setUpdateNotice({
          type: "update",
          title: "Thông báo cập nhật ngành trùng",
          message: data.message || `Đã cập nhật thành công điểm chuẩn và thông tin cho ngành "${payload.majorName}" của trường ${payload.schoolCode}!`,
        });
      } else {
        toast(data.message || "Đã lưu thành công!", "success");
        setUpdateNotice({
          type: "create",
          title: "Thêm mới thành công",
          message: data.message || `Đã thêm mới ngành "${payload.majorName}" vào trường ${payload.schoolCode}.`,
        });
      }

      resetForm();
      setDrawerOpen(false);
      await reloadData();
      setActiveTab("list");
    } catch {
      toast("Lỗi kết nối máy chủ.", "error");
    }
  };

  // Sửa nhanh một giá trị (Điểm hoặc Học phí) ngay trên bảng
  const handleQuickInPlaceSave = async (
    rowId: string,
    field: "score" | "tuition",
    val: string,
  ) => {
    try {
      const body: Record<string, unknown> = { id: rowId };
      if (field === "score") {
        body.score = val.trim() === "" ? null : Number(val.replace(",", "."));
      } else {
        const num = val.trim() === "" ? 0 : Number(val.replace(",", "."));
        body.tuitionMin = num;
        body.tuitionMax = num;
      }

      const res = await fetch("/api/admin/unified-entry", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (data.ok) {
        toast("Cập nhật thành công!", "success");
        await reloadData();
        return true;
      } else {
        toast(data.message || "Giá trị không hợp lệ.", "error");
        return false;
      }
    } catch {
      toast("Lỗi mạng.", "error");
      return false;
    }
  };

  // Mở Drawer sửa chi tiết từ 1 dòng trong bảng
  const openEditDrawer = (r: UnifiedRowItem) => {
    setForm({
      id: r.id,
      schoolCode: r.schoolCode,
      schoolName: r.schoolName,
      schoolType: "cong-lap",
      city: r.schoolCity,
      campus: r.campus === "—" ? "" : r.campus,
      majorName: r.majorName,
      majorCode: r.majorCode === "—" ? "" : r.majorCode,
      admissionCode: r.admissionCode === "—" ? "" : r.admissionCode,
      score: r.latestScore != null ? String(r.latestScore) : "",
      tuitionMin: r.tuitionMin > 0 ? String(r.tuitionMin) : "",
      tuitionMax: r.tuitionMax > 0 ? String(r.tuitionMax) : "",
      combos: r.combos.join(" "),
      quota: r.quota > 0 ? String(r.quota) : "",
      source: "",
    });
    setFormErrors({});
    setIsNewSchoolMode(false);
    setDrawerOpen(true);
  };

  // Chọn file Excel / CSV (đọc ngay trên trình duyệt & kiểm tra theo từng lô 800 dòng — không bao giờ bị lỗi HTTP 413)
  const pickFile = async (f: File | undefined) => {
    if (!f) return;
    setFileErr(null);
    setPreview(null);
    if (/\.xls$/i.test(f.name)) {
      return setFileErr("Tệp .xls (Excel 97-2003 cũ) không được hỗ trợ trực tiếp. Vui lòng mở tệp trong Excel và chọn 'Save As' dạng .xlsx hoặc .csv rồi tải lại.");
    }
    if (!/\.(csv|xlsx|tsv|txt)$/i.test(f.name)) return setFileErr("Chỉ hỗ trợ tệp Excel (.xlsx) hoặc CSV (.csv / .tsv / .txt).");
    if (f.size > MAX_BYTES) return setFileErr("Tệp lớn hơn 50 MB.");

    setFile({ name: f.name, size: f.size });
    setImportPhase("reading");
    setImportDetail(`Đang đọc tệp ${f.name} (${fileSize(f.size)})…`);
    try {
      const parsed = await parseSpreadsheetFileInBrowser(f);
      if (!parsed.ok) {
        setFile(null);
        return setFileErr(parsed.message);
      }

      const totalRows = parsed.rows.length;
      setImportPhase("checking");
      const validatedRows: ImportRow[] = [];

      for (let offset = 0; offset < totalRows; offset += PREVIEW_CHUNK_SIZE) {
        const chunk = parsed.rows.slice(offset, offset + PREVIEW_CHUNK_SIZE);
        const doneSoFar = Math.min(totalRows, offset + chunk.length);
        const pct = Math.round((doneSoFar / totalRows) * 100);
        setImportDetail(
          totalRows > PREVIEW_CHUNK_SIZE
            ? `Đang kiểm tra ${doneSoFar.toLocaleString("vi-VN")} / ${totalRows.toLocaleString("vi-VN")} dòng (${pct}%)…`
            : `Đang kiểm tra ${totalRows.toLocaleString("vi-VN")} dòng dữ liệu…`,
        );

        const res = await post(
          "/api/admin/import",
          {
            step: "revalidate",
            fileName: f.name,
            rows: chunk,
            lineOffset: parsed.headerLineOffset + offset,
          },
          { refresh: false },
        );

        if (!res.ok || !res.preview) {
          setFile(null);
          return setFileErr(res.message ?? "Không thể kiểm tra tệp dữ liệu.");
        }
        validatedRows.push(...(res.preview as ImportPreview).rows);
      }

      setPreview(computeClientPreviewSummary(f.name, validatedRows));
    } catch {
      setFile(null);
      setFileErr("Không đọc được tệp. Vui lòng kiểm tra lại định dạng .xlsx hoặc .csv.");
    } finally {
      setImportPhase(null);
      setImportDetail(null);
    }
  };

  // Công bố file theo từng lô an toàn (~350 dòng/lô < 100 KB) lên PostgreSQL
  const handlePublishFile = async () => {
    if (!preview) return;
    const chunks = buildPublishChunks(preview.rows, PUBLISH_CHUNK_SIZE);
    if (chunks.length === 0) return;

    setConfirmPublish(false);
    setImportPhase("publishing");
    const totalValidRows = chunks.reduce((sum, c) => sum + c.length, 0);
    let processedRows = 0;
    let totalCreated = 0;
    let totalUpdated = 0;
    const allUpdatedPrograms: string[] = [];

    try {
      for (let idx = 0; idx < chunks.length; idx++) {
        const chunk = chunks[idx];
        const nextDone = processedRows + chunk.length;
        const pct = Math.round((nextDone / totalValidRows) * 100);
        setImportDetail(
          chunks.length > 1
            ? `Đang lưu lô ${idx + 1}/${chunks.length} (${nextDone.toLocaleString("vi-VN")}/${totalValidRows.toLocaleString("vi-VN")} dòng · ${pct}%)…`
            : `Đang lưu ${totalValidRows.toLocaleString("vi-VN")} dòng vào PostgreSQL…`,
        );

        const res = await post(
          "/api/admin/import",
          {
            step: "publish",
            fileName: preview.fileName,
            rows: chunk,
          },
          { refresh: false },
        );

        if (!res.ok) {
          toast(
            chunks.length > 1 && idx > 0
              ? `Dừng ở lô ${idx + 1}/${chunks.length} (đã lưu ${totalCreated + totalUpdated} ngành trước đó): ${res.message ?? "Lỗi dữ liệu"}`
              : (res.message ?? "Không thể công bố dữ liệu."),
            "error",
          );
          if (totalCreated + totalUpdated > 0) {
            await reloadData();
            refresh();
          }
          return;
        }

        processedRows = nextDone;
        totalCreated += Number(res.created) || 0;
        totalUpdated += Number(res.updated) || 0;
        if (Array.isArray(res.updatedPrograms)) {
          allUpdatedPrograms.push(...(res.updatedPrograms as string[]));
        }
      }

      if (totalUpdated > 0) {
        toast(`ĐÃ CẬP NHẬT: ${totalUpdated} bản ghi khớp ID đã được cập nhật thành công! (Tạo mới: ${totalCreated})`, "info");
        setUpdateNotice({
          type: "update",
          title: "Thông báo cập nhật theo ID từ file",
          message: `Hệ thống đã cập nhật dữ liệu cho ${totalUpdated} bản ghi khớp mã trường + mã xét tuyển, đồng thời tạo mới ${totalCreated} bản ghi.`,
          details: allUpdatedPrograms.slice(0, 200),
        });
      } else {
        toast(`Công bố thành công: ${totalCreated} chương trình mới.`, "success");
        setUpdateNotice({
          type: "create",
          title: "Công bố dữ liệu thành công",
          message: `Đã nạp thành công ${totalCreated} chương trình đào tạo mới vào PostgreSQL.`,
        });
      }

      setFile(null);
      setPreview(null);
      await reloadData();
      refresh();
      setActiveTab("list");
    } finally {
      setImportPhase(null);
      setImportDetail(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Banner Thông báo Cập nhật ngành trùng / Thêm mới ─────────────── */}
      {updateNotice && (
        <div
          className={cn(
            "flex items-start justify-between gap-3 rounded-2xl p-4 shadow-sm border animate-fadeIn",
            updateNotice.type === "update"
              ? "border-amber-300 bg-amber-50 text-amber-950"
              : "border-emerald-300 bg-emerald-50 text-emerald-950",
          )}
        >
          <div className="flex items-start gap-3">
            {updateNotice.type === "update" ? (
              <LuTriangleAlert className="size-5 shrink-0 text-amber-600 mt-0.5" />
            ) : (
              <LuCheck className="size-5 shrink-0 text-emerald-600 mt-0.5" />
            )}
            <div>
              <p className="font-bold text-sm">{updateNotice.title}</p>
              <p className="mt-0.5 text-xs text-slate-700">{updateNotice.message}</p>
              {updateNotice.details && updateNotice.details.length > 0 && (
                <div className="mt-2 rounded-lg border border-amber-200 bg-white/80 p-2.5 text-xs text-slate-800">
                  <span className="font-bold text-amber-900">Chi tiết ngành đã cập nhật ({updateNotice.details.length}):</span>
                  <ul className="mt-1 list-disc list-inside space-y-0.5 max-h-32 overflow-y-auto font-mono text-[11px] text-slate-700">
                    {updateNotice.details.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setUpdateNotice(null)}
            className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-black/5"
            aria-label="Đóng thông báo"
          >
            <LuX className="size-4" />
          </button>
        </div>
      )}

      {/* ── Thống kê tổng quan (Bento KPI Cards) ─────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setFilterStatus("all");
            setActiveTab("list");
          }}
          className={cn(
            "group rounded-2xl border bg-white p-4 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#57D061] hover:shadow-md",
            activeTab === "list" && filterStatus === "all" ? "border-[#073A3B] ring-2 ring-[#073A3B]/10" : "border-slate-200/90",
          )}
        >
          <div className="flex items-center justify-between text-slate-500">
            <span className="text-[11px] font-extrabold tracking-wider uppercase">Tổng CTĐT</span>
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#F3F9FA] text-[#073A3B] transition-colors group-hover:bg-[#E8FAE8] group-hover:text-[#287E29]">
              <LuBookOpen className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#073A3B] tabular-nums sm:text-3xl">{stats.total}</p>
          <p className="mt-1 text-xs text-slate-500">Xem toàn bộ danh sách</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilterStatus("missing_score");
            setActiveTab("list");
          }}
          className={cn(
            "group rounded-2xl border bg-white p-4 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md",
            activeTab === "list" && filterStatus === "missing_score" ? "border-amber-500 ring-2 ring-amber-200" : "border-amber-200/80",
          )}
        >
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-[11px] font-extrabold tracking-wider uppercase">Chờ điểm chuẩn</span>
            <span className="flex size-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <LuCircleAlert className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-amber-700 tabular-nums sm:text-3xl">{stats.missingScore}</p>
          <p className="mt-1 text-xs text-amber-700/80">Cần bổ sung điểm khi có</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilterStatus("missing_tuition");
            setActiveTab("list");
          }}
          className={cn(
            "group rounded-2xl border bg-white p-4 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400 hover:shadow-md",
            activeTab === "list" && filterStatus === "missing_tuition" ? "border-amber-500 ring-2 ring-amber-200" : "border-amber-200/80",
          )}
        >
          <div className="flex items-center justify-between text-amber-700">
            <span className="text-[11px] font-extrabold tracking-wider uppercase">Chờ học phí</span>
            <span className="flex size-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
              <LuCircleAlert className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-amber-700 tabular-nums sm:text-3xl">{stats.missingTuition}</p>
          <p className="mt-1 text-xs text-amber-700/80">Cần bổ sung mức học phí</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilterStatus("complete");
            setActiveTab("list");
          }}
          className={cn(
            "group rounded-2xl border bg-white p-4 text-left shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-[#57D061] hover:shadow-md",
            activeTab === "list" && filterStatus === "complete" ? "border-[#41A336] ring-2 ring-[#C9F7CE]" : "border-emerald-200/80",
          )}
        >
          <div className="flex items-center justify-between text-[#287E29]">
            <span className="text-[11px] font-extrabold tracking-wider uppercase">Đầy đủ dữ liệu</span>
            <span className="flex size-8 items-center justify-center rounded-xl bg-[#E8FAE8] text-[#287E29]">
              <LuCheck className="size-4" />
            </span>
          </div>
          <p className="mt-2 font-mono text-2xl font-extrabold text-[#287E29] tabular-nums sm:text-3xl">{stats.complete}</p>
          <p className="mt-1 text-xs text-[#287E29]/80">Đủ cả điểm &amp; học phí</p>
        </button>
      </div>

      {/* ── Thanh chuyển Tab chức năng (1 icon chuẩn · không trùng lặp) ────── */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Chức năng nhập liệu"
          className="inline-flex flex-wrap gap-1.5 rounded-2xl border border-slate-200/90 bg-slate-100/85 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "quick"}
            onClick={() => setActiveTab("quick")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all",
              activeTab === "quick"
                ? "bg-[#073A3B] text-white shadow-xs"
                : "text-slate-600 hover:bg-white/80 hover:text-[#073A3B]",
            )}
          >
            <LuPlus className="size-4" aria-hidden />
            <span>Nhập nhanh 1 bản ghi</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "import"}
            onClick={() => setActiveTab("import")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all",
              activeTab === "import"
                ? "bg-[#073A3B] text-white shadow-xs"
                : "text-slate-600 hover:bg-white/80 hover:text-[#073A3B]",
            )}
          >
            <LuFileSpreadsheet className="size-4" aria-hidden />
            <span>Nhập file Excel / CSV</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "list"}
            onClick={() => setActiveTab("list")}
            className={cn(
              "inline-flex cursor-pointer items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition-all",
              activeTab === "list"
                ? "bg-[#073A3B] text-white shadow-xs"
                : "text-slate-600 hover:bg-white/80 hover:text-[#073A3B]",
            )}
          >
            <LuFilter className="size-4" aria-hidden />
            <span>Danh sách &amp; Bổ sung</span>
          </button>
        </div>

        <Button
          size="sm"
          variant="danger"
          onClick={() => {
            setClearAllCatalogOpen(true);
            setClearAllConfirmText("");
          }}
          className="gap-1.5"
        >
          <LuTrash2 className="size-4" aria-hidden /> Xoá toàn bộ Trường &amp; Ngành
        </Button>
      </div>

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 1: NHẬP NHANH 1 BẢN GHI                                          */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === "quick" && (
        <Panel className="p-6">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Nhập liệu tích hợp: Trường · Cơ sở · Ngành · Điểm · Học phí
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Linh hoạt tối đa: Thông tin nào chưa có (ví dụ điểm chuẩn hoặc học phí) vẫn cho lưu, hệ thống sẽ đánh dấu để bạn sửa bổ sung sau.
              </p>
            </div>
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800"
            >
              Làm mới form
            </button>
          </div>

          <form onSubmit={handleSaveForm} className="space-y-6">
            {/* 1. Phần Trường & Cơ sở */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <LuLandmark className="size-4 text-primary-600" /> 1. Thông tin Trường &amp; Cơ sở đào tạo
                </span>
              </div>

              {!isNewSchoolMode ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Chọn trường có sẵn <span className="text-danger-600">*</span>
                    </label>
                    <select
                      className={selectCls}
                      value={form.schoolCode}
                      onChange={(e) => {
                        const code = e.target.value;
                        const s = schools.find((x) => x.code === code);
                        setForm((prev) => ({
                          ...prev,
                          schoolCode: code,
                          schoolName: s ? s.name : "",
                          city: s ? s.city : prev.city,
                          campus: s?.campuses?.[0] || "",
                        }));
                      }}
                    >
                      <option value="">-- Chọn trường đại học / cao đẳng --</option>
                      {schools.map((s) => (
                        <option key={s.id} value={s.code}>
                          {s.code} – {s.name} ({s.city})
                        </option>
                      ))}
                    </select>
                    {formErrors.schoolCode && (
                      <p className="mt-1 text-xs text-danger-600">{formErrors.schoolCode}</p>
                    )}
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Cơ sở đào tạo (hoặc địa chỉ phân hiệu)
                    </label>
                    <input
                      type="text"
                      className={inputCls}
                      placeholder="VD: Cơ sở 1 Đại Cồ Việt, Phân hiệu Gia Lai..."
                      value={form.campus}
                      onChange={(e) => setForm((prev) => ({ ...prev, campus: e.target.value }))}
                    />
                    <p className="mt-1 text-[11px] text-slate-400">Để trống sẽ tự động lấy cơ sở chính hoặc tỉnh thành của trường.</p>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">
                      Mã trường mới <span className="text-danger-600">*</span>
                    </label>
                    <input
                      type="text"
                      className={inputCls}
                      placeholder="VD: BKA, NEU, FPT..."
                      value={form.schoolCode}
                      onChange={(e) => setForm((prev) => ({ ...prev, schoolCode: e.target.value.toUpperCase() }))}
                    />
                    {formErrors.schoolCode && (
                      <p className="mt-1 text-xs text-danger-600">{formErrors.schoolCode}</p>
                    )}
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Tên trường đầy đủ</label>
                    <input
                      type="text"
                      className={inputCls}
                      placeholder="VD: Trường Đại học FPT"
                      value={form.schoolName}
                      onChange={(e) => setForm((prev) => ({ ...prev, schoolName: e.target.value }))}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-bold text-slate-700">Tỉnh / Thành phố chính</label>
                    <select
                      className={selectCls}
                      value={form.city}
                      onChange={(e) => setForm((prev) => ({ ...prev, city: e.target.value }))}
                    >
                      {PROVINCES.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}
            </div>

            {/* 2. Phần Ngành & Mã xét tuyển */}
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">
              <span className="mb-4 flex items-center gap-2 text-sm font-bold text-slate-900">
                <LuBookOpen className="size-4 text-primary-600" /> 2. Thông tin Ngành & Chương trình đào tạo
              </span>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Tên ngành / Chương trình đào tạo <span className="text-danger-600">*</span>
                  </label>
                  <input
                    type="text"
                    className={inputCls}
                    placeholder="VD: Công nghệ thông tin, Khoa học dữ liệu, Marketing..."
                    value={form.majorName}
                    onChange={(e) => setForm((prev) => ({ ...prev, majorName: e.target.value }))}
                  />
                  {formErrors.majorName && (
                    <p className="mt-1 text-xs text-danger-600">{formErrors.majorName}</p>
                  )}
                  <p className="mt-1 text-[11px] text-slate-400">Nếu ngành chưa có trong hệ thống, Trovio sẽ tự động tạo ngành mới.</p>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Mã xét tuyển / Mã ngành
                  </label>
                  <input
                    type="text"
                    className={inputCls}
                    placeholder="VD: IT1, 7480201..."
                    value={form.admissionCode}
                    onChange={(e) => setForm((prev) => ({ ...prev, admissionCode: e.target.value.toUpperCase() }))}
                  />
                  {(formErrors.admissionCode || formErrors.majorCode) && (
                    <p className="mt-1 text-xs text-danger-600">{formErrors.admissionCode || formErrors.majorCode}</p>
                  )}
                  <p className="mt-1 text-[11px] text-slate-400">Nhập mã xét tuyển do trường công bố; có thể dùng mã ngành 7 số nếu trường dùng mã này để xét tuyển.</p>
                </div>
              </div>

              {/* Báo trùng ngành của trường nếu phát hiện */}
              {duplicateMajor && !form.id && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 shadow-sm">
                  <LuTriangleAlert className="size-5 shrink-0 text-amber-600 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-amber-900">
                      BÁO TRÙNG NGÀNH: Trường {duplicateMajor.schoolName || duplicateMajor.schoolCode} đã có ngành "{duplicateMajor.majorName}"!
                    </p>
                    <p className="text-amber-800">
                      • Mã xét tuyển hiện tại: <span className="font-mono font-bold text-amber-950">{duplicateMajor.admissionCode}</span>
                      {" · "}
                      • Điểm chuẩn hiện tại: <span className="font-bold text-amber-950">{duplicateMajor.latestScore != null ? duplicateMajor.latestScore : "Chưa có"}</span>
                      {" · "}
                      • Cơ sở: <span>{duplicateMajor.campus || duplicateMajor.schoolCity}</span>
                    </p>
                    <p className="flex items-start gap-1.5 font-medium text-amber-800/90">
                      <LuArrowRight className="mt-0.5 size-3.5 shrink-0 text-amber-700" aria-hidden />
                      <span>
                        <strong>Cơ chế cập nhật:</strong> Khi bạn bấm <strong>Cập nhật ngành trùng này</strong>, hệ thống sẽ <strong>tự động CẬP NHẬT</strong> điểm chuẩn ({form.score.trim() || "giữ nguyên"}) và các thông tin mới cho ngành này, đồng thời hiện thông báo xác nhận cập nhật thành công (không tạo bản ghi dư thừa).
                      </span>
                    </p>
                  </div>
                </div>
              )}

              {/* Thông báo chuyên ngành hẹp nếu dùng chung mã ngành */}
              {subMajorInfo && !duplicateMajor && !form.id && (
                <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-sky-300 bg-sky-50 p-3.5 text-xs text-sky-950 shadow-sm">
                  <LuInfo className="size-5 shrink-0 text-sky-600 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold text-sky-900">
                      CHUYÊN NGÀNH HẸP: Trường đã có ngành "{subMajorInfo.majorName}" (Mã: {subMajorInfo.admissionCode})!
                    </p>
                    <p className="text-sky-800">
                      Hệ thống tự động liên kết chuyên ngành <strong>"{form.majorName}"</strong> với mã ngành chung và đánh số phân biệt mã xét tuyển (hợp lệ cho trùng mã).
                    </p>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Phần Điểm chuẩn & Học phí */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/30 p-4 sm:p-5">
              <div className="mb-3 flex items-center justify-between">
                <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                  <LuSparkles className="size-4 text-amber-600" /> 3. Điểm chuẩn & Học phí chuẩn (Tùy chọn)
                </span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  Chưa có thông tin vẫn cho lưu
                </span>
              </div>
              <p className="mb-4 text-xs text-slate-500">
                Nếu trường chưa công bố điểm hoặc chưa có đề án học phí, bạn có thể để trống. Sau này khi có thông tin, bạn chỉ cần lọc ra và điền bổ sung.
              </p>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Điểm chuẩn (Thang 30)
                  </label>
                  <input
                    type="text"
                    className={inputCls}
                    placeholder="VD: 27.5 (Để trống nếu chưa có)"
                    value={form.score}
                    onChange={(e) => setForm((prev) => ({ ...prev, score: e.target.value }))}
                  />
                  {formErrors.score && <p className="mt-1 text-xs text-danger-600">{formErrors.score}</p>}
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Học phí tối thiểu (Tr/năm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    className={inputCls}
                    placeholder="VD: 25"
                    value={form.tuitionMin}
                    onChange={(e) => setForm((prev) => ({ ...prev, tuitionMin: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Học phí tối đa (Tr/năm)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    className={inputCls}
                    placeholder="VD: 35"
                    value={form.tuitionMax}
                    onChange={(e) => setForm((prev) => ({ ...prev, tuitionMax: e.target.value }))}
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Tổ hợp xét tuyển
                  </label>
                  <input
                    type="text"
                    className={inputCls}
                    placeholder="VD: A00 A01 D01"
                    value={form.combos}
                    onChange={(e) => setForm((prev) => ({ ...prev, combos: e.target.value.toUpperCase() }))}
                  />
                </div>
              </div>
            </div>

            {/* Nút submit */}
            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              <Button type="button" variant="outline" onClick={resetForm}>
                Hủy bỏ
              </Button>
              <Button type="submit" disabled={busy} className="px-6 py-2.5 font-bold">
                {busy
                  ? "Đang lưu..."
                  : duplicateMajor && !form.id
                    ? "Cập nhật ngành trùng này ✓"
                    : "Lưu dữ liệu vào hệ thống ✓"}
              </Button>
            </div>
          </form>
        </Panel>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 2: NHẬP DANH SÁCH EXCEL / CSV                                    */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === "import" && (
        <div className="space-y-6">
          <Panel className="p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Nhập danh sách từ Excel (.xlsx) hoặc CSV</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Tương thích trực tiếp với bộ file cào dữ liệu toàn quốc 4 miền (<code className="font-semibold text-slate-700">Tat_Ca_Data_4_Mien</code> / <code className="font-semibold text-slate-700">Mien_Bac..Mien_Nam</code>). Tự động nhận diện Trường, Ngành, Tổ hợp, Phương thức &amp; Điểm chuẩn.
                </p>
              </div>
              <a
                href="/api/admin/import?format=xlsx"
                className="inline-flex items-center gap-1.5 rounded-xl border border-primary-200 bg-primary-50 px-3.5 py-2 text-xs font-bold text-primary-800 shadow-2xs transition hover:bg-primary-100"
              >
                <LuFileSpreadsheet className="size-4" />
                Tải file Excel mẫu (.xlsx)
              </a>
            </div>

            {/* Hướng dẫn cấu trúc chuẩn giống file cào dữ liệu 4 miền */}
            <div className="mt-4 rounded-xl border border-primary-200 bg-primary-50/60 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-primary-900">
                  Cấu trúc cột chuẩn (tương thích 100% file cào dữ liệu 4 miền):
                </span>
                <span className="rounded-full bg-primary-100 px-2.5 py-0.5 text-[11px] font-semibold text-primary-800">
                  Tự động đọc sheet Tat_Ca_Data_4_Mien · tới 60.000 dòng
                </span>
              </div>
              <div className="mt-3 overflow-x-auto rounded-lg border border-primary-200 bg-white shadow-sm">
                <table className="min-w-[2100px] text-left text-xs">
                  <thead className="bg-primary-100/70 text-primary-900 font-bold">
                    <tr>
                      {BULK_IMPORT_COLUMNS.map((column) => (
                        <th key={column.key} className="whitespace-nowrap px-3 py-2">
                          {column.label}{column.required ? " *" : ""}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {BULK_IMPORT_EXAMPLES.map((example, index) => (
                      <tr key={index}>
                        {BULK_IMPORT_COLUMNS.map((column) => (
                          <td
                            key={column.key}
                            className={cn(
                              "max-w-64 whitespace-normal break-words px-3 py-1.5",
                              (column.key === "ma_xet_tuyen" || column.key === "ma_truong") && "font-mono font-bold text-primary-700",
                              !example[column.key] && "italic text-slate-400",
                            )}
                          >
                            {example[column.key] || "để trống"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <ul className="mt-2.5 space-y-1 text-xs text-slate-600">
                <li>• <strong>Đọc thẳng file cào dữ liệu:</strong> Tự động ưu tiên sheet <code className="font-semibold">Tat_Ca_Data_4_Mien</code> (không bị nhân đôi với các sheet vùng miền con) và chuẩn hóa cả 63 tỉnh cũ / 34 tỉnh mới.</li>
                <li>• <strong>Trường, Ngành &amp; Tổ hợp mới:</strong> Tự động khởi tạo đầy đủ trường (Công lập / Ngoài công lập / Quốc tế, Đại học / Cao đẳng, Website), ngành đào tạo và toàn bộ mã tổ hợp xét tuyển vào PostgreSQL.</li>
                <li>• <strong>Đa phương thức &amp; Thang điểm:</strong> Hỗ trợ Điểm thi THPT, Học bạ, ĐGNL V-ACT (1200), HSA (150), ĐGTD TSA (100), V-SAT, Chứng chỉ quốc tế, Xét tuyển kết hợp và các ngành mới chưa có điểm chuẩn.</li>
              </ul>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!importPhase) setDrag(true);
              }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDrag(false);
                if (!importPhase) pickFile(e.dataTransfer.files[0]);
              }}
              className={cn(
                "relative mt-4 flex min-h-64 flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed px-6 py-9 text-center transition",
                importPhase
                  ? "border-primary-400 bg-gradient-to-br from-white via-primary-50/70 to-cyan-50/70 shadow-[inset_0_0_40px_rgba(99,102,241,0.06)]"
                  : drag
                    ? "border-primary-600 bg-primary-50"
                    : "border-primary-300 bg-primary-50/30",
              )}
            >
              <input
                id="file-upload"
                type="file"
                accept=".csv,.xlsx,.tsv,.txt,text/csv,text/tab-separated-values,text/plain,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                className="sr-only"
                disabled={Boolean(importPhase) || busy}
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  e.target.value = "";
                  void pickFile(chosen);
                }}
              />
              {importPhase ? (
                <ImportProgress phase={importPhase} detail={importDetail} />
              ) : (
                <>
                  <span className="flex size-12 items-center justify-center rounded-full bg-primary-100 text-primary-600">
                    <LuCloudUpload className="size-6" />
                  </span>
                  <p className="mt-3 text-base font-bold text-slate-900">Kéo thả tệp Excel/CSV vào đây hoặc bấm để chọn</p>
                  <p className="mt-1 text-xs text-slate-500">Hỗ trợ .xlsx, .csv, .tsv (tối đa 60.000 dòng · tới 50 MB, tự động chia lô tốc độ cao)</p>
                  <div className="mt-4 flex flex-wrap justify-center gap-3">
                    <Button size="sm" onClick={() => document.getElementById("file-upload")?.click()} disabled={busy}>
                      Chọn file từ máy
                    </Button>
                  </div>
                </>
              )}
            </div>

            {fileErr && (
              <p className="mt-3 flex items-center gap-2 rounded-xl bg-danger-50 px-4 py-2.5 text-sm text-danger-700">
                <LuTriangleAlert className="size-4 shrink-0" /> {fileErr}
              </p>
            )}

            {file && (
              <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                <div className="flex items-center gap-3">
                  <LuFileSpreadsheet className="size-6 text-success-700" />
                  <div>
                    <p className="text-sm font-bold text-slate-900">{file.name}</p>
                    <p className="text-xs text-slate-500">{fileSize(file.size)}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFile(null);
                    setPreview(null);
                  }}
                  className="text-xs font-bold text-danger-600 hover:underline"
                >
                  Xóa file
                </button>
              </div>
            )}
          </Panel>

          {preview && (
            <Panel className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-base font-bold text-slate-900">Kết quả xem trước ({preview.summary.total} dòng)</h3>
                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-emerald-800">
                    <LuCheck className="size-3.5" aria-hidden /> {preview.summary.valid} dòng hợp lệ
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-md bg-success-50 px-2.5 py-1 text-success-700 border border-success-200">
                    <LuSparkles className="size-3.5" aria-hidden /> {preview.summary.create} ngành mới
                  </span>
                  {preview.summary.update > 0 && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-amber-100 px-2.5 py-1 text-amber-900 border border-amber-300">
                      <LuTriangleAlert className="size-3.5" aria-hidden /> {preview.summary.update} bản ghi khớp ID (sẽ cập nhật)
                    </span>
                  )}
                  {preview.summary.warnings > 0 && (
                    <span className="rounded-md bg-amber-50 px-2.5 py-1 text-amber-700 border border-amber-200">
                      {preview.summary.warnings} ngành chờ bổ sung
                    </span>
                  )}
                  {preview.summary.skipped > 0 && (
                    <span className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-slate-700">
                      {preview.summary.skipped} dòng trùng đã bỏ qua
                    </span>
                  )}
                  {preview.summary.errors > 0 && (
                    <span className="rounded-md bg-danger-50 px-2.5 py-1 text-danger-700 border border-danger-200">
                      {preview.summary.errors} lỗi cần sửa ✗
                    </span>
                  )}
                </div>
              </div>

              {(preview.summary.create > 0 || preview.summary.update > 0) && preview.summary.valid > preview.summary.create + preview.summary.update && (
                <div className="mt-4 rounded-xl border border-primary-200 bg-primary-50 px-4 py-3 text-sm text-primary-800">
                  <strong>{preview.summary.valid} dòng hợp lệ</strong> sẽ được gom theo trường và ID thành <strong>{preview.summary.create + preview.summary.update} ngành</strong>. Một ngành có thể giữ nhiều dòng khi các phương thức xét tuyển khác nhau.
                </div>
              )}

              {preview.summary.errors > 0 && (
                <div className="mt-4 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-800">
                  <p className="font-bold">Dấu X là dòng có dữ liệu không hợp lệ và cần sửa.</p>
                  <ul className="mt-2 space-y-1 text-xs">
                    {preview.rows.filter((row) => row.errors.length > 0).slice(0, 5).map((row) => (
                      <li key={row.line}>Dòng {row.line}: {row.errors.map((error) => error.message).join("; ")}</li>
                    ))}
                  </ul>
                </div>
              )}

              {preview.summary.skipped > 0 && (
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
                  Đã tự bỏ qua <strong>{preview.summary.skipped}</strong> dòng trùng đúng bộ ba <code className="font-bold">ma_truong + ma_xet_tuyen + phuong_thuc</code>. Khác trường hoặc khác phương thức vẫn được nhập bình thường.
                </div>
              )}

              <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-[2300px] table-fixed text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500">
                    <tr>
                      <th className={th}>Dòng</th>
                      {BULK_IMPORT_COLUMNS.map((column) => (
                        <th key={column.key} className={th}>{column.label}{column.required ? " *" : ""}</th>
                      ))}
                      <th className={th}>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {preview.rows.slice(0, 50).map((r, i) => {
                      const hasErr = r.errors.length > 0;
                      const isSkipped = !hasErr && r.action === null;
                      const isDupUpdate = r.action === "update";
                      return (
                        <tr
                          key={i}
                          className={cn(
                            hasErr
                              ? "bg-danger-50/40"
                              : isSkipped
                                ? "bg-slate-50/80 text-slate-500"
                              : isDupUpdate
                                ? "bg-amber-50/40 hover:bg-amber-50/70"
                                : "hover:bg-slate-50",
                          )}
                        >
                          <td className={td}>{r.line}</td>
                          {BULK_IMPORT_COLUMNS.map((column) => (
                            <td
                              key={column.key}
                              className={cn(
                                td,
                                "max-w-64 align-top whitespace-normal break-words",
                                column.key === "ma_xet_tuyen" && "font-mono font-bold text-primary-700",
                                !r.data[column.key] && "italic text-slate-400",
                              )}
                              title={r.data[column.key] || undefined}
                            >
                              <span className="block max-h-16 overflow-hidden">{r.data[column.key] || "—"}</span>
                            </td>
                          ))}
                          <td className={`${td} min-w-72`}>
                            {hasErr ? (
                              <span className="font-semibold text-danger-700">{r.errors.map((e) => e.message).join(", ")}</span>
                            ) : isSkipped ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                                  Bỏ qua dòng trùng
                                </span>
                                <span className="block text-[10px] text-slate-500">{r.warnings.find((warning) => warning.field === "row")?.message}</span>
                              </div>
                            ) : isDupUpdate ? (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900 border border-amber-300">
                                  <LuTriangleAlert className="size-3 text-amber-600" /> Khớp ID (sẽ cập nhật)
                                </span>
                                <span className="block text-[10px] text-amber-700">
                                  Ô có dữ liệu sẽ cập nhật, ô trống được giữ nguyên
                                </span>
                              </div>
                            ) : (
                              <div className="space-y-0.5">
                                <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-bold text-emerald-900 border border-emerald-300">
                                  <LuPlus className="size-3 text-emerald-600" /> Ngành mới
                                </span>
                                <span className="block text-[10px] text-emerald-700">
                                  Sẵn sàng tạo mới
                                </span>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <div className="mt-5 flex justify-end gap-3">
                <Button variant="outline" onClick={() => setPreview(null)}>
                  Hủy bỏ
                </Button>
                <Button
                  onClick={() => setConfirmPublish(true)}
                  disabled={preview.summary.valid === 0}
                  className="font-bold"
                >
                  Xác nhận công bố ({preview.summary.valid} dòng) ✓
                </Button>
              </div>
            </Panel>
          )}

          {/* Dialog xác nhận publish */}
          <Dialog
            open={confirmPublish}
            onClose={() => setConfirmPublish(false)}
            title="Xác nhận lưu & nạp dữ liệu vào hệ thống"
            subtitle="Hệ thống đã kiểm tra và phân loại bản ghi mới / bản ghi khớp ID."
            footer={
              <>
                <Button variant="outline" onClick={() => setConfirmPublish(false)}>
                  Quay lại
                </Button>
                <Button onClick={handlePublishFile} disabled={busy} className="font-bold">
                  {busy ? "Đang xử lý..." : "Đồng ý nạp & cập nhật"}
                </Button>
              </>
            }
          >
            {preview && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                    <span className="inline-flex items-center gap-1.5 font-bold text-emerald-800">
                      <LuSparkles className="size-3.5" aria-hidden /> Ngành hoàn toàn mới:
                    </span>
                    <p className="mt-1 text-2xl font-bold text-emerald-900">{preview.summary.create}</p>
                    <p className="text-emerald-700">Sẽ tạo mới chương trình đào tạo.</p>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
                    <span className="inline-flex items-center gap-1.5 font-bold text-amber-800">
                      <LuTriangleAlert className="size-3.5" aria-hidden /> Bản ghi khớp ID:
                    </span>
                    <p className="mt-1 text-2xl font-bold text-amber-900">{preview.summary.update}</p>
                    <p className="text-amber-700">Sẽ cập nhật điểm chuẩn & thông tin.</p>
                  </div>
                </div>
                {preview.summary.update > 0 && (
                  <div className="rounded-xl border border-amber-300 bg-amber-50/80 p-3 text-xs text-amber-900">
                    <p className="font-bold flex items-center gap-1.5">
                      <LuTriangleAlert className="size-4 text-amber-600 shrink-0" />
                      Thông báo cập nhật theo ID:
                    </p>
                    <p className="mt-1">
                      Phát hiện <strong>{preview.summary.update}</strong> bản ghi trùng khóa mã trường + mã xét tuyển. Khi bạn đồng ý, hệ thống chỉ cập nhật các ô có dữ liệu và giữ nguyên các ô đang để trống.
                    </p>
                  </div>
                )}
              </div>
            )}
          </Dialog>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────────── */}
      {/* TAB 3: DANH SÁCH TỔNG HỢP & SỬA TRỰC TIẾP                           */}
      {/* ─────────────────────────────────────────────────────────────────── */}
      {activeTab === "list" && (
        <Panel className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Danh sách Chương trình & Trạng thái dữ liệu</h2>
              <p className="mt-1 text-xs text-slate-500">
                Bạn có thể sửa nhanh điểm và học phí trực tiếp bằng cách gõ vào ô và bấm Enter.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="danger"
                onClick={() => {
                  setClearAllCatalogOpen(true);
                  setClearAllConfirmText("");
                }}
                className="gap-1.5"
              >
                <LuTrash2 className="size-4" /> Xoá toàn bộ Trường &amp; Ngành
              </Button>
              <Button size="sm" onClick={() => setActiveTab("quick")} className="gap-1.5">
                <LuPlus className="size-4" /> Thêm bản ghi mới
              </Button>
            </div>
          </div>

          {/* Bộ lọc và tìm kiếm */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFilterStatus("all")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-bold transition",
                  filterStatus === "all" ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200",
                )}
              >
                Tất cả ({rows.length})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("missing_score")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-bold transition",
                  filterStatus === "missing_score" ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-700 hover:bg-amber-100",
                )}
              >
                Chờ điểm chuẩn ({stats.missingScore})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("missing_tuition")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-bold transition",
                  filterStatus === "missing_tuition" ? "bg-amber-600 text-white" : "bg-amber-50 text-amber-700 hover:bg-amber-100",
                )}
              >
                Chờ học phí ({stats.missingTuition})
              </button>
              <button
                type="button"
                onClick={() => setFilterStatus("complete")}
                className={cn(
                  "rounded-lg px-3 py-1.5 text-xs font-bold transition",
                  filterStatus === "complete" ? "bg-emerald-600 text-white" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100",
                )}
              >
                Đầy đủ ({stats.complete})
              </button>
            </div>

            <div className="relative w-full sm:w-64">
              <LuSearch className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                placeholder="Tìm mã trường, ngành..."
                className={cn(inputCls, "pl-9 text-xs")}
                value={searchQ}
                onChange={(e) => (setSearchQ(e.target.value), setPage(1))}
              />
            </div>
          </div>

          {/* Bảng danh sách */}
          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className={th}>Trường & Cơ sở</th>
                  <th className={th}>Ngành & Mã xét tuyển</th>
                  <th className={th}>Điểm chuẩn (Thang 30)</th>
                  <th className={th}>Học phí (Tr/năm)</th>
                  <th className={th}>Tổ hợp</th>
                  <th className={th}>Trạng thái</th>
                  <th className={`${th} text-right`}>Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paged.slice.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500">
                      Không tìm thấy bản ghi nào phù hợp.
                    </td>
                  </tr>
                ) : (
                  paged.slice.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50">
                      <td className={td}>
                        <div className="font-bold text-slate-900">{r.schoolCode}</div>
                        <div className="truncate text-[11px] text-slate-500 max-w-[200px]" title={r.schoolName}>
                          {r.schoolName}
                        </div>
                        {r.campus && r.campus !== "—" && (
                          <div className="inline-flex items-center gap-1 text-[10px] text-primary-600">
                            <LuMapPin className="size-3 shrink-0" aria-hidden />
                            <span>{r.campus}</span>
                          </div>
                        )}
                      </td>
                      <td className={td}>
                        <div className="font-semibold text-slate-800">{r.majorName}</div>
                        <div className="text-[11px] text-slate-400">Mã XT: {r.admissionCode}</div>
                      </td>
                      <td className={td}>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            defaultValue={r.latestScore != null ? String(r.latestScore) : ""}
                            placeholder="Chưa có"
                            onBlur={(e) => {
                              if (e.target.value !== (r.latestScore != null ? String(r.latestScore) : "")) {
                                handleQuickInPlaceSave(r.id, "score", e.target.value);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                            }}
                            className={cn(
                              "w-20 rounded border px-2 py-1 text-center font-bold text-xs focus:ring-1 focus:ring-primary-500",
                              r.latestScore != null
                                ? "border-slate-300 bg-white text-slate-900"
                                : "border-amber-300 bg-amber-50 text-amber-700",
                            )}
                          />
                          {r.missingScore && (
                            <span className="text-[10px] text-amber-600 font-semibold">Chờ điểm</span>
                          )}
                        </div>
                      </td>
                      <td className={td}>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.5"
                            defaultValue={r.tuitionMin > 0 ? String(r.tuitionMin) : ""}
                            placeholder="0"
                            onBlur={(e) => {
                              if (e.target.value !== (r.tuitionMin > 0 ? String(r.tuitionMin) : "")) {
                                handleQuickInPlaceSave(r.id, "tuition", e.target.value);
                              }
                            }}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                            }}
                            className={cn(
                              "w-20 rounded border px-2 py-1 text-center font-semibold text-xs focus:ring-1 focus:ring-primary-500",
                              r.tuitionMin > 0
                                ? "border-slate-300 bg-white text-slate-900"
                                : "border-amber-300 bg-amber-50 text-amber-700",
                            )}
                          />
                          <span className="text-[11px] text-slate-500">tr</span>
                        </div>
                      </td>
                      <td className={td}>
                        <div className="flex flex-wrap gap-1">
                          {r.combos.map((c) => (
                            <span key={c} className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                              {c}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className={td}>
                        {r.isComplete ? (
                          <Badge tone="success">Đầy đủ ✓</Badge>
                        ) : (
                          <Badge tone="accent">Chờ bổ sung</Badge>
                        )}
                      </td>
                      <td className={`${td} text-right whitespace-nowrap`}>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditDrawer(r)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <LuPencil className="size-3" /> Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => setRemovingRow(r)}
                            className="inline-flex items-center gap-1 rounded-lg border border-danger-200 bg-danger-50/50 px-2.5 py-1 text-xs font-semibold text-danger-700 hover:bg-danger-100"
                          >
                            <LuTrash2 className="size-3" /> Xoá
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-between">
            <Pager
              page={page}
              pageCount={paged.pageCount}
              onChange={setPage}
              total={filteredRows.length}
              from={paged.from}
              to={paged.to}
              unit="chương trình"
            />
          </div>
        </Panel>
      )}

      {/* ── Drawer chỉnh sửa chi tiết ────────────────────────────────────── */}
      <Dialog
        open={!!removingRow}
        onClose={() => setRemovingRow(null)}
        title="Xoá bản ghi chương trình này?"
        subtitle={removingRow ? `${removingRow.majorName} — ${removingRow.schoolName}` : undefined}
        footer={
          <>
            <Button variant="outline" onClick={() => setRemovingRow(null)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={busy}
              onClick={async () => {
                if (!removingRow) return;
                const res = await post(
                  "/api/admin/catalog",
                  { entity: "program", action: "delete", id: removingRow.id },
                  { success: "Đã xoá bản ghi.", refresh: false },
                );
                if (res.ok) {
                  setRows((prev) => prev.filter((item) => item.id !== removingRow.id));
                  setRemovingRow(null);
                }
              }}
            >
              Xoá hẳn
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Chương trình <strong>{removingRow?.majorName}</strong> ({removingRow?.admissionCode}) tại{" "}
          <strong>{removingRow?.schoolName}</strong> sẽ bị xoá vĩnh viễn.
        </p>
      </Dialog>

      <Dialog
        open={clearAllCatalogOpen}
        onClose={() => setClearAllCatalogOpen(false)}
        title="Xoá toàn bộ dữ liệu Trường, Ngành & Chương trình?"
        subtitle="Làm sạch hoàn toàn danh mục tuyển sinh hiện tại để nhập lại từ đầu"
        footer={
          <>
            <Button variant="outline" onClick={() => setClearAllCatalogOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              disabled={busy || clearAllConfirmText.trim().toUpperCase() !== "XOA"}
              onClick={async () => {
                const res = await post(
                  "/api/admin/catalog",
                  { entity: "catalog", action: "clear-all", scope: "all", confirm: clearAllConfirmText },
                  { success: "Đã xoá sạch toàn bộ dữ liệu Trường, Ngành và Chương trình." },
                );
                if (res.ok) {
                  setRows([]);
                  setClearAllCatalogOpen(false);
                }
              }}
            >
              Xoá sạch toàn bộ
            </Button>
          </>
        }
      >
        <p className="text-sm text-slate-600">
          Thao tác này sẽ xoá sạch toàn bộ <strong>Trường đại học</strong>, <strong>Ngành đào tạo</strong>,{" "}
          <strong>Chương trình xét tuyển</strong> và <strong>Điểm chuẩn</strong> hiện có để bạn tải lên hoặc nhập mới từ
          đầu (vẫn giữ nguyên tài khoản người dùng, lịch sử ủng hộ và 923 nghề trắc nghiệm O*NET).
        </p>
        <label htmlFor="unified-clear-all-confirm" className="mt-4 block text-sm font-semibold text-slate-700">
          Nhập chữ <span className="font-mono font-extrabold text-danger-700">XOA</span> để xác nhận
        </label>
        <input
          id="unified-clear-all-confirm"
          value={clearAllConfirmText}
          onChange={(e) => setClearAllConfirmText(e.target.value)}
          placeholder="Gõ XOA"
          autoComplete="off"
          className={`${inputCls} mt-1.5 uppercase`}
        />
      </Dialog>

      <Drawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title="Chỉnh sửa thông tin chương trình"
        subtitle={`Mã: ${form.admissionCode || "—"} · Trường: ${form.schoolCode}`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>
              Hủy
            </Button>
            <Button onClick={handleSaveForm} disabled={busy} className="font-bold">
              {busy ? "Đang lưu..." : "Cập nhật thay đổi ✓"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div>
            <label className="mb-1 block font-bold text-slate-700">Tên ngành / chương trình</label>
            <input
              type="text"
              className={inputCls}
              value={form.majorName}
              onChange={(e) => setForm((prev) => ({ ...prev, majorName: e.target.value }))}
            />
          </div>
          <div>
            <label className="mb-1 block font-bold text-slate-700">Cơ sở đào tạo (hoặc địa chỉ phân hiệu)</label>
            <input
              type="text"
              className={inputCls}
              value={form.campus}
              onChange={(e) => setForm((prev) => ({ ...prev, campus: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Điểm chuẩn (Thang 30)</label>
              <input
                type="text"
                placeholder="Để trống nếu chưa có"
                className={inputCls}
                value={form.score}
                onChange={(e) => setForm((prev) => ({ ...prev, score: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Tổ hợp môn</label>
              <input
                type="text"
                placeholder="A00 A01..."
                className={inputCls}
                value={form.combos}
                onChange={(e) => setForm((prev) => ({ ...prev, combos: e.target.value.toUpperCase() }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block font-bold text-slate-700">Học phí tối thiểu (Tr/năm)</label>
              <input
                type="number"
                step="0.5"
                placeholder="0"
                className={inputCls}
                value={form.tuitionMin}
                onChange={(e) => setForm((prev) => ({ ...prev, tuitionMin: e.target.value }))}
              />
            </div>
            <div>
              <label className="mb-1 block font-bold text-slate-700">Học phí tối đa (Tr/năm)</label>
              <input
                type="number"
                step="0.5"
                placeholder="0"
                className={inputCls}
                value={form.tuitionMax}
                onChange={(e) => setForm((prev) => ({ ...prev, tuitionMax: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-bold text-slate-700">Chỉ tiêu</label>
            <input
              type="number"
              placeholder="100"
              className={inputCls}
              value={form.quota}
              onChange={(e) => setForm((prev) => ({ ...prev, quota: e.target.value }))}
            />
          </div>
        </div>
      </Drawer>
    </div>
  );
}
