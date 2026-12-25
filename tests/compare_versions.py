"""Compare saved JVM solver outputs after normalizing only generated node/edge timestamps."""
import json
import re
import sys
from pathlib import Path

def normalized(path):
    raw = path.read_text(encoding='utf8')
    return re.sub(r'((?:node|edge)_)[a-z0-9]{8,}(_[a-z0-9]+)', r'\1TIME\2', raw)

for name in 'ptfe platinum radox radoxClassic radoxQft radox_cap full full_cap'.split():
    filename = name + '.json'
    old = normalized(Path(sys.argv[1]) / filename)
    new = normalized(Path('work') / filename)
    if old != new:
        raise SystemExit('Solver output changed: ' + name)
    plan = json.loads(new)
    print(name, plan['status'], 'machines', plan['totalMachineCount'], 'EU/t', plan['totalEUtConsumed'], 'PASS')
