import pathlib
p = pathlib.Path(r'web/components/manage/manage-job-view.tsx')
lines = p.read_text().splitlines(keepends=True)

# Remove imports
for i, line in enumerate(lines):
    if 'import type { JobCategory, JobLocation, JobType }' in line:
        del lines[i]
        break
for i, line in enumerate(lines):
    if 'import EditJobForm from' in line:
        del lines[i]
        break

# Remove the categories/types/locations fetch block and jobData
start = None
for i, line in enumerate(lines):
    if 'const [{ data: categories }, { data: types }, { data: locations }]' in line:
        start = i
        break
if start is not None:
    end = None
    for i in range(start, len(lines)):
        if lines[i].strip() == '};' and i > start:
            end = i
            break
    if end is not None:
        del_end = end + 1
        if del_end < len(lines) and lines[del_end].strip() == '':
            del_end += 1
        del lines[start:del_end]

p.write_text(''.join(lines))
print('cleanup: ok')