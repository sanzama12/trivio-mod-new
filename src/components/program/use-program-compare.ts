"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { Major, MajorGroup, Region, School, SchoolType } from "@/domain/types";
import type { EducationLevel } from "@/services/program.filters";
import type { ProgramView } from "@/services/program.service";
import { hasTuitionData } from "@/lib/format";
import { isCollegeInstitution, scoreSchoolSearchMatch } from "@/lib/school-compare-utils";
import { scoreMajorSearchMatch } from "@/lib/major-compare-utils";
import { normalizeVi } from "@/lib/text";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { useProgramViews } from "./use-program-views";
import { useProgramYears } from "./use-program-years";

export type ProgramBuilderMode = "by-major" | "by-school" | "quick-search";

export type ProgramPickerModalMode =
  | { kind: "add" }
  | { kind: "replace"; targetProgramId: string; targetLabel: string }
  | null;

export interface ProgramComparisonInsights {
  isSameMajor: boolean;
  sharedMajorName: string | null;
  lowestCutoff: { view: ProgramView; score: number; year: number } | null;
  highestCutoff: { view: ProgramView; score: number; year: number } | null;
  cutoffSpread: number | null;
  cutoffYearMismatch: boolean;
  lowestTuition: { view: ProgramView; annual: number; fullCourse: number } | null;
  highestQuota: { view: ProgramView; quota: number } | null;
  sharedCombos: string[];
}

const POPULAR_MAJOR_CODES = [
  "7480201", // Công nghệ thông tin
  "7340115", // Marketing
  "7340120", // Kinh doanh quốc tế
  "7340301", // Kế toán
  "7220201", // Ngôn ngữ Anh
  "7510605", // Logistics và Quản lý chuỗi cung ứng
  "7480103", // Kỹ thuật phần mềm
  "7720101", // Y khoa
];

function getLatestRealCutoff(view: ProgramView): { score: number; year: number } | null {
  const real = (view.program.cutoffs ?? [])
    .filter((c) => !c.estimated && Number.isFinite(c.score) && c.score > 0)
    .sort((a, b) => b.year - a.year);
  return real[0] ? { score: real[0].score, year: real[0].year } : null;
}

export function useProgramCompare({
  schools: initialSchools = [],
  majors: initialMajors = [],
  groups: initialGroups = [],
}: {
  schools?: School[];
  majors?: Major[];
  groups?: MajorGroup[];
} = {}) {
  const searchParams = useSearchParams();
  const toast = useToast();
  const [schools, setSchools] = useState<School[]>(initialSchools);
  const [majors, setMajors] = useState<Major[]>(initialMajors);
  const groups = initialGroups;

  useEffect(() => {
    if (initialSchools.length > 0) setSchools(initialSchools);
  }, [initialSchools]);

  useEffect(() => {
    if (initialMajors.length > 0) setMajors(initialMajors);
  }, [initialMajors]);

  useEffect(() => {
    if (initialSchools.length > 0 && initialMajors.length > 0) return;
    let cancelled = false;
    Promise.all([
      initialSchools.length === 0
        ? fetch("/api/v1/schools?limit=700")
            .then((r) => r.json())
            .then((d: { data?: School[] }) => (Array.isArray(d?.data) ? d.data : []))
            .catch(() => [])
        : Promise.resolve(initialSchools),
      initialMajors.length === 0
        ? fetch("/api/v1/majors?limit=2000")
            .then((r) => r.json())
            .then((d: { data?: Major[] }) => (Array.isArray(d?.data) ? d.data : []))
            .catch(() => [])
        : Promise.resolve(initialMajors),
    ]).then(([sList, mList]) => {
      if (cancelled) return;
      if (initialSchools.length === 0 && sList.length > 0) setSchools(sList);
      if (initialMajors.length === 0 && mList.length > 0) setMajors(mList);
    });
    return () => {
      cancelled = true;
    };
  }, [initialMajors, initialSchools]);
  const {
    compare,
    toggleCompare,
    replaceCompare,
    reorderCompare,
    setCompare,
    clearCompare,
    riasec,
    hydrated,
  } = useTrovio();

  const items = useProgramViews(compare, hydrated);
  const yearData = useProgramYears(compare);

  const [builderMode, setBuilderMode] = useState<ProgramBuilderMode>("by-major");
  const [pickerModal, setPickerModal] = useState<ProgramPickerModalMode>(null);

  // Mode 1: By Major -> list all schools offering that major
  const [selectedMajorId, setSelectedMajorId] = useState<string>("");
  const [majorSearchQuery, setMajorSearchQuery] = useState("");
  const [majorGroupFilter, setMajorGroupFilter] = useState<string>("all");
  const [majorPrograms, setMajorPrograms] = useState<ProgramView[]>([]);
  const [majorProgramsLoading, setMajorProgramsLoading] = useState(false);
  const [schoolWithinMajorQuery, setSchoolWithinMajorQuery] = useState("");

  // Mode 2: By School -> list all majors/programs of that school
  const [selectedSchoolId, setSelectedSchoolId] = useState<string>("");
  const [schoolSearchQuery, setSchoolSearchQuery] = useState("");
  const [schoolPrograms, setSchoolPrograms] = useState<ProgramView[]>([]);
  const [schoolProgramsLoading, setSchoolProgramsLoading] = useState(false);
  const [majorWithinSchoolQuery, setMajorWithinSchoolQuery] = useState("");

  // Mode 3: Quick combined search (Ngành + Trường)
  const [quickQuery, setQuickQuery] = useState("");
  const [quickResults, setQuickResults] = useState<ProgramView[]>([]);
  const [quickLoading, setQuickLoading] = useState(false);

  // Shared filters across school/program lists
  const [regionFilter, setRegionFilter] = useState<Region | "all">("all");
  const [levelFilter, setLevelFilter] = useState<EducationLevel | "all">("all");
  const [typeFilter, setTypeFilter] = useState<SchoolType | "all">("all");

  const didInitUrlRef = useRef(false);

  // Hydrate from URL params (?ids=..., ?major=..., ?school=...) once
  useEffect(() => {
    if (!hydrated || didInitUrlRef.current) return;
    didInitUrlRef.current = true;

    const rawIds = searchParams.get("ids");
    if (rawIds) {
      const parsed = rawIds
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
        .slice(0, MAX_COMPARE);
      if (parsed.length > 0) {
        setCompare(parsed);
      }
    }

    const rawMajor = searchParams.get("major")?.trim();
    if (rawMajor) {
      const found = majors.find(
        (m) =>
          m.id.toLowerCase() === rawMajor.toLowerCase() ||
          m.slug.toLowerCase() === rawMajor.toLowerCase() ||
          m.code.toLowerCase() === rawMajor.toLowerCase(),
      );
      if (found) {
        setBuilderMode("by-major");
        setSelectedMajorId(found.id);
      }
    }

    const rawSchool = searchParams.get("school")?.trim();
    if (rawSchool) {
      const found = schools.find(
        (s) =>
          s.id.toLowerCase() === rawSchool.toLowerCase() ||
          s.slug.toLowerCase() === rawSchool.toLowerCase() ||
          s.code.toLowerCase() === rawSchool.toLowerCase(),
      );
      if (found) {
        setBuilderMode("by-school");
        setSelectedSchoolId(found.id);
      }
    }
  }, [hydrated, majors, schools, searchParams, setCompare]);

  // Auto-select the active major when user already added 1+ programs and hasn't selected a major yet
  useEffect(() => {
    if (!selectedMajorId && items && items.length > 0) {
      setSelectedMajorId(items[0].major.id);
    }
  }, [items, selectedMajorId]);

  // Keep URL ?tab=chuong-trinh&ids=... synced for sharing/refresh
  useEffect(() => {
    if (!hydrated || !didInitUrlRef.current || typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (url.pathname !== "/so-sanh") return;
    if (url.searchParams.get("tab") !== "chuong-trinh") return;
    if (compare.length > 0) {
      url.searchParams.set("ids", compare.join(","));
    } else {
      url.searchParams.delete("ids");
    }
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, [compare, hydrated]);

  // Fetch all programs offering `selectedMajorId`
  useEffect(() => {
    if (!selectedMajorId) {
      setMajorPrograms([]);
      return;
    }
    let cancelled = false;
    setMajorProgramsLoading(true);
    fetch(`/api/programs?majors=${encodeURIComponent(selectedMajorId)}&pageSize=250`)
      .then((r) => r.json())
      .then((d: { items?: ProgramView[] }) => {
        if (cancelled) return;
        setMajorPrograms(Array.isArray(d.items) ? d.items : []);
      })
      .catch(() => {
        if (!cancelled) setMajorPrograms([]);
      })
      .finally(() => {
        if (!cancelled) setMajorProgramsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedMajorId]);

  // Fetch all programs offered by `selectedSchoolId`
  useEffect(() => {
    if (!selectedSchoolId) {
      setSchoolPrograms([]);
      return;
    }
    let cancelled = false;
    setSchoolProgramsLoading(true);
    fetch(`/api/programs?schools=${encodeURIComponent(selectedSchoolId)}&pageSize=250`)
      .then((r) => r.json())
      .then((d: { items?: ProgramView[] }) => {
        if (cancelled) return;
        setSchoolPrograms(Array.isArray(d.items) ? d.items : []);
      })
      .catch(() => {
        if (!cancelled) setSchoolPrograms([]);
      })
      .finally(() => {
        if (!cancelled) setSchoolProgramsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedSchoolId]);

  // Debounced quick combined search
  useEffect(() => {
    const q = quickQuery.trim();
    if (q.length < 2) {
      setQuickResults([]);
      setQuickLoading(false);
      return;
    }
    let cancelled = false;
    setQuickLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/programs?q=${encodeURIComponent(q)}&pageSize=48`)
        .then((r) => r.json())
        .then((d: { items?: ProgramView[] }) => {
          if (!cancelled) setQuickResults(Array.isArray(d.items) ? d.items : []);
        })
        .catch(() => {
          if (!cancelled) setQuickResults([]);
        })
        .finally(() => {
          if (!cancelled) setQuickLoading(false);
        });
    }, 180);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [quickQuery]);

  const selectedMajor = useMemo(
    () => majors.find((m) => m.id === selectedMajorId) ?? null,
    [majors, selectedMajorId],
  );

  const selectedSchool = useMemo(
    () => schools.find((s) => s.id === selectedSchoolId) ?? null,
    [schools, selectedSchoolId],
  );

  const popularMajors = useMemo(() => {
    const byCode = new Map<string, Major>();
    for (const m of majors) {
      if (!byCode.has(m.code)) byCode.set(m.code, m);
    }
    const picked = POPULAR_MAJOR_CODES.map((code) => byCode.get(code)).filter((m): m is Major => Boolean(m));
    return picked.length >= 4 ? picked : majors.slice(0, 8);
  }, [majors]);

  const filteredMajors = useMemo(() => {
    const q = majorSearchQuery.trim();
    const pool = majorGroupFilter === "all" ? majors : majors.filter((m) => m.groupId === majorGroupFilter);
    if (!q) return pool.slice(0, 36);
    return pool
      .map((m) => ({ m, score: scoreMajorSearchMatch(m, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.m.name.localeCompare(b.m.name, "vi"))
      .slice(0, 36)
      .map((x) => x.m);
  }, [majorGroupFilter, majorSearchQuery, majors]);

  const filteredSchools = useMemo(() => {
    const q = schoolSearchQuery.trim();
    const pool = schools.filter((s) => {
      if (regionFilter !== "all" && s.region !== regionFilter) return false;
      if (typeFilter !== "all" && s.type !== typeFilter) return false;
      if (levelFilter !== "all") {
        const isCol = isCollegeInstitution(s);
        if (levelFilter === "cao-dang" ? !isCol : isCol) return false;
      }
      return true;
    });
    if (!q) return pool.slice(0, 36);
    return pool
      .map((s) => ({ s, score: scoreSchoolSearchMatch(s, q) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.s.name.localeCompare(b.s.name, "vi"))
      .slice(0, 36)
      .map((x) => x.s);
  }, [levelFilter, regionFilter, schoolSearchQuery, schools, typeFilter]);

  const filteredMajorPrograms = useMemo(() => {
    const normQ = normalizeVi(schoolWithinMajorQuery.trim()).toLowerCase();
    return majorPrograms.filter((v) => {
      if (regionFilter !== "all" && v.school.region !== regionFilter) return false;
      if (typeFilter !== "all" && v.school.type !== typeFilter) return false;
      if (levelFilter !== "all") {
        const isCol = isCollegeInstitution(v.school);
        if (levelFilter === "cao-dang" ? !isCol : isCol) return false;
      }
      if (!normQ) return true;
      const hay = normalizeVi(
        `${v.school.name} ${v.school.shortName} ${v.school.code} ${v.school.city} ${v.program.name} ${v.program.trainingType ?? ""} ${v.program.admissionCode ?? ""}`,
      ).toLowerCase();
      return hay.includes(normQ);
    });
  }, [levelFilter, majorPrograms, regionFilter, schoolWithinMajorQuery, typeFilter]);

  const filteredSchoolPrograms = useMemo(() => {
    const normQ = normalizeVi(majorWithinSchoolQuery.trim()).toLowerCase();
    if (!normQ) return schoolPrograms;
    return schoolPrograms.filter((v) => {
      const hay = normalizeVi(
        `${v.program.name} ${v.major.name} ${v.major.code} ${v.program.admissionCode ?? ""} ${v.program.trainingType ?? ""} ${(v.program.combos ?? []).join(" ")}`,
      ).toLowerCase();
      return hay.includes(normQ);
    });
  }, [majorWithinSchoolQuery, schoolPrograms]);

  const handlePickProgram = useCallback(
    (view: ProgramView) => {
      const id = view.program.id;
      if (pickerModal?.kind === "replace") {
        const res = replaceCompare(pickerModal.targetProgramId, id);
        if (res === "duplicate") {
          toast("Chương trình của trường này đã có sẵn trong bảng so sánh.", "warning");
          return;
        }
        toast(`Đã đổi sang ${view.program.name} (${view.school.shortName})`, "success");
        setPickerModal(null);
        return;
      }

      const res = toggleCompare(id);
      if (res === "full") {
        toast(`Tối đa so sánh cùng lúc ${MAX_COMPARE} ngành/trường. Hãy bỏ bớt 1 cột hoặc bấm "Đổi trường".`, "warning");
        return;
      }
      if (res === "added") {
        toast(`Đã thêm ${view.program.name} — ${view.school.shortName}`, "success");
      } else {
        toast(`Đã gỡ ${view.program.name} — ${view.school.shortName}`, "info");
      }
    },
    [pickerModal, replaceCompare, toast, toggleCompare],
  );

  const handleQuickCompareTopForMajor = useCallback(() => {
    if (filteredMajorPrograms.length < 2) {
      toast("Cần ít nhất 2 trường trong danh sách lọc hiện tại để so sánh nhanh.", "warning");
      return;
    }
    const distinctSchools: ProgramView[] = [];
    const seenSchool = new Set<string>();
    for (const v of filteredMajorPrograms) {
      if (!seenSchool.has(v.school.id)) {
        seenSchool.add(v.school.id);
        distinctSchools.push(v);
      }
      if (distinctSchools.length >= 3) break;
    }
    const picked = (distinctSchools.length >= 2 ? distinctSchools : filteredMajorPrograms.slice(0, 3)).map(
      (v) => v.program.id,
    );
    setCompare(picked);
    setPickerModal(null);
    toast(`Đã đặt ${picked.length} trường đào tạo ngành này lên bảng đối chiếu`, "success");
  }, [filteredMajorPrograms, setCompare, toast]);

  const openAddSameMajorOtherSchool = useCallback(
    (majorId?: string) => {
      const targetMajorId = majorId ?? items?.[0]?.major.id ?? selectedMajorId;
      if (targetMajorId) {
        setBuilderMode("by-major");
        setSelectedMajorId(targetMajorId);
      }
      setPickerModal({ kind: "add" });
    },
    [items, selectedMajorId],
  );

  const openAddBySchoolPicker = useCallback(() => {
    setBuilderMode("by-school");
    setPickerModal({ kind: "add" });
  }, []);

  const openReplaceSameMajorSchool = useCallback((view: ProgramView) => {
    setBuilderMode("by-major");
    setSelectedMajorId(view.major.id);
    setPickerModal({
      kind: "replace",
      targetProgramId: view.program.id,
      targetLabel: `${view.program.name} (${view.school.shortName})`,
    });
  }, []);

  const openReplaceAnySchoolMajor = useCallback((view: ProgramView) => {
    setBuilderMode("by-school");
    setSelectedSchoolId(view.school.id);
    setPickerModal({
      kind: "replace",
      targetProgramId: view.program.id,
      targetLabel: `${view.program.name} (${view.school.shortName})`,
    });
  }, []);

  const closePickerModal = useCallback(() => setPickerModal(null), []);

  const handleCopyShareLink = useCallback(async () => {
    if (typeof window === "undefined" || compare.length === 0) return;
    const url = new URL("/so-sanh", window.location.origin);
    url.searchParams.set("tab", "chuong-trinh");
    url.searchParams.set("ids", compare.join(","));
    try {
      await navigator.clipboard.writeText(url.toString());
      toast("Đã sao chép đường dẫn so sánh ngành giữa các trường", "success");
    } catch {
      toast("Không thể sao chép tự động — bạn có thể chép URL trên thanh địa chỉ.", "info");
    }
  }, [compare, toast]);

  const insights = useMemo<ProgramComparisonInsights | null>(() => {
    if (!items || items.length < 2) return null;
    const majorIds = new Set(items.map((v) => v.major.id));
    const isSameMajor = majorIds.size === 1;
    const sharedMajorName = isSameMajor ? items[0].major.name : null;

    const withCutoffs = items
      .map((view) => {
        const c = getLatestRealCutoff(view);
        return c ? { view, score: c.score, year: c.year } : null;
      })
      .filter((x): x is { view: ProgramView; score: number; year: number } => Boolean(x))
      .sort((a, b) => a.score - b.score);

    const cutoffYearsSet = new Set(withCutoffs.map((c) => c.year));
    const cutoffYearMismatch = cutoffYearsSet.size > 1;
    const lowestCutoff = withCutoffs[0] ?? null;
    const highestCutoff = withCutoffs.length > 0 ? withCutoffs[withCutoffs.length - 1] : null;
    const cutoffSpread =
      lowestCutoff && highestCutoff && lowestCutoff.view.program.id !== highestCutoff.view.program.id
        ? Math.round((highestCutoff.score - lowestCutoff.score) * 100) / 100
        : null;

    const withTuition = items
      .filter((v) => hasTuitionData(v.program.tuitionAvg))
      .map((view) => ({
        view,
        annual: view.program.tuitionAvg,
        fullCourse: Math.round(view.program.tuitionAvg * (view.program.durationYears || 4) * 10) / 10,
      }))
      .sort((a, b) => a.annual - b.annual);

    const lowestTuition = withTuition[0] ?? null;

    const withQuota = items
      .filter((v) => typeof v.program.quota === "number" && v.program.quota > 0)
      .map((view) => ({ view, quota: view.program.quota }))
      .sort((a, b) => b.quota - a.quota);

    const highestQuota = withQuota[0] ?? null;

    const comboSets = items.map((v) => new Set((v.program.combos ?? []).map((c) => c.trim().toUpperCase()).filter(Boolean)));
    const firstCombos = [...(comboSets[0] ?? [])];
    const sharedCombos = firstCombos.filter((code) => comboSets.every((set) => set.has(code)));

    return {
      isSameMajor,
      sharedMajorName,
      lowestCutoff,
      highestCutoff,
      cutoffSpread,
      cutoffYearMismatch,
      lowestTuition,
      highestQuota,
      sharedCombos,
    };
  }, [items]);

  return {
    hydrated,
    compareIds: compare,
    items,
    yearData,
    riasec,
    insights,
    groups,
    builderMode,
    setBuilderMode,
    pickerModal,
    closePickerModal,
    openAddSameMajorOtherSchool,
    openAddBySchoolPicker,
    openReplaceSameMajorSchool,
    openReplaceAnySchoolMajor,

    // Mode 1: By major
    selectedMajor,
    selectedMajorId,
    setSelectedMajorId,
    popularMajors,
    majorSearchQuery,
    setMajorSearchQuery,
    majorGroupFilter,
    setMajorGroupFilter,
    filteredMajors,
    majorProgramsLoading,
    filteredMajorPrograms,
    totalMajorPrograms: majorPrograms.length,
    schoolWithinMajorQuery,
    setSchoolWithinMajorQuery,
    handleQuickCompareTopForMajor,

    // Mode 2: By school
    selectedSchool,
    selectedSchoolId,
    setSelectedSchoolId,
    schoolSearchQuery,
    setSchoolSearchQuery,
    filteredSchools,
    schoolProgramsLoading,
    filteredSchoolPrograms,
    totalSchoolPrograms: schoolPrograms.length,
    majorWithinSchoolQuery,
    setMajorWithinSchoolQuery,

    // Mode 3: Quick search
    quickQuery,
    setQuickQuery,
    quickResults,
    quickLoading,

    // Shared filters
    regionFilter,
    setRegionFilter,
    levelFilter,
    setLevelFilter,
    typeFilter,
    setTypeFilter,

    // Mutations
    handlePickProgram,
    toggleCompare,
    reorderCompare,
    clearCompare,
    handleCopyShareLink,
  };
}
