import pathlib
p = pathlib.Path(r'web/components/manage/manage-job-view.tsx')
s = p.read_text()

# 1. Replace button section
old_button = '''            <div className="mt-3">
              {j.status === "PUBLISHED" ? (
              <a className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" href={`/jobs/${j.slug}`} target="_blank" rel="noopener noreferrer">View Live Job</a>
            ) : (
              <a className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" href={`/manage/job/${token}/preview`} target="_blank" rel="noopener noreferrer">Preview & Edit</a>
            )}
            </div>'''
new_button = '''            <div className="mt-3">
              {j.status === "PUBLISHED" ? (
                <a className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" href={`/jobs/${j.slug}`} target="_blank" rel="noopener noreferrer">View Live Job</a>
              ) : j.status === "PENDING_PAYMENT" ? (
                <a className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" href={`/manage/job/${token}/preview`} target="_blank" rel="noopener noreferrer">Preview & Edit</a>
              ) : (
                <a className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground" href={`/manage/job/${token}/preview`} target="_blank" rel="noopener noreferrer">Preview</a>
              )}
            </div>'''
assert old_button in s
s = s.replace(old_button, new_button)

# 2. Add CHANGES_REQUESTED section after the status card closing div
old_after_card = '''          </div>
          {j.status !== "PUBLISHED" && ('''
new_after_card = '''          </div>

          {j.status === "CHANGES_REQUESTED" && j.rejection_reason && (
            <div className="rounded-2xl border border-orange-200 bg-orange-50 p-5">
              <h3 className="font-heading text-sm font-bold text-orange-800">{t("manage_requested_changes")}</h3>
              <p className="mt-1 text-sm text-orange-700">{j.rejection_reason}</p>
              <Link
                href={`/manage/job/${token}/edit`}
                className="mt-3 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground"
              >
                Edit job
              </Link>
            </div>
          )}

          {j.status !== "PUBLISHED" && j.status !== "CHANGES_REQUESTED" && ('''
assert old_after_card in s
s = s.replace(old_after_card, new_after_card)

# 3. Close the extra condition - find the closing of the details card block
# The block now opens with {j.status !== "PUBLISHED" && j.status !== "CHANGES_REQUESTED" && (
# and needs to close with )} after the details card </div>
old_close = '''              {j.rejection_reason && j.status === "REJECTED" && <p><strong>{t("manage_rejection_reason")}:</strong> {j.rejection_reason}</p>}
            </div>
          )}'''
new_close = '''              {j.rejection_reason && j.status === "REJECTED" && <p><strong>{t("manage_rejection_reason")}:</strong> {j.rejection_reason}</p>}
            </div>
          )}'''
# This one is already correct, no change needed for closing

p.write_text(s)
print('manage page: ok')