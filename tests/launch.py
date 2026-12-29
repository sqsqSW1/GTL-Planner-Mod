from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from local import *
game=root/('work/audit' if '--audit' in sys.argv else 'work/isolated')
game.mkdir(exist_ok=True)
for d in ['mods','config','kubejs','ldlib','defaultconfigs','packmenu','skyblockbuilder']:
 if not (game/d).exists() and (mc/d).exists():shutil.copytree(mc/d,game/d,ignore=shutil.ignore_patterns('*.log','*.bak','*.disabled','*.old','GTL-Planner-*.jar'))
if '--prepare' in sys.argv:sys.exit()
if list((game/'mods').glob('GTL-Planner-*.jar')):sys.exit('Duplicate GTL Planner in isolated mods')
jar=root/'work/gtlplanner-test.jar'
shutil.copy(jar,game/'mods'/jar.name)
(game/'options.txt').write_text('lang:zh_cn\nguiScale:2\nrenderDistance:3\nsimulationDistance:5\nmaxFps:40\nsoundCategory_master:0.0\nonboardAccessibility:false\nskipMultiplayerWarning:true\nfullscreen:false\npauseOnLostFocus:false\n')
names={'version_name':mc.name,'library_directory':str(lib),'classpath_separator':';','classpath':';'.join(map(str,libs()+[mc/(mc.name+'.jar')])),'game_directory':str(game),'assets_root':str(home/'assets'),'assets_index_name':j['assets'],'auth_player_name':'PlannerTest','auth_uuid':'11111111111141118111111111111111','auth_access_token':'0','user_type':'legacy','version_type':'release','natives_directory':str(game/'natives'),'launcher_name':'PlannerTest','launcher_version':'1','clientid':'0','auth_xuid':'0'}
def sub(s):return re.sub(r'\$\{([a-z_]+)\}',lambda m:names[m[1]],s)
args=['-Dfile.encoding=UTF-8','-Xms1G','-Xmx5800m','-XX:+UseG1GC','-Djava.net.preferIPv4Stack=true','-Dforge.logging.console.level=info','-Dgtlp.harness=true']
if '--smelting' in sys.argv:args.append('-Dgtlp.smelting=true')
if '--grid' in sys.argv:args.append('-Dgtlp.grid=true')
if '--audit' in sys.argv:args.append('-Dgtlp.audit=true')
if '--combined' in sys.argv or '--audit' in sys.argv:args.append('-Dgtlp.combined=true')
args+=[sub(x) for x in j['arguments']['jvm'] if isinstance(x,str)]+[j['mainClass']]+[sub(x) for x in j['arguments']['game'] if isinstance(x,str)]+['--width','1440','--height','900']
(game/'natives').mkdir(exist_ok=True)
with (game/'client.log').open('wb') as log:
 java=P(os.environ['APPDATA'])/'.minecraft/runtime/java-runtime-delta/bin/java.exe'
 p=subprocess.Popen([str(java) if java.exists() else 'java',*args],cwd=game,stdout=log,stderr=subprocess.STDOUT)
 (game/'test.pid').write_text(str(p.pid))
 sys.exit(p.wait())

