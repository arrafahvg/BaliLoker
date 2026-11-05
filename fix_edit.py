import pathlib
p = pathlib.Path(r'web/app/manage/job/[token]/edit/page.tsx')
s = p.read_text()

# Add Link and ArrowLeft imports
old_import = "import { notFound } from \"next/navigation\";"
new_import = "import { notFound, useRouter } from \"next/navigation\";\nimport Link from \"next/link\";\nimport { ArrowLeft } from \"lucide-react\";"
assert old_import in s
s = s.replace(old_import, new_import)

# Add back button before EditJobForm
old_return = '''  return (
    <div className="container-page py-8">
      <EditJobForm'''
new_return = '''  const router = useRouter();

  return (
    <div className="container-page py-8">
      <div className="mb-4">
        <Link href={`/manage/job/${token}`} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary">
          <ArrowLeft className="h-4 w-4" /> Back to job management
        </Link>
      </div>
      <EditJobForm'''
assert old_return in s
s = s.replace(old_return, new_return)

p.write_text(s)
print('edit page: ok')