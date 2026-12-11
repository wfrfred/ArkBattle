#!/usr/bin/env python3
"""Select all 16 E3-A roots, associated battle behavior and actual V3_1_1 references."""
import argparse, hashlib, importlib.util, json, pathlib, re, sys
sys.dont_write_bytecode=True
ROOT=pathlib.Path.cwd()
HELPER=ROOT/'docs/research/evidence/enemy-e1-b-20261211/extract.py'
spec=importlib.util.spec_from_file_location('reader',HELPER); r=importlib.util.module_from_spec(spec); spec.loader.exec_module(r)
DECODE=ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
spec=importlib.util.spec_from_file_location('byte_reader',DECODE); decoder=importlib.util.module_from_spec(spec); spec.loader.exec_module(decoder)
r.reader.decode=decoder.decode # common:928 byte enum, not bool
from native import fingerprint
from unity_assets import bundle, serialized, script
IDS=set('enemy_1005_yokai enemy_1005_yokai_2 enemy_1005_yokai_3 enemy_10065_ftzlc enemy_10067_ftsjc enemy_10083_hlbird enemy_10084_hlegle enemy_10122_uacann_2 enemy_1017_defdrn enemy_1041_lazerd enemy_1041_lazerd_2 enemy_1042_frostd enemy_1112_emppnt enemy_1112_emppnt_2 enemy_1148_dssbr enemy_1148_dssbr_2'.split())
P=ROOT/'assets/arknights-game-data/zh_CN/gamedata'
PB=['battle/enm_pfb_'+i for i in ('base_0','2','27','4','6','7')]
SELECT=PB+['battle/prefabs/[uc]projectiles','config/buff_template_holder']
SKIP={'UberEffectEmitter','BoneFollower','ShadowController','SkeletonAnimation','SingleSpineAnimator','EffectBehaviour','ChainLightningEffectBehaviour','BoxColliderLineEffectBehaviour','EffectWhenPlayAnimation','SimpleUnitAnimatorHooker','EmptyAnimator','AnimatorAbilityEffect','GraphicEffect','AnimatorHooker','AttachEffect','FaceSwitcher','EffectEmitter','ChannelingEffectEmitter','HitEffect','Rigidbody2D'}
GAME=r.GAME
def read(p):return json.loads(p.read_text())
def dump(p,v):p.write_text(json.dumps(v,ensure_ascii=False,indent=2)+'\n')
def walk(x,p=''):
    if isinstance(x,dict):
        for k,v in x.items():yield from walk(v,p+'/'+k.replace('~','~0').replace('/','~1'))
    elif isinstance(x,list):
        for i,v in enumerate(x):yield from walk(v,p+'/'+str(i))
    else:yield p,x
def tables():
    h=P/'excel/enemy_handbook_table.json';d=P/'levels/enemydata/enemy_database.json';a=P/'excel/activity_table.json'; templ=P/'levels/activities/act3autochess/level_autochess_enemy_data.json'
    db=read(d)['enemies'];hand=read(h)['enemyData'];act=read(a)['activity']['AUTOCHESS']['act3autochess']['V3_1_1']
    modes={k:v for k,v in act['modeDataDict'].items() if not k.startswith('mode_training')}
    act={**{k:v for k,v in act.items() if k!='trainingData'},'modeDataDict':modes}
    matches=[dict(pointer=p,value=v) for p,v in walk(act) if isinstance(v,str) and v in IDS]
    effect_keys={p['pointer'].split('/')[2] for p in matches if p['pointer'].startswith('/effectBuffInfoDataDict/')}
    special={k:v for k,v in act['specialEnemyInfoDict'].items() if k in IDS or any(isinstance(x,str) and x in IDS for _,x in walk(v))}
    stages=[]
    def level(path):
        j=read(path); refs=[{'pointer':'/enemyDbRefs/'+str(i),'value':r} for i,r in enumerate(j.get('enemyDbRefs') or []) if r.get('id') in IDS or r.get('key') in IDS]
        aliases={v['value'].get(k) for v in refs for k in ('id','key') if v['value'].get(k)}|IDS
        nodes=[]
        def scan(x,p=''):
            if isinstance(x,dict):
                if 'actionType' in x and x.get('key') in aliases:nodes.append({'pointer':p,'value':x})
                for k,v in x.items():scan(v,p+'/'+k)
            elif isinstance(x,list):
                for i,v in enumerate(x):scan(v,p+'/'+str(i))
        scan(j)
        other=[dict(pointer=p,value=v) for p,v in walk(j) if isinstance(v,str) and v in IDS and not p.startswith('/enemyDbRefs/') and not any(p.startswith(n['pointer']+'/') for n in nodes)]
        return {'source':fingerprint(path),'refs':refs,'actions':nodes,'other':other}
    for f in sorted(templ.parent.glob('level_*.json')):
        if f==templ or re.search(r'tr0[1-4]\.json$',f.name):continue
        stages.append(level(f))
    return dict(revision='9a71210244df6a1db918b9637a43418c4727a5fd',sources=[fingerprint(p) for p in (h,d,a)],
        handbook={k:hand[k] for k in sorted(IDS)},database=[dict(pointer='/enemies/'+str(i),value=x) for i,x in enumerate(db) if x['Key'] in IDS],
        activity={'prefix':'/activity/AUTOCHESS/act3autochess/V3_1_1','matches':matches,'specialEnemyInfoDict':special,'modeInactive':{k:[i for i in v['inactiveEnemyKey'] if i in IDS] for k,v in modes.items()},'effectBuffInfoDataDict':{k:act['effectBuffInfoDataDict'][k] for k in sorted(effect_keys)},'effectInfoDataDict':{k:act['effectInfoDataDict'][k] for k in sorted(effect_keys)},'effectReferences':[dict(pointer=p,value=v) for p,v in walk(act) if isinstance(v,str) and v in effect_keys]},
        levels=stages,staticTemplate=level(templ))
def main():
    p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--game',type=pathlib.Path,default=GAME);a=p.parse_args();a.out.mkdir(exist_ok=True,parents=True)
    data=a.game/'Arknights_Data';base=data/'StreamingAssets/AB/Windows';hot=data/'PersistentData/Bundles';mf=hot/'hot_update_list.json';manifest=read(mf)
    paths={};entries=[]
    for prefix in SELECT:
        rec=[x for x in manifest['abInfos'] if x['name'].startswith(prefix+'.') and x['name'].endswith('.ab')];assert len(rec)==1,(prefix,rec)
        e=rec[0];path=hot/e['name'] if (hot/e['name']).is_file() else base/e['name'];assert path.is_file(),path
        entries.append({'active':e,'selected':str(path),'actualMd5':hashlib.md5(path.read_bytes()).hexdigest()});paths[prefix]=path
    s='anon/76d3c22213155a6eeaed6d0e36b96036.bin';sp=hot/s if (hot/s).is_file() else base/s
    sm={(n,o['id']):script(o,d) for n,d in bundle(sp)[0] if not n.endswith(('.resource','.resS')) for o in serialized(d)['objects'] if o['classid']==115}
    prefabs=[r.extract_prefabs(paths[k],sm,IDS) for k in PB]
    # Resolve projectile keys embedded in serialized action JSON as well as direct fields.
    def projectile_keys(v):
        for _,x in walk(v):
            if isinstance(x,str):
                if x.startswith(('[','{')):
                    try:yield from projectile_keys(json.loads(x))
                    except Exception:pass
                elif x.startswith('projectile_'):yield x
    allrows={}
    for n,d in bundle(paths[SELECT[-1]])[0]:
        if n.endswith(('.resource','.resS')):continue
        layouts,ext=r.reader.trees(d)
        for o in serialized(d)['objects']:
            if o['id']!=6070581171229484677:continue
            raw=d[o['start']:o['start']+o['size']];v=r.reader.decode(raw,layouts[o['typeid']]);digest=hashlib.sha256(raw).hexdigest()
            for i,row in enumerate(v['_templates']['Array']):
                allrows[row['templateKey']]={'file':n,'pathId':str(o['id']),'objectSha256':digest,'index':i,'key':row['templateKey'],'fields':{k:x for k,x in row.items() if k!='eventToActions'},'events':[{'event':x['key'],'actions':json.loads(x['value']['SerializedState'])} for x in row['eventToActions']['_items']['Array']]}
    def keys(v):
        for _,x in walk(v):
            if isinstance(x,str):
                if x.startswith(('[','{')):
                    try:yield from keys(json.loads(x))
                    except Exception:pass
                if x in allrows:yield x
    # Resolve loadFromDB on actual nested actions (fear), rather than guessing a raw flag from the label.
    aliases=read(P/'buff_table.json')
    alias_refs={}
    def resolve_alias(v):
        if isinstance(v,list):
            for x in v:resolve_alias(x)
        elif isinstance(v,dict):
            if v.get('loadFromDB') and v.get('buffKey') in aliases:
                k=v['buffKey']; alias_refs[k]=aliases[k]
            for x in v.values():resolve_alias(x)
        elif isinstance(v,str) and v.startswith(('[','{')):
            try:resolve_alias(json.loads(v))
            except (ValueError,TypeError):pass
    initial=set(keys(prefabs));done=set()
    def closure(inp):
        pending=set(inp)-done
        while pending:
            k=pending.pop()
            if k in done:continue
            done.add(k);pending.update(set(keys(allrows[k]))-done)
    closure(initial)
    resolve_alias(prefabs+[allrows[k] for k in done]);initial.update(keys(alias_refs)); closure(initial)
    proj=set(projectile_keys(prefabs+[allrows[k] for k in done])); projectiles=r.extract_prefabs(paths[SELECT[-2]],sm,proj)
    initial.update(keys(projectiles));closure(initial)
    for entry in prefabs+[projectiles]:
        entry['components']=[c for c in entry['components'] if c['script'].get('cl') not in SKIP]
    cfg={'provenance':{'manifest':fingerprint(mf),'versionId':manifest['versionId'],'selectedEntries':entries,'scripts':fingerprint(sp),'helper':fingerprint(HELPER),'decoder':fingerprint(DECODE)},'prefabs':prefabs,'projectiles':projectiles,'projectileKeys':sorted(proj),'buffAliases':{'source':fingerprint(P/'buff_table.json'),'values':alias_refs},'holder':{'source':fingerprint(paths[SELECT[-1]]),'initial':sorted(initial),'templates':[allrows[k] for k in sorted(done,key=lambda k:allrows[k]['index'])]}}
    t=tables(); dump(a.out/'tables.json',t); dump(a.out/'config.json',cfg)
    print('levels',len(t['levels']),'components',sum(len(x['components']) for x in prefabs+[projectiles]),'errors',sum(len(x['failures']) for x in prefabs+[projectiles]),'holder',len(done))
if __name__=='__main__':main()
