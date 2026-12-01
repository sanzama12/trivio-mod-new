"use client";

import { useEffect, useMemo, useState } from "react";
import type { Major, MajorGroup } from "@/domain/types";
import type { MajorCompareItem } from "@/models/dtos";
import { MAX_COMPARE, useTrovio } from "@/stores/trovio-store";
import { useToast } from "@/components/ui/toast";
import { normalizeVi } from "@/lib/text";

export interface UseMajorCompareOptions {
  initialMajors?: Major[];
  groups?: MajorGroup[];
}

export function useMajorCompare({ initialMajors = [], groups = [] }: UseMajorCompareOptions = {}) {
  const { majorCompare, toggleMajorCompare, clearMajorCompare, isInterestedMajor, toggleInterestedMajor, hydrated } =
    useTrovio();
  const toast = useToast();

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [items, setItems] = useState<MajorCompareItem[]>([]);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchGroupId, setSearchGroupId] = useState<string>("all");
  const [isAddOpen, setIsAddOpen] = useState(false);

  const groupMap = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);

  // Đồng bộ danh sách từ store (nếu user chọn từ trang /nganh) hoặc gợi ý 3 ngành đầu nếu store trống
  useEffect(() => {
    if (!hydrated) return;
    if (majorCompare.length >= 2) {
      setSelectedIds(majorCompare.slice(0, MAX_COMPARE));
    } else if (majorCompare.length === 1 && initialMajors.length > 1) {
      const other = initialMajors.find((m) => m.id !== majorCompare[0]);
      setSelectedIds(other ? [majorCompare[0], other.id] : [majorCompare[0]]);
    } else if (initialMajors.length >= 2) {
      setSelectedIds(initialMajors.slice(0, 3).map((m) => m.id));
    }
  }, [hydrated, majorCompare, initialMajors]);

  // Tải chi tiết đối chiếu qua /api/majors/compare
  useEffect(() => {
    if (selectedIds.length === 0) {
      setItems([]);
      return;
    }

    const controller = new AbortController();
    setLoading(true);

    fetch(`/api/majors/compare?ids=${selectedIds.map(encodeURIComponent).join(",")}`, {
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((data: { items?: MajorCompareItem[] }) => {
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

  const searchResults = useMemo(() => {
    const qNorm = normalizeVi(searchQuery.trim());
    return initialMajors
      .filter((m) => searchGroupId === "all" || m.groupId === searchGroupId)
      .filter((m) => !qNorm || normalizeVi(`${m.name} ${m.code} ${m.summary}`).includes(qNorm))
      .slice(0, 18);
  }, [initialMajors, searchQuery, searchGroupId]);

  const handleAddMajor = (major: Major) => {
    if (selectedIds.includes(major.id)) {
      toast(`${major.name} đã có trong danh sách so sánh`, "info");
      return;
    }
    if (selectedIds.length >= MAX_COMPARE) {
      toast(`Chỉ có thể so sánh tối đa ${MAX_COMPARE} ngành cùng lúc`, "warning");
      return;
    }
    if (!majorCompare.includes(major.id) && majorCompare.length < MAX_COMPARE) {
      toggleMajorCompare(major.id);
    } else {
      setSelectedIds((cur) => [...cur, major.id]);
    }
    setIsAddOpen(false);
    toast(`Đã thêm ${major.name} vào so sánh`, "success");
  };

  const handleRemoveMajor = (majorId: string, majorName: string) => {
    if (majorCompare.includes(majorId)) {
      toggleMajorCompare(majorId);
    }
    setSelectedIds((cur) => cur.filter((id) => id !== majorId));
    toast(`Đã bỏ ${majorName} khỏi danh sách so sánh`, "info");
  };

  const handleClearAll = () => {
    clearMajorCompare();
    setSelectedIds([]);
    toast("Đã xoá danh sách so sánh ngành", "info");
  };

  const handleToggleFavorite = (majorId: string, majorName: string) => {
    const added = toggleInterestedMajor(majorId);
    toast(added ? `Đã thêm ${majorName} vào ngành quan tâm` : `Đã bỏ ${majorName} khỏi ngành quan tâm`, "success");
  };

  return {
    selectedIds,
    items,
    loading,
    searchQuery,
    setSearchQuery,
    searchGroupId,
    setSearchGroupId,
    searchResults,
    groupMap,
    isAddOpen,
    setIsAddOpen,
    handleAddMajor,
    handleRemoveMajor,
    handleClearAll,
    handleToggleFavorite,
    isInterestedMajor,
    hydrated,
  };
}
