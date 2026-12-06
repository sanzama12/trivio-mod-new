"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Major } from "@/domain/types";
import type {
  MajorComparisonAiInsight,
  MajorComparisonReport,
} from "@/domain/major-comparison";
import { MAX_MAJOR_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useLoginGate } from "@/components/auth/login-gate";
import { useToast } from "@/components/ui/toast";
import { scoreMajorSearchMatch } from "@/lib/major-compare-utils";
import { serializeRiasecScoresParam } from "@/services/comparison-quiz-fit";
import { trackUsage } from "@/lib/track";

export interface UseMajorCompareOptions {
  initialMajors?: Major[];
}

export type MajorPickerMode =
  | { kind: "add" }
  | { kind: "replace"; targetMajorId: string; targetMajorName: string }
  | null;

export function useMajorCompare({ initialMajors = [] }: UseMajorCompareOptions = {}) {
  const {
    majorCompare,
    toggleMajorCompare,
    replaceMajorCompare,
    reorderMajorCompare,
    setMajorCompare,
    clearMajorCompare,
    savedMajorComparisons,
    saveMajorComparison,
    deleteSavedMajorComparison,
    isInterestedMajor,
    toggleInterestedMajor,
    riasec,
    user,
    hydrated,
  } = useTrovio();

  const riasecParam = useMemo(() => serializeRiasecScoresParam(riasec), [riasec]);

  const searchParams = useSearchParams();
  const { requireLogin } = useLoginGate();
  const toast = useToast();

  const [report, setReport] = useState<MajorComparisonReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [aiInsight, setAiInsight] = useState<MajorComparisonAiInsight | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiTick, setAiTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchGroupId, setSearchGroupId] = useState<string>("all");
  const [pickerMode, setPickerMode] = useState<MajorPickerMode>(null);

  const urlSyncedRef = useRef(false);
  const reportReqSeq = useRef(0);
  const aiReqSeq = useRef(0);

  const majorMap = useMemo(() => new Map(initialMajors.map((m) => [m.id, m])), [initialMajors]);
  const majorBySlug = useMemo(() => new Map(initialMajors.map((m) => [m.slug, m])), [initialMajors]);
  const majorByCode = useMemo(
    () => new Map(initialMajors.filter((m) => m.code).map((m) => [m.code.trim(), m])),
    [initialMajors],
  );

  // 1. Khởi tạo từ URL ?majors=... (hoặc ?ids=... khi chia sẻ liên kết)
  useEffect(() => {
    if (!hydrated || urlSyncedRef.current) return;
    urlSyncedRef.current = true;

    const rawUrlParam = searchParams.get("majors") || searchParams.get("ids") || "";
    if (!rawUrlParam.trim()) return;

    const tokens = rawUrlParam
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, MAX_MAJOR_COMPARE);
    if (tokens.length === 0) return;

    const resolved = tokens.map((token) => {
      const found = majorMap.get(token) ?? majorBySlug.get(token) ?? majorByCode.get(token);
      return found ? found.id : token;
    });
    setMajorCompare(resolved);
  }, [hydrated, searchParams, majorMap, majorBySlug, majorByCode, setMajorCompare]);

  const selectedIds = useMemo(
    () => (hydrated ? majorCompare.slice(0, MAX_MAJOR_COMPARE) : []),
    [hydrated, majorCompare],
  );

  // 2. Đồng bộ ngược URL ?tab=nganh&majors=... không tải lại trang
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.pathname !== "/so-sanh") return;
    url.searchParams.set("tab", "nganh");
    if (selectedIds.length > 0) {
      url.searchParams.set("majors", selectedIds.join(","));
    } else {
      url.searchParams.delete("majors");
    }
    url.searchParams.delete("ids");
    const nextRelative = `${url.pathname}${url.search}${url.hash}`;
    const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextRelative !== currentRelative) {
      window.history.replaceState(null, "", nextRelative);
    }
  }, [hydrated, selectedIds]);

  // 3. Debounce tìm kiếm 150ms cho modal chọn ngành
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchQuery), 150);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // 4. Tải báo cáo Major Comparison Engine từ backend (có AbortController & chống race condition)
  useEffect(() => {
    if (!hydrated) return;
    if (selectedIds.length === 0) {
      setReport(null);
      setLoading(false);
      setError(null);
      setAiInsight(null);
      setAiError(null);
      return;
    }

    const controller = new AbortController();
    const seq = ++reportReqSeq.current;
    setLoading(true);
    setError(null);

    const qs = `ids=${selectedIds.map(encodeURIComponent).join(",")}${
      riasecParam ? `&riasec=${encodeURIComponent(riasecParam)}` : ""
    }`;
    fetch(`/api/majors/compare?${qs}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{ report?: MajorComparisonReport }>;
      })
      .then((data) => {
        if (seq !== reportReqSeq.current || controller.signal.aborted) return;
        if (data?.report) {
          setReport(data.report);
          if (data.report.majors.length >= 2) {
            for (const m of data.report.majors) {
              trackUsage("major_view", m.id);
            }
          }
        } else {
          setError("Không nhận được dữ liệu so sánh ngành hợp lệ từ máy chủ.");
        }
      })
      .catch((err) => {
        if ((err as { name?: string }).name === "AbortError" || seq !== reportReqSeq.current) return;
        setError("Không thể tải dữ liệu so sánh ngành lúc này. Kiểm tra kết nối mạng và thử lại.");
      })
      .finally(() => {
        if (seq === reportReqSeq.current && !controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [hydrated, selectedIds, riasecParam, reloadTick]);

  // 5. Gọi AI Insight độc lập (chỉ chạy khi có >= 2 ngành hợp lệ; lỗi AI KHÔNG ảnh hưởng bảng so sánh & biểu đồ)
  const validMajorIdsKey = useMemo(
    () => (report?.majors.length && report.majors.length >= 2 ? report.majors.map((m) => m.id).join(",") : ""),
    [report],
  );

  useEffect(() => {
    if (!validMajorIdsKey) {
      setAiInsight(null);
      setAiLoading(false);
      setAiError(null);
      return;
    }

    const controller = new AbortController();
    const seq = ++aiReqSeq.current;
    setAiLoading(true);
    setAiError(null);

    fetch("/api/majors/compare/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ids: validMajorIdsKey.split(","),
        ...(riasecParam ? { riasecScores: riasecParam } : {}),
      }),
      signal: controller.signal,
    })
      .then(async (res) => {
        const json = (await res.json().catch(() => null)) as {
          ok?: boolean;
          insight?: MajorComparisonAiInsight;
          message?: string;
        } | null;
        if (!res.ok || !json?.ok || !json.insight) {
          throw new Error(json?.message || `HTTP ${res.status}`);
        }
        return json.insight;
      })
      .then((insight) => {
        if (seq !== aiReqSeq.current || controller.signal.aborted) return;
        setAiInsight(insight);
      })
      .catch((err) => {
        if ((err as { name?: string }).name === "AbortError" || seq !== aiReqSeq.current) return;
        setAiInsight(null);
        setAiError(
          err instanceof Error && err.message && !err.message.startsWith("HTTP ")
            ? err.message
            : "Trợ lý AI đang tạm bận. Bảng so sánh và biểu đồ phía trên vẫn hoạt động bình thường.",
        );
      })
      .finally(() => {
        if (seq === aiReqSeq.current && !controller.signal.aborted) {
          setAiLoading(false);
        }
      });

    return () => controller.abort();
  }, [validMajorIdsKey, riasecParam, aiTick]);

  // 6. Danh sách ngành gợi ý trong modal (tên tiếng Việt, tiếng Anh, mã 7 chữ số, không dấu + lọc nhóm ngành)
  const searchResults = useMemo(() => {
    const q = debouncedQuery.trim();
    return initialMajors
      .filter((m) => searchGroupId === "all" || m.groupId === searchGroupId)
      .map((m) => ({ major: m, score: scoreMajorSearchMatch(m, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.major.name.localeCompare(b.major.name, "vi"))
      .slice(0, 30)
      .map((x) => x.major);
  }, [initialMajors, debouncedQuery, searchGroupId]);

  const openAddPicker = useCallback(() => {
    if (selectedIds.length >= MAX_MAJOR_COMPARE) {
      toast(`Đã đạt giới hạn tối đa ${MAX_MAJOR_COMPARE} ngành. Hãy bỏ bớt hoặc dùng nút Đổi ngành.`, "warning");
      return;
    }
    setPickerMode({ kind: "add" });
  }, [selectedIds.length, toast]);

  const openReplacePicker = useCallback((targetMajorId: string, targetMajorName: string) => {
    setPickerMode({ kind: "replace", targetMajorId, targetMajorName });
  }, []);

  const closePicker = useCallback(() => setPickerMode(null), []);

  const handlePickMajor = useCallback(
    (major: Major) => {
      if (pickerMode?.kind === "replace") {
        const res = replaceMajorCompare(pickerMode.targetMajorId, major.id);
        if (res === "duplicate") {
          toast(`Ngành ${major.name} đã có trong danh sách so sánh.`, "info");
          return;
        }
        setPickerMode(null);
        toast(`Đã thay ${pickerMode.targetMajorName} bằng ${major.name}`, "success");
        return;
      }

      if (selectedIds.includes(major.id)) {
        toast(`Ngành ${major.name} đã có trong danh sách so sánh.`, "info");
        return;
      }
      if (selectedIds.length >= MAX_MAJOR_COMPARE) {
        toast(`Chỉ có thể so sánh tối đa ${MAX_MAJOR_COMPARE} ngành cùng lúc.`, "warning");
        return;
      }
      const res = toggleMajorCompare(major.id);
      if (res === "full") {
        toast(`Đã đủ ${MAX_MAJOR_COMPARE} ngành trên bàn cân. Hãy bỏ bớt hoặc thay thế ngành.`, "warning");
        return;
      }
      setPickerMode(null);
      toast(`Đã thêm ngành ${major.name} vào bàn cân (${selectedIds.length + 1}/${MAX_MAJOR_COMPARE})`, "success");
    },
    [pickerMode, replaceMajorCompare, selectedIds, toast, toggleMajorCompare],
  );

  const handleRemoveMajor = useCallback(
    (majorId: string, majorName: string) => {
      toggleMajorCompare(majorId);
      toast(`Đã bỏ ngành ${majorName} khỏi bàn cân so sánh`, "info");
    },
    [toast, toggleMajorCompare],
  );

  const handleMoveMajor = useCallback(
    (index: number, direction: -1 | 1) => {
      reorderMajorCompare(index, index + direction);
    },
    [reorderMajorCompare],
  );

  const handleToggleFavorite = useCallback(
    (majorId: string, majorName: string) => {
      requireLogin(
        {
          title: "Đăng nhập để lưu ngành quan tâm",
          reason: "Danh sách ngành quan tâm được lưu trực tiếp vào cơ sở dữ liệu tài khoản của bạn.",
          intent: { kind: "favorite-major", id: majorId },
        },
        () => {
          const added = toggleInterestedMajor(majorId);
          toast(
            added ? `Đã lưu ngành ${majorName} vào danh sách quan tâm` : `Đã bỏ lưu ngành ${majorName}`,
            "success",
          );
        },
      );
    },
    [requireLogin, toast, toggleInterestedMajor],
  );

  const handleClearAll = useCallback(() => {
    clearMajorCompare();
    toast("Đã đặt lại toàn bộ danh sách ngành so sánh", "info");
  }, [clearMajorCompare, toast]);

  const handleRemoveMissingIds = useCallback(() => {
    if (!report?.missingIds.length) return;
    const missingSet = new Set(report.missingIds);
    setMajorCompare(selectedIds.filter((id) => !missingSet.has(id)));
    toast("Đã loại bỏ mã ngành không tồn tại khỏi danh sách", "info");
  }, [report?.missingIds, selectedIds, setMajorCompare, toast]);

  const handleSaveComparison = useCallback(() => {
    if (!report || report.majors.length < 2) {
      toast("Cần ít nhất 2 ngành để lưu kết quả so sánh.", "warning");
      return;
    }
    requireLogin(
      {
        title: "Đăng nhập để lưu bộ so sánh ngành",
        reason: "Bộ so sánh ngành học được lưu trực tiếp vào cơ sở dữ liệu tài khoản để xem lại trên mọi thiết bị.",
      },
      () => {
        const ok = saveMajorComparison(
          report.majors.map((m) => m.id),
          report.majors.map((m) => m.name),
        );
        if (ok) {
          toast("Đã lưu bộ so sánh ngành vào hồ sơ cá nhân", "success");
        }
      },
    );
  }, [report, requireLogin, saveMajorComparison, toast]);

  const handleShareComparison = useCallback(async () => {
    if (typeof window === "undefined" || !report || report.majors.length < 2) return;
    const shareUrl = `${window.location.origin}/so-sanh?tab=nganh&majors=${report.majors.map((m) => encodeURIComponent(m.id)).join(",")}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast("Đã sao chép liên kết so sánh ngành để chia sẻ!", "success");
    } catch {
      toast("Không thể sao chép tự động — hãy sao chép trực tiếp địa chỉ trình duyệt.", "info");
    }
  }, [report, toast]);

  const handleRestoreSavedComparison = useCallback(
    (ids: string[]) => {
      setMajorCompare(ids);
      toast("Đã khôi phục bộ so sánh ngành đã lưu", "success");
    },
    [setMajorCompare, toast],
  );

  const retryLoad = useCallback(() => setReloadTick((n) => n + 1), []);
  const retryAi = useCallback(() => setAiTick((n) => n + 1), []);

  return {
    selectedIds,
    report,
    loading,
    error,
    retryLoad,
    aiInsight,
    aiLoading,
    aiError,
    retryAi,
    searchQuery,
    setSearchQuery,
    searchGroupId,
    setSearchGroupId,
    searchResults,
    pickerMode,
    openAddPicker,
    openReplacePicker,
    closePicker,
    handlePickMajor,
    handleRemoveMajor,
    handleMoveMajor,
    handleToggleFavorite,
    handleClearAll,
    handleRemoveMissingIds,
    handleSaveComparison,
    handleShareComparison,
    savedMajorComparisons,
    handleRestoreSavedComparison,
    deleteSavedMajorComparison,
    isInterestedMajor,
    hydrated,
  };
}
