from pathlib import Path as P
import sys
sys.path.insert(0,str(P(__file__).resolve().parents[1]))
from local import *
out=P('work/transfer-build')
out.mkdir(parents=True,exist_ok=True)
jar=P('dist/GTL-Planner-0.1.0-forge-1.20.1.jar')
classpath=cp()+';'+str(next((mc/'mods').glob('appliedenergistics2*.jar')))+';'+str(jar)
subprocess.run(['javac','-proc:none','-encoding','UTF-8','-cp',classpath,'-d',str(out),'tests/TransferQA.java'],check=True)
if '--compile-only' in sys.argv:sys.exit(0)
test=P('work/gtlplanner-test.jar')
shutil.copyfile(jar,test)
with zipfile.ZipFile(test,'a') as z:
 for file in out.rglob('TransferQA*.class'):z.write(file,file.relative_to(out).as_posix())
subprocess.run([sys.executable,'tests/launch.py'],check=True)
