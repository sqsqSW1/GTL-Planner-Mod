from local import *
def build(test=False):
 lock=json.loads(P('package-lock.json').read_text(encoding='utf8'))
 if not (version==lock['version']==lock['packages']['']['version'] and
         f'version="{version}"' in P('resources/META-INF/mods.toml').read_text(encoding='utf8') and
         f'GTL Planner  {version} ' in P('src/BoardScreen.java').read_text(encoding='utf8')):
  raise SystemExit('Version mismatch: package / lock / mods.toml / UI')
 if not test and '--harness' not in sys.argv and P('dist/SHA256SUMS.txt').exists():
  raise SystemExit('Release sealed. Start the next version in a fresh project directory.')
 P('dist').mkdir(exist_ok=True);P('work').mkdir(exist_ok=True)
 cache=P("resources/runtime");cache.mkdir(exist_ok=True)
 idx=[]
 for f in sorted(P('runtime').glob('*.jar')):
  data=f.read_bytes();idx.append(f.name+' '+hashlib.sha256(data).hexdigest())
  dst=cache/(f.name+'.bin')
  if not dst.exists() or dst.read_bytes()!=data:dst.write_bytes(data)
 assert len(idx)==5 and idx==P('runtime.lock').read_text().splitlines(), 'Check runtime.lock'
 P('resources/engine.index').write_text('\n'.join(idx))
 out=P('work/classes')
 if out.exists():shutil.rmtree(out)
 out.mkdir(exist_ok=True)
 src=[P('src/RuntimeEngine.java'),P('src/SimplexKernel.java'),P('tests/EngineTest.java')] if test else list(P('src').glob('*.java'))
 if not test and '--harness' in sys.argv:src.append(P('tests/WorldHarness.java' if '--world' in sys.argv else 'tests/Harness.java'))
 if not test and '--harness' in sys.argv and '--world' in sys.argv:src.append(P('tests/MachineProbe.java'))
 if '--combined' in sys.argv:
  if test or '--harness' not in sys.argv or '--world' not in sys.argv:raise SystemExit('Use --harness --world --combined')
  src.append(P('tests/TransferQA.java'))
 flags=['-encoding','UTF-8','-proc:none','--release','17','-cp',cp(),'-d',str(out)]+list(map(str,src))
 P('work/compile.args').write_text('\n'.join('"'+x.replace('\\','/')+'"' for x in flags),encoding='utf8')
 subprocess.run(['javac','-J-Dfile.encoding=UTF-8','@work/compile.args'],check=True)
 if test:
  gson=next((lib/'com/google/code/gson/gson').rglob('gson-*.jar'))
  subprocess.run(['java','-Xmx1600m','-Dfile.encoding=UTF-8','-cp',os.pathsep.join([str(out),'resources',str(gson)]),'gtl.planner.EngineTest'],check=True)
  return
 target=jar if '--harness' not in sys.argv else P('work/gtlplanner-test.jar')
 with zipfile.ZipFile(target,'w',zipfile.ZIP_DEFLATED,compresslevel=3) as z:
  ids=sorted({r['id'] for r in json.loads(P('resources/data/gtl-recipes.json').read_text(encoding='utf-8-sig'))})
  z.writestr('data/recipe-ids.txt','\n'.join(ids))
  for base in [out,P('resources')]:
   for f in base.rglob('*'):
    if f.is_file() and not f.name.startswith(('EngineTest','UiLogicTest')) and ('--harness' in sys.argv or 'Harness' not in f.name):
     z.write(f,f.relative_to(base).as_posix(),compress_type=zipfile.ZIP_STORED if f.suffix=='.bin' else zipfile.ZIP_DEFLATED)
 print(target,target.stat().st_size)
if __name__=='__main__':build('--test' in sys.argv)



