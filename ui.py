from local import *
subprocess.run(['node','tests/details.cjs'],check=True)
out=P('work/ui')
out.mkdir(parents=True,exist_ok=True)
classpath=os.pathsep.join([str(out),str(next(P('dist').glob('GTL-Planner-*.jar'))),cp()])
subprocess.run(['javac','-proc:none','-encoding','UTF-8','-cp',classpath,'-d',str(out),'tests/UiLogicTest.java'],check=True)
subprocess.run(['java','-Xmx1600m','-Dfile.encoding=UTF-8','-cp',classpath,'gtl.planner.UiLogicTest'],check=True)
