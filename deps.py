from pathlib import Path
import urllib.request,concurrent.futures,hashlib
Path("runtime").mkdir(exist_ok=True)
v="23.0.5"
def get(a):
 group,artifact,version=a
 path=f"{group}/{artifact}/{version}/{artifact}-{version}.jar"
 out=Path('runtime',path.split('/')[-1])
 for url in ['https://repo.maven.apache.org/maven2/','https://maven.aliyun.com/repository/central/','https://repo1.maven.org/maven2/']:
  try:
   if out.exists():return
   b=urllib.request.urlopen(url+path,timeout=45).read()
   if not b.startswith(b'PK'):raise ValueError('not jar')
   h=urllib.request.urlopen(url+path+'.sha1',timeout=15).read().decode().strip().split()[0]
   assert hashlib.sha1(b).hexdigest()==h
   out.write_bytes(b);print(out,len(b),flush=True);return
  except Exception as e: print(url,artifact,e,flush=True)
 raise RuntimeError(artifact)
with concurrent.futures.ThreadPoolExecutor(5) as ex:
 list(ex.map(get,[("org/graalvm/"+g,a,v) for g,a in [('js','js'),('regex','regex'),('sdk','graal-sdk'),('truffle','truffle-api')]]+[('com/ibm/icu','icu4j','72.1')]))

