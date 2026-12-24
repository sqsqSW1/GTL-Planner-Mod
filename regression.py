from local import *
out=P('work/regression')
out.mkdir(parents=True,exist_ok=True)
gson=next((lib/'com/google/code/gson/gson').rglob('gson-*.jar'))
classpath=os.pathsep.join(map(str,[out,next(P('dist').glob('GTL-Planner-*.jar')),gson]))
subprocess.run(['javac','-proc:none','-encoding','UTF-8','-cp',classpath,'-d',str(out),'tests/KernelTest.java','tests/StorageTest.java'],check=True)
subprocess.run(['java','-cp',classpath,'gtl.planner.StorageTest'],check=True)
subprocess.run(['node','tests/kernel.cjs',classpath],check=True)
