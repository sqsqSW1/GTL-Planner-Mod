from local import *
jar=P(sys.argv[1]).resolve()
out=P(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
gson=next((lib/'com/google/code/gson/gson').rglob('gson-*.jar'))
classpath=os.pathsep.join(map(str,[out,jar,gson]))
subprocess.run(['javac','-proc:none','-encoding','UTF-8','--release','17','-cp',classpath,'-d',str(out),'tests/EditBench.java'],check=True)
subprocess.run(['java','-Xmx1600m','-Dfile.encoding=UTF-8','-cp',classpath,'gtl.planner.EditBench',str(out)],check=True)
