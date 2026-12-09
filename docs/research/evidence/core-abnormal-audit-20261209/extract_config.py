"""Selected abnormal identity inputs; no claim that all templates are bound."""
import hashlib,json,sys,subprocess
from pathlib import Path
ROOT=Path('assets/arknights-game-data')
revision=subprocess.check_output(['git','-C',str(ROOT),'rev-parse','HEAD'],text=True).strip()
assert revision=='9a71210244df6a1db918b9637a43418c4727a5fd'
selected={
 'buff_table.json':['nightmare','doze','doze[inf]'],
 'battle/buff_template_data.json':[
  'ubodst_light_creator/eventToActions/ON_BUFF_START/0/_buff',
  'ubtower[fire]/eventToActions/ON_BUFF_START/0/_buff',
  'enemy_tjgly_dive/eventToActions/ON_BUFF_FINISH/0/_buff',
  'trap_smpow_s/eventToActions/ON_BUFF_START/0/_succeedNodes/0/_buff',
  'enemy_act38side_invisible/eventToActions/ON_ABNORMAL_FLAG_DIRTY/0/_succeedNodes/0/_failNodes/0/_buff',
  'enemy_xbmsn[move]/eventToActions/ON_BUFF_TRIGGER/0/_succeedNodes/0/_failNodes/0/_buff',
  'aigis_s1_holder/eventToActions/ON_BUFF_FINISH/1/_buff',
  'cosgia_t_1/eventToActions/ON_BUFF_TRIGGER/1/_failNodes/7/_buff',
  'morphs_s_2[nightmare]/eventToActions/ON_BUFF_TRIGGER/0',
  'morphs_s_2[nightmare]/eventToActions/ON_BUFF_TRIGGER/1',
 ],
}
files=[]
for name,selectors in selected.items():
    path=ROOT/'zh_CN/gamedata'/name
    raw=path.read_bytes(); data=json.loads(raw); result={}
    for p in selectors:
        d=data
        for key in p.split('/'):
            d=d[int(key)] if isinstance(d,list) else d[key]
        result['/'+p]=d
    files.append({'source':{'path':str(path),'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)},'result':result})
Path(sys.argv[1]).write_text(json.dumps({'provenance':{'revision':revision,'scope':'Selected raw mirror entries, not installed Holder.','collectedOn':'2026-12-09'},'files':files},ensure_ascii=False,indent=2)+'\n')
