"use client";

import { useEffect, useMemo, useState } from "react";
import type { Region, School } from "@/domain/types";
import type { SchoolCompareItem } from "@/models/dtos";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { normalizeVi } from "@/lib/text";

export interface UseSchoolCompareOptions {
  initialSchools?: School[];
}

export function useSchoolCompare({ initialSchools = [] }: UseSchoolCompareOptions = {}) {
  const { compare, toggleCompare, isSaved, toggleSaved, hydrated } = useTrovio();
  const toast = useToast();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [items, setItems] = useState<SchoolCompareItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchRegion, setSearchRegion] = useState<Region | "all">("all");
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [selectedChartMajorId, setSelectedChartMajorId] = useState<string>("");

  const schoolIdSet = useMemo(() => new Set(initialSchools.map((s) => s.id)), [initialSchools]);

  // Chỉ đồng bộ các trường người dùng đã chọn thực tế (không tự ý chọn sẵn 3 trường khi trống)
  useEffect(() => {
    if (!hydrated) return;
    const pickedSchoolIds = compare.filter((id) => schoolIdSet.has(id)).slice(0, MAX_COMPARE);
    setSelectedIds(pickedSchoolIds);
  }, [hydrated, compare, schoolIdSet]);

  useEffect(() => {
    if (selectedIds.length === 0) {
      setItems([]);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    fetch(`/api/schools/compare?ids=${selectedIds.map(encodeURIComponent).join(",")}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { items?: SchoolCompareItem[] }) => {
        setItems(Array.isArray(data.items) ? data.items : []);
      })
      .catch((err) => {
        if ((err as { name?: string }).name !== "AbortError") {
          setItems([]);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [selectedIds]);

  // Lọc nhanh trên danh sách 153 trường trong RAM (0ms độ trễ)
  const searchResults = useMemo(() => {
    const qNorm = normalizeVi(searchQuery.trim());
    return initialSchools
      .filter((s) => searchRegion === "all" || s.region === searchRegion)
      .filter(
        (s) =>
          !qNorm ||
          normalizeVi(`${s.name} ${s.shortName} ${s.code} ${s.city}`).includes(qNorm),
      )
      .slice(0, 18);
  }, [initialSchools, searchQuery, searchRegion]);

  const handleAddSchool = (school: School) => {
    if (selectedIds.includes(school.id)) {
      toast(`${school.shortName || school.name} đã có trong danh sách so sánh`, "info");
      return;
    }
    if (selectedIds.length >= MAX_COMPARE) {
      toast(`Chỉ có thể so sánh tối đa ${MAX_COMPARE} trường cùng lúc`, "warning");
      return;
    }
    const res = toggleCompare(school.id);
    if (res === "full") {
      toast("Danh sách so sánh đang đầy (tối đa 4 mục). Hãy bỏ bớt trước khi thêm mới.", "warning");
      return;
    }
    setSelectedIds((cur) => [...cur, school.id]);
    setIsAddOpen(false);
    toast(`Đã thêm ${school.shortName || school.name} vào bàn cân so sánh`, "success");
  };

  const handleRemoveSchool = (schoolId: string, schoolName: string) => {
    if (compare.includes(schoolId)) {
      toggleCompare(schoolId);
    }
    setSelectedIds((cur) => cur.filter((id) => id !== schoolId));
    toast(`Đã bỏ ${schoolName} khỏi bàn cân so sánh`, "info");
  };

  const handleToggleFavorite = (schoolId: string, schoolName: string) => {
    const added = toggleSaved(`school:${schoolId}`);
    toast(added ? `Đã lưu ${schoolName} vào danh sách yêu thích` : `Đã bỏ lưu ${schoolName}`, "success");
  };

  const handleClearAll = () => {
    for (const id of selectedIds) {
      if (compare.includes(id)) toggleCompare(id);
    }
    setSelectedIds([]);
    toast("Đã xoá danh sách trường đang so sánh", "info");
  };

  const commonMajors = useMemo(() => {
    const map = new Map<string, { id: string; name: string; code: string; count: number }>();
    for (const item of items) {
      for (const m of item.majors) {
        if (!map.has(m.id)) {
          map.set(m.id, { id: m.id, name: m.name, code: m.code, count: 0 });
        }
        map.get(m.id)!.count += 1;
      }
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, "vi"));
  }, [items]);

  return {
    selectedIds,
    items,
    loading,
    searchQuery,
    setSearchQuery,
    searchRegion,
    setSearchRegion,
    searchResults,
    searching: false,
    isAddOpen,
    setIsAddOpen,
    selectedChartMajorId,
    setSelectedChartMajorId,
    handleAddSchool,
    handleRemoveSchool,
    handleToggleFavorite,
    handleClearAll,
    commonMajors,
    isSaved,
    hydrated,
  };
}
