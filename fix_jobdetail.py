import pathlib
p = pathlib.Path(r'web/components/jobs/job-detail-view.tsx')
lines = p.read_text().splitlines(keepends=True)

# 1. Add returnUrl parameter after preview = false (line 132, index 131)
lines.insert(132, '  returnUrl,\n')

# 2. Add returnUrl?: string; in the type definition after preview?: boolean;
for i, line in enumerate(lines):
    if '    preview?: boolean;' in line:
        lines.insert(i+1, '    returnUrl?: string;\n')
        break

# 3. Update the back button returnUrl logic
for i, line in enumerate(lines):
    if 'const returnUrl =' in line:
        lines[i] = '            const returnUrlValue =\n'
        lines[i+1] = 'returnUrl ?? sessionStorage.getItem("jobs-return-url") || "/jobs";\n'
        break

# 4. Update router.push(returnUrl) to router.push(returnUrlValue)
for i, line in enumerate(lines):
    if 'router.push(returnUrl)' in line:
        lines[i] = '            router.push(returnUrlValue);\n'
        break

p.write_text(''.join(lines))
print('ok')