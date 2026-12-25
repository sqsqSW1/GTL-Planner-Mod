from local import *
jar=P(sys.argv[1]).resolve()
out=P(sys.argv[2])
out.mkdir(parents=True,exist_ok=True)
recipe_mode=sys.argv[3] if len(sys.argv)>3 else ''
if recipe_mode and recipe_mode not in ('full','paged','expansion'):raise SystemExit('Expected full, paged or expansion')
test='ExpansionBench' if recipe_mode=='expansion' else 'RecipeBench' if recipe_mode else 'EditBench'
gson=next((lib/'com/google/code/gson/gson').rglob('gson-*.jar'))
classpath=os.pathsep.join(map(str,[out,jar,gson]))
subprocess.run(['javac','-proc:none','-encoding','UTF-8','--release','17','-cp',classpath,'-d',str(out),f'tests/{test}.java'],check=True)
flags=[]
if '--steady' in sys.argv:flags.append('-Dgtlp.steady=true')
if '--targets-only' in sys.argv:flags.append('-Dgtlp.targetsOnly=true')
subprocess.run(['java',*flags,'-Xmx1600m','-Dfile.encoding=UTF-8','-cp',classpath,f'gtl.planner.{test}',recipe_mode or str(out)],check=True)
