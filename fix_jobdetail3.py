import pathlib
p = pathlib.Path(r'web/components/jobs/job-detail-view.tsx')
lines = p.read_text().splitlines(keepends=True)

# Add router.push(returnUrlValue); after the returnUrlValue line
for i, line in enumerate(lines):
    if '(returnUrl ?? sessionStorage.getItem("jobs-return-url")) ||' in line:
        # The next line should be "/jobs";"
        # Insert router.push after the "/jobs"; line
        if i+1 < len(lines) and '/jobs";' in lines[i+1]:
            lines.insert(i+2, '            router.push(returnUrlValue);\n')
        break

p.write_text(''.join(lines))
print('jobdetail: ok')