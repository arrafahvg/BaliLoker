import pathlib
p = pathlib.Path(r'web/app/manage/job/[token]/preview/page.tsx')
s = p.read_text()

# Update JobDetailView usage to pass returnUrl
old = '<JobDetailView job={preview} relatedJobs={[]} preview />'
new = '<JobDetailView job={preview} relatedJobs={[]} preview returnUrl={`/manage/job/${token}`} />'
assert old in s
s = s.replace(old, new)

# Update query to also get status
old_select = '.select("id")'
new_select = '.select("id, status")'
assert old_select in s
s = s.replace(old_select, new_select)

# Show Edit job link only when status is PENDING_PAYMENT
old_edit_link = '''          <Link href={`/manage/job/${token}/edit`} className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-amber-900 underline hover:text-amber-700 dark:text-amber-200">
            Edit job
          </Link>'''
new_edit_link = '''          {job.status === "PENDING_PAYMENT" && (
            <Link href={`/manage/job/${token}/edit`} className="ml-auto inline-flex items-center gap-1 text-sm font-medium text-amber-900 underline hover:text-amber-700 dark:text-amber-200">
              Edit job
            </Link>
          )}'''
assert old_edit_link in s
s = s.replace(old_edit_link, new_edit_link)

p.write_text(s)
print('preview page: ok')