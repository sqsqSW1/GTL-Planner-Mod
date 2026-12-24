from pathlib import Path
import csv,json,collections
client=Path('work/isolated')
actual=set((client/'recipe-ids.txt').read_text(encoding='utf8').splitlines())
types={i:(t,s) for i,t,s in (row.split('\t') for row in (client/'recipe-types.tsv').read_text(encoding='utf8').splitlines())}
assert actual==types.keys()
recipes=json.loads(Path('resources/data/gtl-recipes.json').read_text(encoding='utf-8-sig'))
offline={r['id']:r['t'] for r in recipes}
assert len(offline)==len(recipes)
extra=actual-offline.keys()
missing=offline.keys()-actual
mismatch={i for i in actual&offline.keys() if types[i][0]!=offline[i]}
report={'clientRecipeManager':len(actual),'offline':len(offline),'matched':len(actual&offline.keys()),
        'clientOnlyTypes':dict(collections.Counter(types[i][0] for i in sorted(extra)).most_common()),
        'offlineOnly':sorted(missing),'differentType':dict(collections.Counter(offline[i]+' -> '+types[i][0] for i in sorted(mismatch)).most_common())}
with Path('work/catalog-diff.csv').open('w',encoding='utf-8-sig',newline='') as file:
 writer=csv.writer(file)
 writer.writerow(['分类','配方 ID','客户端类型','客户端序列化器','离线类型','规划器处理'])
 for ids,label,note in [(extra,'仅客户端','离线未收录，不能直接加入'),(missing,'仅离线','当前客户端路线隐藏，旧方案保留并提示'),(mismatch,'同 ID 异类型','按离线类型计算，机型与耗时待核对')]:
  for i in sorted(ids):
   writer.writerow([label,i,*types.get(i,('','')),offline.get(i,''),note])
if any(types[i][0].startswith('gtceu:') for i in extra) or mismatch:
 print('Review GTCEu or cooking changes against the pack snapshot')
print(report)
Path('work/missing.txt').write_text('\n'.join(sorted(missing)),encoding='utf8')
Path('work/catalog-check.json').write_text(json.dumps(report,indent=2),encoding='utf8')
