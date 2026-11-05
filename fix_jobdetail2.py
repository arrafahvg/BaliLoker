import pathlib
p = pathlib.Path(r'web/components/jobs/job-detail-view.tsx')
lines = p.read_text().splitlines(keepends=True)

# Add returnUrl?: string; after preview?: boolean;
for i, line in enumerate(lines):
    if line.strip() == 'preview?: boolean;':
        lines.insert(i+1, '    returnUrl?: string;\n')
        break

# Fix ?? and || precedence
for i, line in enumerate(lines):
    if 'returnUrl ?? sessionStorage.getItem' in line:
        lines[i] = lines[i].replace(
            'returnUrl ?? sessionStorage.getItem("jobs-return-url") || "/jobs";',
            '(returnUrl ?? sessionStorage.getItem("jobs-return-url")) || "/jobs";'
        )
        break

p.write_text(''.join(lines))
print('jobdetail: ok')