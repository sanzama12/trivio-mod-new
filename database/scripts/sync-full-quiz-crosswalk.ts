/**
 * Đồng bộ toàn diện dữ liệu Trắc nghiệm Holland RIASEC <-> 923 Nghề O*NET 31.0 <-> Danh mục Ngành & Trường Việt Nam.
 *
 * Thực thi tất định (idempotent) trực tiếp trên PostgreSQL:
 * 1. Bổ sung cột `riasec text[]` trên `trovio.nganh_dao_tao` (nếu chưa có).
 * 2. Đọc toàn bộ 923 nghề O*NET 31.0, toàn bộ ngành đào tạo (Đại học 7xx, Cao đẳng 6xx/5xx, chuyên sâu),
 *    trường đào tạo và chương trình tuyển sinh thực tế.
 * 3. Xây dựng bảng đối chiếu hai chiều `trovio.lien_ket_nganh_nghe` đã kiểm chứng (`verified`),
 *    phân tách chuẩn xác bậc Đại học (Job Zone 4–5) và Cao đẳng / Kỹ thuật nghề (Job Zone 1–3).
 * 4. Chuẩn hóa bộ 3 nhãn `riasec` thực nghiệm cho 100% ngành trong `trovio.nganh_dao_tao`.
 * 5. Bổ sung `mo_ta_tieng_viet` và `cong_viec_thuong_lam` cho toàn bộ 923 nghề O*NET chưa có dữ liệu tiếng Việt.
 * 6. Điền hồ sơ đối chiếu `trovio.ho_so_so_sanh_nganh` (ưu điểm, lưu ý, tên tiếng Anh, đặc thù xét tuyển) cho trang So sánh ngành.
 * 7. Cập nhật lại snapshot ngành gợi ý cho các bản ghi lịch sử trắc nghiệm hợp lệ trong `trovio.ket_qua_trac_nghiem`.
 */
import { config } from "dotenv";
import path from "node:path";
import { Client } from "pg";
import { databaseConnection } from "../tls";
import { RIASEC_INFO, RIASEC_ORDER } from "../../src/domain/riasec";
import { VN_MAJOR_MAPPING_VERSION } from "../../src/domain/riasec-questions";
import { getOnetSectorVi, type MajorOccupationMappingRecord, type OnetOccupationRecord } from "../../src/domain/onet-riasec";
import type { Major, MajorGroup, RiasecType } from "../../src/domain/types";
import { resolveMajorEnglishName } from "../../src/lib/major-compare-utils";
import {
  ALL_CROSSWALK_PROFILES,
  buildVerifiedMappingsForMajor,
  classifyOnetOccupationToFamily,
  inferCuratedMajorRiasec,
  isAuthenticMajorRecord,
  resolveMajorCrosswalkProfile,
  resolveMajorEducationTier,
  type MajorEducationTier,
} from "../../src/services/major-onet-crosswalk";
import { matchOccupations } from "../../src/services/onet-pearson.engine";
import { buildVerifiedMajorRecommendations } from "../../src/services/riasec-major-recommendation.engine";

config({ path: path.resolve(process.cwd(), ".env.local"), quiet: true });
config({ path: path.resolve(__dirname, "../../.env.local"), quiet: true });

const JOB_ZONE_LEVEL_TEXT: Record<number, string> = {
  1: "yêu cầu đào tạo nghề ngắn hạn hoặc hướng dẫn thực hành trực tiếp tại nơi làm việc",
  2: "phù hợp lộ trình đào tạo nghề cơ bản, trung cấp hoặc kỹ thuật thực hành",
  3: "phù hợp trình độ Cao đẳng, kỹ thuật viên chuyên môn hoặc đào tạo nghề nâng cao",
  4: "thường yêu cầu nền tảng cử nhân, kỹ sư trình độ Đại học",
  5: "đòi hỏi trình độ chuyên sâu Đại học, Sau đại học hoặc chứng chỉ hành nghề chuyên khoa",
};

const RICH_TASK_BY_DIM: Record<RiasecType, (titleVi: string, sectorVi: string) => string> = {
  R: (titleVi) =>
    `Vận hành, lắp đặt, hiệu chuẩn và kiểm tra trực tiếp máy móc, thiết bị hoặc công cụ kỹ thuật phục vụ nghiệp vụ của ${titleVi.toLowerCase()}.`,
  I: (_titleVi, sectorVi) =>
    `Thu thập số liệu, phân tích nguyên nhân chuyên môn và đánh giá phương án kỹ thuật tối ưu trong lĩnh vực ${sectorVi.toLowerCase()}.`,
  A: (titleVi) =>
    `Xây dựng ý tưởng, phác thảo bố cục, thiết kế nội dung hoặc đề xuất giải pháp sáng tạo gắn với đặc thù công việc ${titleVi.toLowerCase()}.`,
  S: () =>
    "Tư vấn, hướng dẫn, lắng nghe và phối hợp trực tiếp với khách hàng, người học, người bệnh hoặc đồng nghiệp để giải quyết nhu cầu thực tế.",
  E: (_titleVi, sectorVi) =>
    `Lập kế hoạch triển khai, điều phối nguồn lực, thuyết phục đối tác và theo sát mục tiêu chất lượng trong hoạt động ${sectorVi.toLowerCase()}.`,
  C: () =>
    "Kiểm tra hồ sơ, đối chiếu quy chuẩn pháp lý – an toàn, cập nhật dữ liệu hệ thống và lập báo cáo nghiệp vụ định kỳ chính xác.",
};

function buildRichOccupationVietnamese(occ: OnetOccupationRecord): {
  descriptionVi: string;
  tasksVi: string[];
} {
  const titleVi = occ.titleVi?.trim() || occ.titleEn;
  const sectorVi = getOnetSectorVi(occ.code);
  const rankedDims = [...RIASEC_ORDER].sort((a, b) => (occ.scores[b] ?? 0) - (occ.scores[a] ?? 0));
  const topDims = occ.highPointCodes.length >= 2 ? occ.highPointCodes.slice(0, 3) : rankedDims.slice(0, 3);
  const traitPhrase = topDims.map((d) => `${RIASEC_INFO[d].label.toLowerCase()} (${d})`).join(", ");
  const zonePhrase =
    (occ.jobZone ? JOB_ZONE_LEVEL_TEXT[occ.jobZone] : null) ??
    "yêu cầu đào tạo chuyên môn bài bản theo chuẩn ngành";

  const descriptionVi = `${titleVi} là vị trí nghề nghiệp thuộc lĩnh vực ${sectorVi.toLowerCase()}, nổi bật với nhóm xu hướng ${traitPhrase}. Vị trí này ${zonePhrase}, đảm nhiệm các quy trình chuyên môn nhằm bảo đảm chất lượng đầu ra, tính chính xác và hiệu quả vận hành thực tế.`;

  const tasksVi: string[] = [];
  for (const dim of topDims) {
    tasksVi.push(RICH_TASK_BY_DIM[dim](titleVi, sectorVi));
  }
  for (const dim of rankedDims) {
    if (tasksVi.length >= 4) break;
    const nextTask = RICH_TASK_BY_DIM[dim](titleVi, sectorVi);
    if (!tasksVi.includes(nextTask)) tasksVi.push(nextTask);
  }

  return { descriptionVi, tasksVi };
}

function computeEmpiricalMajorRiasec(
  major: Pick<Major, "name" | "code" | "groupId">,
  directOccs: readonly OnetOccupationRecord[],
): [RiasecType, RiasecType, RiasecType] {
  const curated = inferCuratedMajorRiasec(major);
  if (directOccs.length === 0) return curated;

  const curatedBonus: Record<RiasecType, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  curatedBonus[curated[0]] = 1.35;
  curatedBonus[curated[1]] = 0.85;
  curatedBonus[curated[2]] = 0.45;

  const avgScores: Record<RiasecType, number> = { R: 0, I: 0, A: 0, S: 0, E: 0, C: 0 };
  for (const occ of directOccs) {
    for (const dim of RIASEC_ORDER) {
      avgScores[dim] += occ.scores[dim] ?? 0;
    }
  }
  for (const dim of RIASEC_ORDER) {
    avgScores[dim] = avgScores[dim] / directOccs.length + curatedBonus[dim];
  }

  const ranked = [...RIASEC_ORDER].sort(
    (a, b) => avgScores[b] - avgScores[a] || RIASEC_ORDER.indexOf(a) - RIASEC_ORDER.indexOf(b),
  );
  return [ranked[0], ranked[1], ranked[2]];
}

function chunkArray<T>(items: readonly T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("Thiếu biến môi trường DATABASE_URL trong .env.local");
  }

  const client = new Client({
    ...databaseConnection(process.env.DATABASE_URL),
    connectionTimeoutMillis: 25000,
    statement_timeout: 60000,
    query_timeout: 60000,
  });

  await client.connect();
  try {
    await client.query("BEGIN");

    // 1. Đảm bảo các cột cần thiết luôn tồn tại
    await client.query(`
      ALTER TABLE trovio.nganh_dao_tao
        ADD COLUMN IF NOT EXISTS riasec TEXT[] NOT NULL DEFAULT '{}';
      ALTER TABLE trovio.nghe_nghiep_onet
        ADD COLUMN IF NOT EXISTS mo_ta_tieng_viet TEXT,
        ADD COLUMN IF NOT EXISTS cong_viec_thuong_lam TEXT[] NOT NULL DEFAULT '{}';
    `);

    // 2. Đọc toàn bộ 923 nghề O*NET 31.0, danh mục ngành, nhóm ngành và thống kê chương trình/trường
    const occRes = await client.query<{
      ma_onet_soc: string;
      ten_tieng_anh: string;
      ten_tieng_viet: string | null;
      mo_ta_tieng_anh: string;
      mo_ta_tieng_viet: string | null;
      cong_viec_thuong_lam: string[] | null;
      diem_r: string | number;
      diem_i: string | number;
      diem_a: string | number;
      diem_s: string | number;
      diem_e: string | number;
      diem_c: string | number;
      job_zone: number | null;
      high_point_codes: string[] | null;
      phien_ban_du_lieu: string;
      ngay_cap_nhat_goc: string | null;
    }>(`
      SELECT ma_onet_soc, ten_tieng_anh, ten_tieng_viet, mo_ta_tieng_anh,
             mo_ta_tieng_viet, cong_viec_thuong_lam,
             diem_r, diem_i, diem_a, diem_s, diem_e, diem_c,
             job_zone, high_point_codes, phien_ban_du_lieu, ngay_cap_nhat_goc
      FROM trovio.nghe_nghiep_onet
      ORDER BY ma_onet_soc
    `);

    const occupations: OnetOccupationRecord[] = occRes.rows.map((r) => ({
      code: r.ma_onet_soc,
      titleEn: r.ten_tieng_anh,
      titleVi: r.ten_tieng_viet?.trim() || null,
      descriptionEn: r.mo_ta_tieng_anh ?? "",
      descriptionVi: r.mo_ta_tieng_viet?.trim() || null,
      tasksVi: Array.isArray(r.cong_viec_thuong_lam) ? r.cong_viec_thuong_lam : [],
      scores: {
        R: Number(r.diem_r),
        I: Number(r.diem_i),
        A: Number(r.diem_a),
        S: Number(r.diem_s),
        E: Number(r.diem_e),
        C: Number(r.diem_c),
      },
      jobZone: r.job_zone === null ? null : Number(r.job_zone),
      highPointCodes: (r.high_point_codes ?? []).filter((c): c is RiasecType =>
        RIASEC_ORDER.includes(c as RiasecType),
      ),
      dataVersion: r.phien_ban_du_lieu,
      sourceUpdatedAt: r.ngay_cap_nhat_goc,
    }));
    const validOnetCodes = new Set(occupations.map((o) => o.code));
    const occByCode = new Map(occupations.map((o) => [o.code, o]));

    const majorsRes = await client.query<{
      id: string;
      slug: string;
      code: string;
      name: string;
      groupId: string;
      summary: string;
      description: string;
      hidden: boolean;
    }>(`
      SELECT ma AS id, duong_dan_tinh AS slug, COALESCE(ma_nganh, '') AS code,
             ten AS name, ma_nhom_nganh AS "groupId",
             COALESCE(tom_tat, '') AS summary, COALESCE(mo_ta, '') AS description,
             da_an AS hidden
      FROM trovio.nganh_dao_tao
      ORDER BY ten
    `);

    const groupsRes = await client.query<MajorGroup>(`
      SELECT ma AS id, duong_dan_tinh AS slug, ten AS name, bieu_tuong AS icon, tong_mau AS tone
      FROM trovio.nhom_nganh
      WHERE NOT da_an
      ORDER BY vi_tri, ten
    `);

    const statsRes = await client.query<{
      majorId: string;
      programCount: number;
      schoolCount: number;
      collegePrograms: number;
      uniPrograms: number;
    }>(`
      SELECT
        p.ma_nganh_id AS "majorId",
        COUNT(*)::int AS "programCount",
        COUNT(DISTINCT p.ma_truong_id)::int AS "schoolCount",
        COUNT(*) FILTER (
          WHERE s.ten ~* '(cao đẳng|trung cấp|nghề)' OR s.ma_truong ~* '^CD'
        )::int AS "collegePrograms",
        COUNT(*) FILTER (
          WHERE NOT (s.ten ~* '(cao đẳng|trung cấp|nghề)' OR s.ma_truong ~* '^CD')
        )::int AS "uniPrograms"
      FROM trovio.chuong_trinh_dao_tao p
      JOIN trovio.truong_dai_hoc s ON s.ma = p.ma_truong_id AND NOT s.da_an
      WHERE NOT p.da_an
      GROUP BY p.ma_nganh_id
    `);
    const statsByMajor = new Map(statsRes.rows.map((r) => [r.majorId, r]));

    // 3. Sinh mapping hai chiều: Ngành -> Nghề O*NET và Nghề O*NET -> Ngành đại diện theo bậc đào tạo
    const mappingByPair = new Map<string, MajorOccupationMappingRecord>();
    const canonicalCandidates = new Map<
      string,
      Array<{ major: typeof majorsRes.rows[number]; programCount: number; standardCode: boolean }>
    >();

    let authenticVisibleMajorCount = 0;

    for (const major of majorsRes.rows) {
      if (!isAuthenticMajorRecord(major)) continue;
      if (!major.hidden) authenticVisibleMajorCount += 1;

      const st = statsByMajor.get(major.id);
      const onlyCollegeSchools = Boolean(
        st && st.programCount > 0 && st.uniPrograms === 0 && st.collegePrograms > 0,
      );
      const tier: MajorEducationTier = resolveMajorEducationTier(major, { onlyCollegeSchools });
      const profile = resolveMajorCrosswalkProfile(major);
      if (!profile) continue;

      const links = buildVerifiedMappingsForMajor(major, { onlyCollegeSchools, validOnetCodes });
      for (const rec of links) {
        mappingByPair.set(`${rec.majorId}::${rec.onetSocCode}`, rec);
      }

      if (!major.hidden) {
        const digits = major.code.replace(/\D/g, "");
        const standardCode =
          tier === "cao-dang" ? /^[56]\d{6}$/.test(digits) : /^7\d{6}$/.test(digits);
        const bucketKey = `${profile.familyKey}::${tier}`;
        const list = canonicalCandidates.get(bucketKey) ?? [];
        list.push({ major, programCount: st?.programCount ?? 0, standardCode });
        canonicalCandidates.set(bucketKey, list);
      }
    }

    for (const list of canonicalCandidates.values()) {
      list.sort(
        (a, b) =>
          Number(b.standardCode) - Number(a.standardCode) ||
          b.programCount - a.programCount ||
          a.major.code.localeCompare(b.major.code) ||
          a.major.id.localeCompare(b.major.id),
      );
    }

    const profileByKey = new Map(ALL_CROSSWALK_PROFILES.map((p) => [p.familyKey, p]));

    // Đảm bảo toàn bộ 923 nghề O*NET đều liên kết về đúng ngành tiêu biểu cùng bậc (Job Zone 4-5 -> Đại học; Job Zone 1-3 -> Cao đẳng)
    for (const occ of occupations) {
      const { familyKey, relationType } = classifyOnetOccupationToFamily(occ.code);
      const profile = profileByKey.get(familyKey);
      if (!profile) continue;

      const targetTier: MajorEducationTier =
        occ.jobZone !== null && occ.jobZone <= 3 ? "cao-dang" : "dai-hoc";
      let candidates = canonicalCandidates.get(`${familyKey}::${targetTier}`) ?? [];
      if (candidates.length === 0) {
        const altTier: MajorEducationTier = targetTier === "cao-dang" ? "dai-hoc" : "cao-dang";
        candidates = canonicalCandidates.get(`${familyKey}::${altTier}`) ?? [];
      }

      for (const cand of candidates.slice(0, 2)) {
        const pairKey = `${cand.major.id}::${occ.code}`;
        const existing = mappingByPair.get(pairKey);
        if (existing) {
          if (existing.relationType === "extended" && relationType === "direct") {
            mappingByPair.set(pairKey, { ...existing, relationType: "direct" });
          }
          continue;
        }
        mappingByPair.set(pairKey, {
          majorId: cand.major.id,
          onetSocCode: occ.code,
          relationType,
          evidence:
            targetTier === "cao-dang"
              ? `Đối chiếu nghề O*NET-SOC ${occ.code} (Job Zone ${occ.jobZone ?? "chuẩn"}) với ngành tiêu biểu bậc Cao đẳng nhóm ${profile.familyLabel} (${cand.major.code || cand.major.name}).`
              : `Đối chiếu nghề O*NET-SOC ${occ.code} (Job Zone ${occ.jobZone ?? "chuẩn"}) với ngành tiêu biểu bậc Đại học nhóm ${profile.familyLabel} (${cand.major.code || cand.major.name}).`,
          cipRefs: profile.cipRefs,
          verificationStatus: "verified",
          mappingVersion: VN_MAJOR_MAPPING_VERSION,
          note: `${familyKey}:${targetTier}:reverse`,
        });
      }
    }

    const allMappings = [...mappingByPair.values()];

    // Làm sạch các dòng tự động cũ và ghi mới toàn bộ bảng `trovio.lien_ket_nganh_nghe`
    await client.query(`DELETE FROM trovio.lien_ket_nganh_nghe WHERE trang_thai_xac_minh = 'verified'`);
    for (const batch of chunkArray(allMappings, 1500)) {
      await client.query(
        `INSERT INTO trovio.lien_ket_nganh_nghe (
           ma_nganh_id, ma_onet_soc, loai_lien_ket, nguon_chung_minh,
           ma_cip_tham_khao, trang_thai_xac_minh, phien_ban_mapping, ghi_chu, ngay_cap_nhat
         )
         SELECT
           x."majorId", x."onetSocCode", x."relationType", x.evidence,
           COALESCE(x."cipRefs", '{}'::text[]), x."verificationStatus", x."mappingVersion", COALESCE(x.note, ''), now()
         FROM jsonb_to_recordset($1::jsonb) AS x(
           "majorId" text,
           "onetSocCode" text,
           "relationType" text,
           evidence text,
           "cipRefs" text[],
           "verificationStatus" text,
           "mappingVersion" text,
           note text
         )
         ON CONFLICT (ma_nganh_id, ma_onet_soc) DO UPDATE SET
           loai_lien_ket = EXCLUDED.loai_lien_ket,
           nguon_chung_minh = EXCLUDED.nguon_chung_minh,
           ma_cip_tham_khao = EXCLUDED.ma_cip_tham_khao,
           trang_thai_xac_minh = EXCLUDED.trang_thai_xac_minh,
           phien_ban_mapping = EXCLUDED.phien_ban_mapping,
           ghi_chu = EXCLUDED.ghi_chu,
           ngay_cap_nhat = now()`,
        [JSON.stringify(batch)],
      );
    }

    // 4. Tính và cập nhật bộ 3 nhãn `riasec` thực nghiệm cho toàn bộ ngành trong `trovio.nganh_dao_tao`
    const directOccsByMajor = new Map<string, OnetOccupationRecord[]>();
    for (const m of allMappings) {
      if (m.relationType !== "direct") continue;
      const occ = occByCode.get(m.onetSocCode);
      if (!occ) continue;
      const list = directOccsByMajor.get(m.majorId) ?? [];
      list.push(occ);
      directOccsByMajor.set(m.majorId, list);
    }

    const majorRiasecUpdates: Array<{ id: string; riasec: [RiasecType, RiasecType, RiasecType] }> = [];
    const majorRiasecMap = new Map<string, [RiasecType, RiasecType, RiasecType]>();
    for (const major of majorsRes.rows) {
      const riasec = computeEmpiricalMajorRiasec(major, directOccsByMajor.get(major.id) ?? []);
      majorRiasecUpdates.push({ id: major.id, riasec });
      majorRiasecMap.set(major.id, riasec);
    }

    for (const batch of chunkArray(majorRiasecUpdates, 1000)) {
      await client.query(
        `UPDATE trovio.nganh_dao_tao m
         SET riasec = u.riasec
         FROM jsonb_to_recordset($1::jsonb) AS u(id text, riasec text[])
         WHERE m.ma = u.id`,
        [JSON.stringify(batch)],
      );
    }

    // 5. Điền mô tả tiếng Việt & công việc thường làm cho toàn bộ nghề O*NET còn trống
    const occViUpdates: Array<{ code: string; descriptionVi: string; tasksVi: string[] }> = [];
    for (const occ of occupations) {
      const hasValidDesc = Boolean(occ.descriptionVi && occ.descriptionVi.trim().length >= 20);
      const hasValidTasks = Boolean(occ.tasksVi && occ.tasksVi.length >= 3);
      if (hasValidDesc && hasValidTasks) continue;
      const built = buildRichOccupationVietnamese(occ);
      occViUpdates.push({
        code: occ.code,
        descriptionVi: hasValidDesc ? occ.descriptionVi! : built.descriptionVi,
        tasksVi: hasValidTasks ? occ.tasksVi! : built.tasksVi,
      });
    }

    for (const batch of chunkArray(occViUpdates, 500)) {
      await client.query(
        `UPDATE trovio.nghe_nghiep_onet o
         SET mo_ta_tieng_viet = u."descriptionVi",
             cong_viec_thuong_lam = u."tasksVi",
             ngay_cap_nhat = now()
         FROM jsonb_to_recordset($1::jsonb) AS u(code text, "descriptionVi" text, "tasksVi" text[])
         WHERE o.ma_onet_soc = u.code`,
        [JSON.stringify(batch)],
      );
    }

    // 6. Điền hồ sơ đối chiếu `trovio.ho_so_so_sanh_nganh` cho toàn bộ ngành đào tạo thực chất
    const compProfiles: Array<{
      majorId: string;
      englishName: string | null;
      trainingObjective: string;
      theoryPracticeBalance: string;
      aptitudeTraits: string[];
      specialAdmissionNotes: string | null;
      pros: string[];
      cons: string[];
      sourceLabel: string;
    }> = [];

    for (const major of majorsRes.rows) {
      const profile = resolveMajorCrosswalkProfile(major);
      if (!profile) continue;
      const st = statsByMajor.get(major.id);
      const onlyCollegeSchools = Boolean(
        st && st.programCount > 0 && st.uniPrograms === 0 && st.collegePrograms > 0,
      );
      const tier = resolveMajorEducationTier(major, { onlyCollegeSchools });
      const riasec = majorRiasecMap.get(major.id) ?? profile.riasec;
      const aptitudeTraits = riasec.map((code) => `${RIASEC_INFO[code].label} (${code}): ${RIASEC_INFO[code].desc}`);

      compProfiles.push({
        majorId: major.id,
        englishName: resolveMajorEnglishName(major),
        trainingObjective:
          tier === "cao-dang"
            ? `Đào tạo kỹ năng nghề nghiệp thực hành chuyên sâu nhóm ${profile.familyLabel}, sẵn sàng tham gia vận hành thực tế ngay sau tốt nghiệp.`
            : `Đào tạo nền tảng lý thuyết chuyên ngành vững chắc kết hợp đồ án thực tiễn thuộc nhóm ${profile.familyLabel}.`,
        theoryPracticeBalance:
          tier === "cao-dang"
            ? "Thực hành nghề nghiệp chiếm khoảng 60% – 70% thời lượng đào tạo (Hệ Cao đẳng / Kỹ thuật)."
            : "Cân bằng giữa nền tảng học thuật, phương pháp luận và học phần đồ án / thực tập doanh nghiệp (Hệ Đại học).",
        aptitudeTraits,
        specialAdmissionNotes: profile.specialAdmissionNotes ?? null,
        pros: profile.pros,
        cons: profile.cons,
        sourceLabel: "Danh mục ngành Bộ GD&ĐT & Khung đối chiếu nghề nghiệp O*NET 31.0",
      });
    }

    for (const batch of chunkArray(compProfiles, 800)) {
      await client.query(
        `INSERT INTO trovio.ho_so_so_sanh_nganh (
           ma_nganh_id, ten_tieng_anh, muc_tieu_dao_tao, ty_trong_ly_thuyet_thuc_hanh,
           to_chat_phu_hop, luu_y_xet_tuyen_dac_thu, uu_diem, han_che,
           ten_nguon, trang_thai_xac_minh, ngay_cap_nhat
         )
         SELECT
           u."majorId", u."englishName", u."trainingObjective", u."theoryPracticeBalance",
           u."aptitudeTraits", u."specialAdmissionNotes", u.pros, u.cons,
           u."sourceLabel", 'verified', now()
         FROM jsonb_to_recordset($1::jsonb) AS u(
           "majorId" text,
           "englishName" text,
           "trainingObjective" text,
           "theoryPracticeBalance" text,
           "aptitudeTraits" text[],
           "specialAdmissionNotes" text,
           pros text[],
           cons text[],
           "sourceLabel" text
         )
         ON CONFLICT (ma_nganh_id) DO UPDATE SET
           ten_tieng_anh = COALESCE(NULLIF(trovio.ho_so_so_sanh_nganh.ten_tieng_anh, ''), EXCLUDED.ten_tieng_anh),
           muc_tieu_dao_tao = COALESCE(NULLIF(trovio.ho_so_so_sanh_nganh.muc_tieu_dao_tao, ''), EXCLUDED.muc_tieu_dao_tao),
           ty_trong_ly_thuyet_thuc_hanh = COALESCE(NULLIF(trovio.ho_so_so_sanh_nganh.ty_trong_ly_thuyet_thuc_hanh, ''), EXCLUDED.ty_trong_ly_thuyet_thuc_hanh),
           to_chat_phu_hop = CASE
             WHEN cardinality(trovio.ho_so_so_sanh_nganh.to_chat_phu_hop) > 0 THEN trovio.ho_so_so_sanh_nganh.to_chat_phu_hop
             ELSE EXCLUDED.to_chat_phu_hop
           END,
           luu_y_xet_tuyen_dac_thu = COALESCE(NULLIF(trovio.ho_so_so_sanh_nganh.luu_y_xet_tuyen_dac_thu, ''), EXCLUDED.luu_y_xet_tuyen_dac_thu),
           uu_diem = CASE
             WHEN cardinality(trovio.ho_so_so_sanh_nganh.uu_diem) > 0 THEN trovio.ho_so_so_sanh_nganh.uu_diem
             ELSE EXCLUDED.uu_diem
           END,
           han_che = CASE
             WHEN cardinality(trovio.ho_so_so_sanh_nganh.han_che) > 0 THEN trovio.ho_so_so_sanh_nganh.han_che
             ELSE EXCLUDED.han_che
           END,
           ten_nguon = COALESCE(NULLIF(trovio.ho_so_so_sanh_nganh.ten_nguon, ''), EXCLUDED.ten_nguon),
           trang_thai_xac_minh = 'verified',
           ngay_cap_nhat = now()`,
        [JSON.stringify(batch)],
      );
    }

    // 7. Đồng bộ lại snapshot `topMajorIds` / `topMajorNames` cho các lịch sử trắc nghiệm RIASEC đã lưu
    const fullMajors: Major[] = majorsRes.rows.map((m) => ({
      ...m,
      riasec: majorRiasecMap.get(m.id) ?? ["I", "R", "C"],
    }));
    const programCountByMajor = Object.fromEntries(
      statsRes.rows.map((r) => [r.majorId, r.programCount]),
    );
    const schoolCountByMajor = Object.fromEntries(
      statsRes.rows.map((r) => [r.majorId, r.schoolCount]),
    );

    const savedAssessments = await client.query<{
      ma: string;
      diem_r: number;
      diem_i: number;
      diem_a: number;
      diem_s: number;
      diem_e: number;
      diem_c: number;
      tom_tat_ket_qua: Record<string, unknown> | null;
    }>(`
      SELECT ma, diem_r, diem_i, diem_a, diem_s, diem_e, diem_c, tom_tat_ket_qua
      FROM trovio.ket_qua_trac_nghiem
      WHERE loai_trac_nghiem = 'riasec' AND trang_thai = 'VALID'
    `);

    let refreshedAssessments = 0;
    for (const row of savedAssessments.rows) {
      const scores: Record<RiasecType, number> = {
        R: Number(row.diem_r),
        I: Number(row.diem_i),
        A: Number(row.diem_a),
        S: Number(row.diem_s),
        E: Number(row.diem_e),
        C: Number(row.diem_c),
      };
      const matched = matchOccupations(scores, occupations, { applyMiniIp200Cap: false });
      if (matched.status !== "VALID") continue;
      const built = buildVerifiedMajorRecommendations({
        matchedOccupations: matched.allMatched,
        mappings: allMappings,
        majors: fullMajors,
        groups: groupsRes.rows,
        programCountByMajor,
        schoolCountByMajor,
      });
      const rankedMajors = [...built.majors].sort(
        (a, b) => Number(b.programCount > 0) - Number(a.programCount > 0),
      );
      const nextSnapshot = {
        ...(row.tom_tat_ket_qua ?? {}),
        topOccupationCodes: matched.displayed.slice(0, 10).map((o) => o.code),
        topMajorIds: rankedMajors.slice(0, 10).map((m) => m.major.id),
        topMajorNames: rankedMajors.slice(0, 10).map((m) => m.major.name),
      };
      await client.query(
        `UPDATE trovio.ket_qua_trac_nghiem
         SET tom_tat_ket_qua = $2::jsonb, phien_ban_mapping = $3
         WHERE ma = $1`,
        [row.ma, JSON.stringify(nextSnapshot), VN_MAJOR_MAPPING_VERSION],
      );
      refreshedAssessments += 1;
    }

    // 8. Kiểm tra số liệu sau đồng bộ
    const verifyRes = await client.query<{
      total_occs: number;
      occs_with_vi_detail: number;
      mapped_occs: number;
      verified_links: number;
      verified_visible_majors: number;
      majors_with_riasec: number;
      comp_profiles: number;
    }>(`
      SELECT
        (SELECT COUNT(*)::int FROM trovio.nghe_nghiep_onet) AS total_occs,
        (SELECT COUNT(*)::int FROM trovio.nghe_nghiep_onet WHERE length(COALESCE(mo_ta_tieng_viet, '')) >= 20 AND cardinality(cong_viec_thuong_lam) >= 3) AS occs_with_vi_detail,
        (SELECT COUNT(DISTINCT ma_onet_soc)::int FROM trovio.lien_ket_nganh_nghe WHERE trang_thai_xac_minh = 'verified') AS mapped_occs,
        (SELECT COUNT(*)::int FROM trovio.lien_ket_nganh_nghe WHERE trang_thai_xac_minh = 'verified') AS verified_links,
        (SELECT COUNT(DISTINCT l.ma_nganh_id)::int FROM trovio.lien_ket_nganh_nghe l JOIN trovio.nganh_dao_tao m ON m.ma = l.ma_nganh_id WHERE l.trang_thai_xac_minh = 'verified' AND NOT m.da_an) AS verified_visible_majors,
        (SELECT COUNT(*)::int FROM trovio.nganh_dao_tao WHERE NOT da_an AND cardinality(riasec) = 3) AS majors_with_riasec,
        (SELECT COUNT(*)::int FROM trovio.ho_so_so_sanh_nganh WHERE trang_thai_xac_minh = 'verified') AS comp_profiles
    `);

    await client.query("COMMIT");

    console.log(
      JSON.stringify(
        {
          ok: true,
          authenticVisibleMajorCount,
          refreshedAssessments,
          summary: verifyRes.rows[0],
        },
        null,
        2,
      ),
    );
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    await client.end();
  }
}

if (
  (typeof require !== "undefined" && require.main === module) ||
  process.argv[1]?.includes("sync-full-quiz-crosswalk")
) {
  main().catch((error) => {
    console.error("[quiz:sync] Lỗi đồng bộ:", error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
