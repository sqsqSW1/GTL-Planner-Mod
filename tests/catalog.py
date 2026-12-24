from pathlib import Path
import json
p=Path('work/isolated/recipe-ids.txt')
actual=set(p.read_text(encoding='utf8').splitlines())
recipes=json.loads(Path('resources/data/gtl-recipes.json').read_text(encoding='utf-8-sig'))
allids={r['id'] for r in recipes}
report={'clientRecipeManager':len(actual),'offline':len(allids),'matched':len(actual&allids)}
for kind in ['gtceu','minecraft']:
 ids={r['id'] for r in recipes if r['t'].startswith(kind+':')}
 report[kind]={'total':len(ids),'matched':len(ids&actual),'unmatched':len(ids-actual)}
print(report)
Path('work/missing.txt').write_text('\n'.join(sorted(allids-actual)),encoding='utf8')
Path('work/catalog-check.json').write_text(json.dumps(report,indent=2))

