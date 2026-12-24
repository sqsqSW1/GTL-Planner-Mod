import os,json,shutil,sys,re,subprocess,hashlib,zipfile
from pathlib import Path as P
root=P(__file__).resolve().parent
os.chdir(root)
mc=P(os.environ.get("GTL_INSTANCE",r"F:\PCL 正式版 2.10.0\.minecraft\versions\GTL 1.4.5.5"))
home=mc.parents[1]
lib=home/'libraries'
j=json.loads((mc/(mc.name+'.json')).read_text(encoding='utf-8-sig'))
def path(n):
 g,a,v,*cl=n.split(':')
 return lib/g.replace('.','/')/a/v/('-'.join([a,v]+cl)+'.jar')
def libs():
 files=[]
 for l in j['libraries']:
  n=l['name']
  if 'objc-bridge' in n or 'linux' in n:continue
  if 'natives-' in n and not n.endswith('natives-windows'):continue
  f=path(n)
  if f.exists() and f not in files:files.append(f)
  elif not f.exists(): print('absent',f.name)
 return files
def cp():
 jars=[next((lib/'net/minecraftforge/forge/1.20.1-47.4.16').rglob('*-client.jar')),next((lib/'net/minecraft/client/1.20.1-20230612.114412').rglob('*-srg.jar')),next((lib/'net/minecraftforge/forge/1.20.1-47.4.16').rglob('*-universal.jar'))]
 for a in ['javafmllanguage','fmlcore']:jars.append(path(f'net.minecraftforge:{a}:1.20.1-47.4.16'))
 jars+=list((mc/'mods').glob('jei-*.jar'))
 for pat in ['appliedenergistics2*.jar','gtceu-*.jar','ldlib-*.jar']:
  jars+=list((mc/'mods').glob(pat))
 jars+=libs()
 return os.pathsep.join(map(str,jars))
if __name__=='__main__':P('work/cp').write_text(cp(),encoding='utf8')


version=json.loads(P('package.json').read_text(encoding='utf8'))['version']
if not re.fullmatch(r'\d+\.\d+\.\d+',version): raise ValueError('Expected x.y.z')
jar=P('dist')/f'GTL-Planner-{version}-forge-1.20.1.jar'
