#!/usr/bin/env python3
"""Read-only selection of E5-A 20 enemy IDs and directly bound assets."""
import argparse, hashlib, importlib.util, json, pathlib, re, sys
sys.dont_write_bytecode = True
ROOT = pathlib.Path.cwd()
HELPER = ROOT/'docs/research/evidence/enemy-e1-b-20261211/extract.py'
spec = importlib.util.spec_from_file_location('reader', HELPER)
r = importlib.util.module_from_spec(spec)
spec.loader.exec_module(r)
# Preserve byte enum values (common:928), not the older reader's bool collapse.
DECODE = ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
spec = importlib.util.spec_from_file_location('byte_reader', DECODE)
decoder = importlib.util.module_from_spec(spec)
spec.loader.exec_module(decoder)
r.reader.decode = decoder.decode
from native import fingerprint
from unity_assets import bundle, serialized, script
IDS = ['enemy_1000_gopro_2', 'enemy_1006_shield', 'enemy_1006_shield_2', 'enemy_1006_shield_3', 'enemy_1010_demon', 'enemy_1010_demon_2', 'enemy_10124_uashld_2', 'enemy_1045_hammer', 'enemy_1045_hammer_2', 'enemy_1046_agent', 'enemy_1061_zomshd', 'enemy_1071_dftman', 'enemy_1072_dlancer', 'enemy_1103_wdkght_2', 'enemy_1104_lfkght', 'enemy_1104_lfkght_3', 'enemy_1116_liprr', 'enemy_1116_liprr_2', 'enemy_1118_lidbox_2', 'enemy_1119_vofsd']
EFFECTS = ['enemyeffect_3_4','enemyeffect_3_4_e']
P = ROOT/'assets/arknights-game-data/zh_CN/gamedata'
ENEMIES = ['battle/enm_pfb_'+str(i) for i in (2,3,4,5,6,27)] + ['battle/enm_pfb_base_0']
SELECT = ENEMIES + ["battle/prefabs/[uc]projectiles","config/buff_template_holder"]
ALIAS = ['stun','enemy_confinement','enemy_confinement_final']
ASSOC = ('prison','mcreep','uacom','enemy_liberty','enemy_confinement','snsbr_t_1','atkup.atk_scale','lfkght_s[weaken]')
SKIP = {'FaceSwitcher','Rigidbody2D','CapsuleCollider2D','HarpoonRenderer','UberEffectEmitter','BoneFollower','ShadowController','SkeletonAnimation','SingleSpineAnimator','EffectBehaviour','ChainLightningEffectBehaviour','BoxColliderLineEffectBehaviour','EffectWhenPlayAnimation','SimpleUnitAnimatorHooker','EmptyAnimator','AnimatorAbilityEffect'}
GAME = pathlib.Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
def read(p): return json.loads(p.read_text())
def dump(p,v): p.write_text(json.dumps(v, ensure_ascii=False,indent=2)+'\n')
def walk(x,p=''):
    if isinstance(x, dict):
        for k,v in x.items(): yield from walk(v,p+'/'+k.replace('~','~0').replace('/','~1'))
    elif isinstance(x,list):
        for i,v in enumerate(x): yield from walk(v,p+'/'+str(i))
    else:
        yield p,x
        if p.endswith('/SerializedState') and isinstance(x,str) and x.startswith(('[','{')):
            try:yield from walk(json.loads(x),p+'/$decoded')
            except json.JSONDecodeError:pass
def tables(template_keys):
    h=P/'excel/enemy_handbook_table.json'; d=P/'levels/enemydata/enemy_database.json'; a=P/'excel/activity_table.json'; b=P/'buff_table.json'; t=P/'battle/buff_template_data.json'; rng=P/'excel/range_table.json'; chars=P/'excel/character_table.json'
    db=read(d)['enemies']; hand=read(h)['enemyData']; act=read(a)['activity']['AUTOCHESS']['act3autochess']['V3_1_1']; bf=read(b); tmpl=read(t)
    stages=[]
    for p in sorted((P/'levels/activities/act3autochess').rglob('level_*.json')):
        if re.search(r'tr0[1-4]\.json$',p.name): continue
        value=read(p)
        hits=[{'pointer':k,'value':v} for k,v in walk(value) if isinstance(v,str) and v in IDS]
        refIndices=sorted({int(x['pointer'].split('/')[2]) for x in hits if x['pointer'].startswith('/enemyDbRefs/')})
        refs=[{'pointer':'/enemyDbRefs/'+str(i),'value':value['enemyDbRefs'][i]} for i in refIndices]
        associationHits=[{'pointer':k,'value':v} for k,v in walk(value) if isinstance(v,str) and any(z in v for z in ASSOC)]
        aliases = {x['value']['id'] for x in refs} | {x['value']['key'] for x in refs if x['value'].get('key')}
        action_hits = [{'pointer':k,'value':v} for k,v in walk(value) if isinstance(v,str) and v in aliases|set(IDS) and k.endswith('/key') and '/actions/' in k]
        stages.append({'source':fingerprint(p),'hits':hits,'enemyDbRefs':refs,'actions':[{'pointer':x['pointer'].rsplit('/',1)[0],'value':__import__('functools').reduce(lambda obj,k:obj[int(k)] if isinstance(obj,list) else obj[k],x['pointer'].split('/')[1:-1],value)} for x in action_hits],'associationHits':associationHits})
    return {'revision':'9a71210244df6a1db918b9637a43418c4727a5fd','sources':[fingerprint(p) for p in (h,d,a,b,t,rng,chars)],
            'handbook':{k:hand[k] for k in sorted(IDS)}, 'database':[{'pointer':'/enemies/'+str(i),'value':x} for i,x in enumerate(db) if x['Key'] in IDS],
            'activityPointer':'/activity/AUTOCHESS/act3autochess/V3_1_1',
            'activity':{x:{k:act[x][k] for k in EFFECTS} for x in ('effectInfoDataDict','effectBuffInfoDataDict')},
            'specialEnemyInfo':{k:v for k,v in act['specialEnemyInfoDict'].items() if k in IDS or any(isinstance(value,str) and value in IDS for _,value in walk(v))},
            'associationMatches':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and any(z in v for z in ASSOC) and not k.startswith(('/trainingData/','/modeDataDict/mode_training_'))],
            'activityIdMatches':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in IDS and not k.startswith('/trainingData/') and not k.startswith('/modeDataDict/mode_training_')],
            'effectReferences':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in EFFECTS and not k.startswith('/trainingData/') and not k.startswith('/modeDataDict/mode_training_')],
            'levels':stages,'modes':{k:[i for i in v.get('inactiveEnemyKey',[]) if i in IDS] for k,v in act['modeDataDict'].items() if not k.startswith('mode_training_')},'enemyRewards':{k:v for k,v in act['enemyRewardTypeDict'].items() if k in IDS},'buffAliases':{k:bf[k] for k in ALIAS},
            'mirrorEventNames':{k:list(tmpl[k]['eventToActions'] or {}) for k in template_keys if k in tmpl}}
def main():
    p=argparse.ArgumentParser();p.add_argument('--out',type=pathlib.Path,required=True);p.add_argument('--game',type=pathlib.Path,default=GAME);a=p.parse_args();a.out.mkdir(exist_ok=True,parents=True)
    data=a.game/'Arknights_Data';base=data/'StreamingAssets/AB/Windows';hot=data/'PersistentData/Bundles';manifest=read(hot/'hot_update_list.json'); base_manifest=read(base/'hot_update_list.json')
    paths={}; entries=[]
    for prefix in SELECT:
        rec=[x for x in manifest['abInfos'] if x['name'].startswith(prefix+'.') and x['name'].endswith('.ab')]
        assert len(rec)==1,(prefix,rec)
        e=rec[0]; path=hot/e['name'] if (hot/e['name']).is_file() else base/e['name']
        assert path.is_file(),path
        entries.append({'active':e,'matchingBase':[x for x in base_manifest['abInfos'] if x['name'].startswith(prefix+'.') and x['name'].endswith('.ab')],'selected':str(path),'actualMd5':hashlib.md5(path.read_bytes()).hexdigest()})
        paths[prefix]=path
    s='anon/76d3c22213155a6eeaed6d0e36b96036.bin'; sp=hot/s if (hot/s).is_file() else base/s
    sm={(n,o['id']):script(o,d) for n,d in bundle(sp)[0] if not n.endswith(('.resource','.resS')) for o in serialized(d)['objects'] if o['classid']==115}
    pfb=[r.extract_prefabs(paths[k],sm,IDS) for k in ENEMIES]
    projectile={x for _,x in walk(pfb) if isinstance(x,str) and x.startswith('projectile_')}
    pfb.append(r.extract_prefabs(paths[SELECT[-2]],sm,projectile))
    for entry in pfb:
        entry['components']=[c for c in entry['components'] if c['script'].get('cl',c['script'].get('name')) not in SKIP and '_hitEffects' not in c['fields'] and '_replaceHitEffectAfterFirstHit' not in c['fields']]
    # Select installed template dependencies by exact key, including resolved DB aliases.
    allrows={}
    for n,d in bundle(paths[SELECT[-1]])[0]:
        if n.endswith(('.resource','.resS')):continue
        layouts,ext=r.reader.trees(d)
        for o in serialized(d)['objects']:
            if o['id']!=6070581171229484677: continue
            raw=d[o['start']:o['start']+o['size']]; v=r.reader.decode(raw,layouts[o['typeid']]); digest=hashlib.sha256(raw).hexdigest()
            for i,row in enumerate(v['_templates']['Array']):
                allrows[row['templateKey']]={'file':n,'pathId':str(o['id']),'objectSha256':digest,'index':i,'templateKey':row['templateKey'],'fields':{k:x for k,x in row.items() if k!='eventToActions'},'events':[{'event':x['key'],'actions':json.loads(x['value']['SerializedState'])} for x in row['eventToActions']['_items']['Array']]}
    def keys(v):
        for _,x in walk(v):
            if isinstance(x,str) and x in allrows:yield x
    initial=set(keys(pfb)) | set(keys(tables([])['database'])) | {read(P/'buff_table.json')[k]['templateKey'] for k in ALIAS}
    pending=set(initial); done=set()
    while pending:
        k=pending.pop()
        if k in done:continue
        done.add(k);pending.update(set(keys(allrows[k]))-done)
    cfg={'provenance':{'manifest':fingerprint(hot/'hot_update_list.json'),'versionId':manifest['versionId'],'baseManifest':fingerprint(base/'hot_update_list.json'),'baseVersionId':base_manifest['versionId'],'selectedEntries':entries,'scripts':fingerprint(sp),'helper':fingerprint(HELPER),'decoder':fingerprint(DECODE)},'scope':'Behavior components (including fieldless trigger types), exact hierarchy/serialized IDs; visual-only fields excluded. Base/hot selection by active manifest, no runtime Lua confirmation.','prefabs':pfb,'holder':{'source':fingerprint(paths[SELECT[-1]]),'initialKeys':sorted(initial),'templates':[allrows[k] for k in sorted(done,key=lambda k:allrows[k]['index'])]}}
    t=tables(sorted(done)); dump(a.out/'tables.json',t);dump(a.out/'config.json',cfg)
    print('levels',len(t['levels']),'components',sum(len(x['components']) for x in pfb),'errors',sum(len(x['failures']) for x in pfb),'holder',len(done))
if __name__=='__main__':main()
