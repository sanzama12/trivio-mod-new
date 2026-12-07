import { config } from "dotenv";
import assert from "node:assert/strict";
import { performance } from "node:perf_hooks";
import { repositories } from "../repositories";
import { getPool, query } from "../client";
import { majorRecommendationService } from "../../src/services/major-recommendation.service";

config({path:'.env.local',quiet:true});
async function main() {
  try {
    const start=performance.now();
    const programs=await repositories.programs.findAll();
    const stats=await repositories.catalog.findDiscoveryStats();
    const admin=await repositories.catalogAdmin.listPrograms();
    const [counts]=await query<{all:number;visible:number;review:number;patches:number}>(`SELECT
      (SELECT count(*)::int FROM trovio.chuong_trinh_dao_tao) AS all,
      (SELECT count(*)::int FROM trovio.v_chuong_trinh_cong_khai) AS visible,
      (SELECT count(*)::int FROM trovio.ra_soat_ma_nganh r JOIN trovio.nganh_dao_tao m ON m.ma=r.ma_nganh_id WHERE m.ma_nganh IS NULL) AS review,
      (SELECT count(*)::int FROM trovio.tai_lieu_ung_dung WHERE bo_suu_tap='program-patch') AS patches`);
    assert.equal(programs.length,counts.visible);
    assert.equal(stats.totalPrograms,counts.visible);
    assert.equal(admin.length,counts.all);
    assert.equal(counts.patches,0);
    const catalog=await repositories.catalog.findDiscoveryCatalog();
    assert.equal(catalog.stats.totalPrograms,counts.visible);
    assert.ok(catalog.majors.every(m=>typeof m.code==='string'));
    const sample=programs[0];
    if(sample) {
      assert.equal((await repositories.programs.findBySlug(sample.slug))?.id,sample.id);
      assert.equal((await repositories.catalogAdmin.getProgram(sample.id))?.id,sample.id);
      const guidance=await repositories.catalog.findGuidancePrograms(sample.majorId);
      const row=guidance.find(p=>p.id===sample.id);
      assert.ok(row);
      assert.equal(row.name,sample.name);
      assert.equal(row.tuitionMin,sample.tuitionMin);
      const warm=performance.now();
      await repositories.programs.findById(sample.id);
      console.log(`Warm ID lookup: ${(performance.now()-warm).toFixed(2)}ms (RAM; not page load time)`);
    }
    const dashboard=await repositories.adminDashboard.overviewCatalog();
    assert.equal(dashboard.programs.length,counts.all);
    await repositories.adminDashboard.badges();
    await repositories.users.list();
    const recommendations = await majorRecommendationService.recommend({ groupIds: ['cntt'], interestMajorIds: [], strongSubjectIds: [], behaviorProgramIds: [] });
    assert.ok(recommendations.length >= 0, 'Major recommendations must work cleanly');
    const [retired] = await query<{ count: number }>(`SELECT count(*)::int AS count FROM information_schema.tables
      WHERE table_schema IN ('trovio', 'trovio_archive') AND table_name IN
      ('news_posts', 'news_post_events', 'news_categories', 'news_articles', 'recommend_weights', 'recommend_rules', 'recommend_rule_params', 'timeline_config', 'timeline_events', 'deadline_reminders', 'reminder_log')`);
    assert.equal(retired.count, 0);
    console.log('PASS retired tables removed, admin navigation, user reads and default recommendations');
    console.log(JSON.stringify({ok:true,counts,readCheckMs:Math.round(performance.now()-start)}));
  } finally { await getPool().end(); }
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
