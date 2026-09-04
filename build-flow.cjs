const fs = require("fs");
const path = "c:/Users/user/Documents/BaliLoker/";
function write(file, content) { fs.writeFileSync(path + file, content, "utf8"); console.log("wrote " + file); }

// 1) Post-job route: add risk detection after submission
let postjob = fs.readFileSync(path + "web/app/api/post-job/route.ts", "utf8");
postjob = postjob.replace(
  `import { getCategoryBySlug, getJobTypeByName, getLocationBySlug } from "@/lib/repositories/posting";`,
  `import { getCategoryBySlug, getJobTypeByName, getLocationBySlug } from "@/lib/repositories/posting";\nimport { detectRiskSignals, persistRiskFlags } from "@/lib/risk";`
);
postjob = postjob.replace(
  `    return NextResponse.json({\n      ok: true,\n      submissionId: result.submissionId,\n      managementToken: result.managementToken,\n      amountIdr: result.amountIdr,\n      packageCode: result.packageCode,\n    });`,
  `    // Auto-detect risk signals (§26) and persist warnings for admin review.
    const flags = detectRiskSignals({ title, salaryMin, salaryMax, contactEmail });
    if (flags.length) {
      try { await persistRiskFlags(result.jobId, flags); } catch { /* non-blocking */ }
    }

    return NextResponse.json({
      ok: true,
      jobId: result.jobId,
      submissionId: result.submissionId,
      managementToken: result.managementToken,
      amountIdr: result.amountIdr,
      packageCode: result.packageCode,
    });`
);
fs.writeFileSync(path + "web/app/api/post-job/route.ts", postjob, "utf8");
console.log("updated post-job route");

// 2) Admin actions: add flagJobAction
let actions = fs.readFileSync(path + "web/app/admin/(dashboard)/actions.ts", "utf8");
actions = actions.replace(
  `import { requestRefundForPayment } from "@/lib/payment/webhook";`,
  `import { requestRefundForPayment } from "@/lib/payment/webhook";\nimport { flagJob } from "@/lib/risk";`
);
const flagAction = `
export async function flagJobAction(_: ModerationResult, formData: FormData): Promise<ModerationResult> {
  const admin = await requireAdmin("moderation");
  const jobId = String(formData.get("jobId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  if (!jobId) return { error: "Missing job identifier." };
  if (!reason) return { error: "A flag reason is required." };
  const { data: job } = await supabaseAdmin
    .from("jobs").select("id, status").eq("id", jobId).maybeSingle();
  if (!job) return { error: "Job not found." };
  await flagJob(jobId, admin.id, reason);
  await supabaseAdmin.from("audit_logs").insert({
    admin_id: admin.id, action: "HIDE_JOB", entity: "job", entity_id: jobId,
    new_value: { flag: "MANUAL_FLAG", reason },
  });
  revalidatePath("/admin");
  return { success: "Job flagged for review." };
}

`;
actions = actions.replace("/** Admin logout", flagAction + "/** Admin logout");
fs.writeFileSync(path + "web/app/admin/(dashboard)/actions.ts", actions, "utf8");
console.log("added flagJobAction");
