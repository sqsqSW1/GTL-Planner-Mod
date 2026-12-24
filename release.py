from local import *
src=P('dist')/f'GTL-Planner-{version}-source.zip'
if src.exists() or P('dist/SHA256SUMS.txt').exists():
 raise SystemExit('Release exists. Use a new version directory.')
with zipfile.ZipFile(jar) as z:
 assert f'version="{version}"' in z.read('META-INF/mods.toml').decode()
 assert 'gtl/planner/SimplexKernel.class' in z.namelist() and 'gtl/planner/PlanFiles.class' in z.namelist()
 assert z.read('data/recipe-ids.txt').decode().splitlines()==sorted(r['id'] for r in json.loads(z.read('data/gtl-recipes.json')))
 assert all(not n.endswith('Test.class') and 'EditBench' not in n for n in z.namelist())
 assert z.testzip() is None
 assert not any("Harness" in n or 'EngineTest' in n or 'UiLogicTest' in n or 'TransferQA' in n or 'MachineProbe' in n or n.startswith(('work/','saves/','mods/')) for n in z.namelist())
 assert all(n in z.namelist() for n in ['META-INF/mods.toml','gtl/planner/JeiLink.class','data/gtl-recipes.json','notices/GTCB-MIT.txt','planner.js'])
 for tested in [P('work/gtlplanner-test.jar'),P('work/world-test.jar')]:
  if not tested.exists():continue
  with zipfile.ZipFile(tested) as t:
   for n in z.namelist():
    if n.endswith(('.class','.js','.json','.bin','.toml','.txt')):assert z.read(n)==t.read(n),n
 print('CRC verified, no tests, production code matches tested jar')
with zipfile.ZipFile(src,'x',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for folder in ['src','core','resources','tests','docs']:
  for f in P(folder).rglob('*'):
   if f.is_file() and not set(f.parts)&{'__pycache__','node_modules','runtime'}:z.write(f)
 for n in ['README.md','local.py','build.py','deps.py','bundle.ps1','package.json','package-lock.json','vitest.config.js','runtime.lock','.gitignore','release.py','regression.py','ui.py','bench.py']:
  z.write(n)
with zipfile.ZipFile(src) as z:assert z.testzip() is None
shutil.copy('docs/使用与注意事项.md','dist/使用说明.md')
P('dist/SHA256SUMS.txt').write_text(''.join(hashlib.sha256(p.read_bytes()).hexdigest()+'  '+p.name+'\n' for p in [jar,src]))
print(P('dist/SHA256SUMS.txt').read_text())
