"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Region, School, SchoolType } from "@/domain/types";
import type { UniversityComparisonReport } from "@/domain/school-comparison";
import { MAX_SCHOOL_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useLoginGate } from "@/components/auth/login-gate";
import { useToast } from "@/components/ui/toast";
import { scoreSchoolSearchMatch } from "@/lib/school-compare-utils";
import { serializeRiasecScoresParam } from "@/services/comparison-quiz-fit";
import { trackUsage } from "@/lib/track";

export interface UseSchoolCompareOptions {
  initialSchools?: School[];
}

export type SchoolPickerMode =
  | { kind: "add" }
  | { kind: "replace"; targetSchoolId: string; targetSchoolName: string }
  | null;

export function useSchoolCompare({ initialSchools = [] }: UseSchoolCompareOptions = {}) {
  const {
    schoolCompare,
    compare,
    toggleSchoolCompare,
    replaceSchoolCompare,
    reorderSchoolCompare,
    setSchoolCompare,
    clearSchoolCompare,
    savedSchoolComparisons,
    saveSchoolComparison,
    deleteSavedSchoolComparison,
    isFavoriteSchool,
    toggleFavoriteSchool,
    riasec,
    user,
    hydrated,
  } = useTrovio();

  const riasecParam = useMemo(() => serializeRiasecScoresParam(riasec), [riasec]);

  const searchParams = useSearchParams();
  const { requireLogin } = useLoginGate();
  const toast = useToast();

  const [report, setReport] = useState<UniversityComparisonReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [searchRegion, setSearchRegion] = useState<Region | "all">("all");
  const [searchType, setSearchType] = useState<SchoolType | "all">("all");
  const [pickerMode, setPickerMode] = useState<SchoolPickerMode>(null);

  const urlSyncedRef = useRef(false);
  const reportReqSeq = useRef(0);

  const schoolMap = useMemo(() => new Map(initialSchools.map((s) => [s.id, s])), [initialSchools]);
  const schoolBySlug = useMemo(() => new Map(initialSchools.map((s) => [s.slug, s])), [initialSchools]);
  const schoolByCode = useMemo(
    () => new Map(initialSchools.map((s) => [s.code.toUpperCase(), s])),
    [initialSchools],
  );

  // 1. Khởi tạo từ URL ?schools=... (chia sẻ liên kết) hoặc di trú an toàn dữ liệu cũ nếu có
  useEffect(() => {
    if (!hydrated || urlSyncedRef.current) return;
    urlSyncedRef.current = true;

    const rawUrlParam = searchParams.get("schools") || searchParams.get("ids") || "";
    if (rawUrlParam.trim()) {
      const tokens = rawUrlParam
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, MAX_SCHOOL_COMPARE);
      if (tokens.length > 0) {
        const resolved = tokens.map((t) => {
          const found = schoolMap.get(t) ?? schoolBySlug.get(t) ?? schoolByCode.get(t.toUpperCase());
          return found ? found.id : t;
        });
        setSchoolCompare(resolved);
        return;
      }
    }

    // Di trú êm ái nếu trước đó người dùng đã lưu mã trường trong store.compare cũ
    if (schoolCompare.length === 0 && compare.length > 0) {
      const legacySchoolIds = compare.filter((id) => schoolMap.has(id)).slice(0, MAX_SCHOOL_COMPARE);
      if (legacySchoolIds.length > 0) {
        setSchoolCompare(legacySchoolIds);
      }
    }
  }, [hydrated, searchParams, schoolMap, schoolBySlug, schoolByCode, schoolCompare.length, compare, setSchoolCompare]);

  const selectedIds = useMemo(
    () => (hydrated ? schoolCompare.slice(0, MAX_SCHOOL_COMPARE) : []),
    [hydrated, schoolCompare],
  );

  // 2. Đồng bộ ngược URL ?tab=truong&schools=... không tải lại trang
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.pathname !== "/so-sanh") return;
    url.searchParams.set("tab", "truong");
    if (selectedIds.length > 0) {
      url.searchParams.set("schools", selectedIds.join(","));
    } else {
      url.searchParams.delete("schools");
    }
    url.searchParams.delete("ids");
    const nextRelative = `${url.pathname}${url.search}${url.hash}`;
    const currentRelative = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    if (nextRelative !== currentRelative) {
      window.history.replaceState(null, "", nextRelative);
    }
  }, [hydrated, selectedIds]);

  // 3. Debounce tìm kiếm 150ms cho modal chọn trường
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchQuery), 150);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // 4. Tải báo cáo Comparison Engine từ backend (có AbortController & chống race condition)
  useEffect(() => {
    if (!hydrated) return;
    if (selectedIds.length === 0) {
      setReport(null);
      setLoading(false);
      setError(null);
      return;
    }

    const controller = new AbortController();
    const seq = ++reportReqSeq.current;
    setLoading(true);
    setError(null);

    const qs = `ids=${selectedIds.map(encodeURIComponent).join(",")}${
      riasecParam ? `&riasec=${encodeURIComponent(riasecParam)}` : ""
    }`;
    fetch(`/api/schools/compare?${qs}`, {
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json() as Promise<{ report?: UniversityComparisonReport }>;
      })
      .then((data) => {
        if (seq !== reportReqSeq.current || controller.signal.aborted) return;
        if (data?.report) {
          setReport(data.report);
          if (data.report.schools.length >= 2) {
            for (const s of data.report.schools) {
              trackUsage("school_view", s.id);
            }
          }
        } else {
          setError("Không nhận được dữ liệu so sánh hợp lệ từ máy chủ.");
        }
      })
      .catch((err) => {
        if ((err as { name?: string }).name === "AbortError" || seq !== reportReqSeq.current) return;
        setError("Không thể tải dữ liệu so sánh lúc này. Kiểm tra kết nối mạng và thử lại.");
      })
      .finally(() => {
        if (seq === reportReqSeq.current && !controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [hydrated, selectedIds, riasecParam, reloadTick]);

  // 5. Danh sách trường gợi ý trong modal (tìm không dấu theo tên, viết tắt, mã trường, tỉnh thành, cơ sở)
  const searchResults = useMemo(() => {
    const q = debouncedQuery.trim();
    return initialSchools
      .filter((s) => (searchRegion === "all" || s.region === searchRegion) && (searchType === "all" || s.type === searchType))
      .map((s) => ({ school: s, score: scoreSchoolSearchMatch(s, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.school.name.localeCompare(b.school.name, "vi"))
      .slice(0, 24)
      .map((x) => x.school);
  }, [initialSchools, debouncedQuery, searchRegion, searchType]);

  const openAddPicker = useCallback(() => {
    if (selectedIds.length >= MAX_SCHOOL_COMPARE) {
      toast(`Đã đạt giới hạn tối đa ${MAX_SCHOOL_COMPARE} trường. Hãy bỏ bớt hoặc dùng nút Đổi trường.`, "warning");
      return;
    }
    setPickerMode({ kind: "add" });
  }, [selectedIds.length, toast]);

  const openReplacePicker = useCallback((targetSchoolId: string, targetSchoolName: string) => {
    setPickerMode({ kind: "replace", targetSchoolId, targetSchoolName });
  }, []);

  const closePicker = useCallback(() => setPickerMode(null), []);

  const handlePickSchool = useCallback(
    (school: School) => {
      if (pickerMode?.kind === "replace") {
        const res = replaceSchoolCompare(pickerMode.targetSchoolId, school.id);
        if (res === "duplicate") {
          toast(`${school.shortName || school.name} đã có trong danh sách so sánh.`, "info");
          return;
        }
        setPickerMode(null);
        toast(`Đã thay ${pickerMode.targetSchoolName} bằng ${school.shortName || school.name}`, "success");
        return;
      }

      if (selectedIds.includes(school.id)) {
        toast(`${school.shortName || school.name} đã có trong danh sách so sánh.`, "info");
        return;
      }
      if (selectedIds.length >= MAX_SCHOOL_COMPARE) {
        toast(`Chỉ có thể so sánh tối đa ${MAX_SCHOOL_COMPARE} trường cùng lúc.`, "warning");
        return;
      }
      const res = toggleSchoolCompare(school.id);
      if (res === "full") {
        toast(`Đã đủ ${MAX_SCHOOL_COMPARE} trường trên bàn cân. Hãy bỏ bớt hoặc thay thế trường.`, "warning");
        return;
      }
      setPickerMode(null);
      toast(`Đã thêm ${school.shortName || school.name} vào bàn cân (${selectedIds.length + 1}/${MAX_SCHOOL_COMPARE})`, "success");
    },
    [pickerMode, replaceSchoolCompare, selectedIds, toast, toggleSchoolCompare],
  );

  const handleRemoveSchool = useCallback(
    (schoolId: string, schoolName: string) => {
      toggleSchoolCompare(schoolId);
      toast(`Đã bỏ ${schoolName} khỏi bàn cân so sánh`, "info");
    },
    [toast, toggleSchoolCompare],
  );

  const handleMoveSchool = useCallback(
    (index: number, direction: -1 | 1) => {
      reorderSchoolCompare(index, index + direction);
    },
    [reorderSchoolCompare],
  );

  const handleToggleFavorite = useCallback(
    (schoolId: string, schoolName: string) => {
      requireLogin(
        {
          title: "Đăng nhập để lưu trường yêu thích",
          reason: "Danh sách trường yêu thích được lưu trực tiếp vào cơ sở dữ liệu tài khoản của bạn.",
          intent: { kind: "favorite-school", id: schoolId },
        },
        () => {
          const added = toggleFavoriteSchool(schoolId);
          toast(added ? `Đã lưu ${schoolName} vào trường yêu thích` : `Đã bỏ ${schoolName} khỏi trường yêu thích`, "success");
        },
      );
    },
    [requireLogin, toast, toggleFavoriteSchool],
  );

  const handleClearAll = useCallback(() => {
    clearSchoolCompare();
    toast("Đã đặt lại toàn bộ danh sách trường so sánh", "info");
  }, [clearSchoolCompare, toast]);

  const handleRemoveMissingIds = useCallback(() => {
    if (!report?.missingIds.length) return;
    const missingSet = new Set(report.missingIds);
    setSchoolCompare(selectedIds.filter((id) => !missingSet.has(id)));
    toast("Đã loại bỏ mã trường không còn tồn tại khỏi danh sách", "info");
  }, [report?.missingIds, selectedIds, setSchoolCompare, toast]);

  const handleSaveComparison = useCallback(() => {
    if (!report || report.schools.length < 2) {
      toast("Cần ít nhất 2 trường để lưu kết quả so sánh.", "warning");
      return;
    }
    requireLogin(
      {
        title: "Đăng nhập để lưu bộ so sánh",
        reason: "Bộ so sánh trường đại học được lưu trực tiếp vào cơ sở dữ liệu tài khoản để xem lại trên mọi thiết bị.",
      },
      () => {
        const ok = saveSchoolComparison(
          report.schools.map((s) => s.id),
          report.schools.map((s) => s.shortName),
        );
        if (ok) {
          toast("Đã lưu bộ so sánh trường vào hồ sơ cá nhân", "success");
        }
      },
    );
  }, [report, requireLogin, saveSchoolComparison, toast]);

  const handleShareComparison = useCallback(async () => {
    if (typeof window === "undefined" || !report || report.schools.length < 2) return;
    const shareUrl = `${window.location.origin}/so-sanh?tab=truong&schools=${report.schools.map((s) => encodeURIComponent(s.id)).join(",")}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast("Đã sao chép liên kết so sánh để chia sẻ!", "success");
    } catch {
      toast("Không thể sao chép tự động — hãy sao chép trực tiếp địa chỉ trình duyệt.", "info");
    }
  }, [report, toast]);

  const handleRestoreSavedComparison = useCallback(
    (ids: string[]) => {
      setSchoolCompare(ids);
      toast("Đã khôi phục bộ so sánh đã lưu", "success");
    },
    [setSchoolCompare, toast],
  );

  const retryLoad = useCallback(() => setReloadTick((n) => n + 1), []);

  return {
    selectedIds,
    report,
    loading,
    error,
    retryLoad,
    searchQuery,
    setSearchQuery,
    searchRegion,
    setSearchRegion,
    searchType,
    setSearchType,
    searchResults,
    pickerMode,
    openAddPicker,
    openReplacePicker,
    closePicker,
    handlePickSchool,
    handleRemoveSchool,
    handleMoveSchool,
    handleToggleFavorite,
    handleClearAll,
    handleRemoveMissingIds,
    handleSaveComparison,
    handleShareComparison,
    savedSchoolComparisons,
    handleRestoreSavedComparison,
    deleteSavedSchoolComparison,
    isFavoriteSchool,
    hydrated,
  };
}
