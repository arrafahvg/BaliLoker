import pathlib
p = pathlib.Path(r'web/components/jobs/job-detail-view.tsx')
lines = p.read_text().splitlines(keepends=True)

# Find the function signature lines
for i, line in enumerate(lines):
    if 'export default function JobDetailView({' in line:
        # Lines i through i+12 should be the signature
        print(f'Found at line {i+1}')
        for j in range(i, min(i+15, len(lines))):
            print(f'{j+1}: {repr(lines[j])}')
        break