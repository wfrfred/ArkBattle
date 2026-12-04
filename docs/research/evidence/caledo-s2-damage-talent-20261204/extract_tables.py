#!/usr/bin/env python3
"""Project fixed current local mirror table entries without changing the pinned submodule."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path

REPO = 'assets/arknights-game-data'
REV = '9a71210244df6a1db918b9637a43418c4727a5fd'
BASE = 'zh_CN/gamedata/'
SELECTION = {
    'excel/character_table.json': ['char_4169_caledo'],
    'excel/skill_table.json': ['skchr_caledo_2'],
    'battle/buff_template_data.json': ['caledo_s_2[damage_convert]', 'caledo_t_1'],
}

def git(*args):
    return subprocess.check_output(['git', '-C', REPO, *args])

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--out',type=Path,required=True)
    a=p.parse_args()
    sources,result={},{}
    for path, keys in SELECTION.items():
        raw=git('show',REV+':'+BASE+path)
        data=json.loads(raw)
        sources[path]=dict(path=BASE+path, bytes=len(raw),sha256=hashlib.sha256(raw).hexdigest(),
                           pointers=['/'+k for k in keys])
        if path.endswith('character_table.json'):
            result[path]={keys[0]:{'talents':data[keys[0]]['talents']}}
        elif path.endswith('skill_table.json'):
            result[path]={keys[0]:{'levels':[{'blackboard':r['blackboard']} for r in data[keys[0]]['levels']]}}
        else:
            result[path]={k:data[k] for k in keys}
    output=dict(provenance={'mirror':'https://github.com/Kengxxiao/ArknightsGameData/tree/'+REV,
                           'revision':REV,
                           'revisionSubject':git('show','-s','--format=%as %s',REV).decode().strip(),
                           'sources':sources,
                           'scope':'Separate fixed mirror source, not the installed-client files. Selected talent records, S2 level blackboards (ordered 1 through M3), and full two templates. Submodule checkout unchanged.'},result=result)
    a.out.write_text(json.dumps(output,ensure_ascii=False,indent=2)+'\n')
if __name__=='__main__':
    main()
