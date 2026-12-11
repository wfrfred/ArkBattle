#!/usr/bin/env python3
"""Read-only selection of 22 E4-A enemy IDs and directly bound assets."""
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
IDS = ['enemy_10031_cnvsld', 'enemy_10034_cnvsax', 'enemy_10042_prtrop', 'enemy_10042_prtrop_2', 'enemy_10043_sailor', 'enemy_1009_lurker', 'enemy_1019_jshoot', 'enemy_1019_jshoot_2', 'enemy_1043_zomsbr', 'enemy_1064_snsbr', 'enemy_1067_snslime', 'enemy_1067_snslime_2', 'enemy_1165_duhond', 'enemy_1165_duhond_2', 'enemy_1166_dusbr', 'enemy_1166_dusbr_2', 'enemy_1168_dumage', 'enemy_1168_dumage_2', 'enemy_1169_duphlx', 'enemy_1169_duphlx_2', 'enemy_1170_dushld', 'enemy_1170_dushld_2']
EFFECTS = ['enemyeffect_14_1','enemyeffect_14_2','enemyeffect_14_4','enemyeffect_15_1','enemyeffect_15_2','enemyeffect_15_4','enemyeffect_15_5','enemyeffect_15_7','enemyeffect_19_3','enemyeffect_20_3']
P = ROOT/'assets/arknights-game-data/zh_CN/gamedata'
ENEMIES = ['battle/enm_pfb_0','battle/enm_pfb_1','battle/enm_pfb_3','battle/enm_pfb_4','battle/enm_pfb_5','battle/enm_pfb_8','battle/enm_pfb_base_0']
SELECT = ENEMIES + ["pkgrps/btl_pfb_tokens_2","battle/prefabs/[uc]projectiles","config/buff_template_holder"]
ALIAS = ["e2c_cold", "e2c_freeze"]
ASSOC = re.compile(r"tile_(?:sandrope|quicksand)|env_020_act38side|cnnon|pcaptn|cnvlap|cnvfwks|cnvbln|act38side")
CANNON_ROWS = {"1713350954125455844", "4542108042165514724", "7746202822822031844", "-3128706196476104220", "2096073039481369060", "3600496148793684452", "-4932485173093961244", "-931701284173811228"}
SKIP = {'FaceSwitcher','Rigidbody2D','CapsuleCollider2D','HarpoonRenderer','UberEffectEmitter','BoneFollower','ShadowController','SkeletonAnimation','SingleSpineAnimator','EffectBehaviour','ChainLightningEffectBehaviour','BoxColliderLineEffectBehaviour','EffectWhenPlayAnimation','SimpleUnitAnimatorHooker','EmptyAnimator','AnimatorAbilityEffect'}
GAME = pathlib.Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
def read(p): return json.loads(p.read_text())
def dump(p,v): p.write_text(json.dumps(v, ensure_ascii=False,indent=2)+'\n')
def walk(x,p=''):
    if isinstance(x, dict):
        for k,v in x.items(): yield from walk(v,p+'/'+k.replace('~','~0').replace('/','~1'))
    elif isinstance(x,list):
        for i,v in enumerate(x): yield from walk(v,p+'/'+str(i))
    else: yield p,x
def tables(template_keys):
    h=P/'excel/enemy_handbook_table.json'; d=P/'levels/enemydata/enemy_database.json'; a=P/'excel/activity_table.json'; b=P/'buff_table.json'; t=P/'battle/buff_template_data.json'; rng=P/'excel/range_table.json'
    db=read(d)['enemies']; hand=read(h)['enemyData']; act=read(a)['activity']['AUTOCHESS']['act3autochess']['V3_1_1']; bf=read(b); tmpl=read(t)
    ch=P/'excel/character_table.json'; sk=P/'excel/skill_table.json'
    stages=[]
    for p in sorted((P/'levels/activities/act3autochess').glob('level_*.json')):
        if re.search(r'tr0[1-4]\.json$',p.name): continue
        value=read(p)
        hits=[{'pointer':k,'value':v} for k,v in walk(value) if isinstance(v,str) and v in IDS]
        refIndices=sorted({int(x['pointer'].split('/')[2]) for x in hits if x['pointer'].startswith('/enemyDbRefs/')})
        refs=[{'pointer':'/enemyDbRefs/'+str(i),'value':value['enemyDbRefs'][i]} for i in refIndices]
        associationHits=[{'pointer':k,'value':v} for k,v in walk(value) if isinstance(v,str) and ASSOC.search(v)]
        def lookup(pointer):
            obj=value
            for key in pointer.strip('/').split('/'):
                obj=obj[int(key)] if isinstance(obj,list) else obj[key]
            return obj
        spawns=[{'pointer':x['pointer'].rsplit('/',1)[0],'value':lookup(x['pointer'].rsplit('/',1)[0])}
                for x in hits if x['pointer'].startswith(('/waves/','/branches/')) and x['pointer'].endswith('/key')]
        tokens=[{'pointer':f'/predefines/tokenInsts/{i}','value':t} for i,t in enumerate((value.get('predefines') or {}).get('tokenInsts') or []) if t['inst']['characterKey']=='trap_196_cnnon']
        stages.append({'source':fingerprint(p),'hits':hits,'enemyDbRefs':refs,'spawns':spawns,'associationHits':associationHits,'cannonInstances':tokens,'cannonRunes':[r for r in value.get('runes') or [] if 'trap_196_cnnon' in str(r)]})
    return {'revision':'9a71210244df6a1db918b9637a43418c4727a5fd','sources':[fingerprint(p) for p in (h,d,a,b,t,rng,ch,sk)],
            'handbook':{k:hand[k] for k in sorted(IDS)}, 'database':[{'pointer':'/enemies/'+str(i),'value':x} for i,x in enumerate(db) if x['Key'] in IDS],
            'activityPointer':'/activity/AUTOCHESS/act3autochess/V3_1_1',
            'activity':{x:{k:act[x][k] for k in EFFECTS} for x in ('effectInfoDataDict','effectBuffInfoDataDict')},
            'specialEnemyInfo':{k:v for k,v in act['specialEnemyInfoDict'].items() if k in IDS or any(i in str(v) for i in IDS)},
            'associationMatches':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and ASSOC.search(v) and not k.startswith(('/trainingData/','/modeDataDict/mode_training_'))],
            'activityIdMatches':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in IDS and not k.startswith(('/trainingData/','/modeDataDict/mode_training_'))],
            'effectReferences':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in EFFECTS and not k.startswith(('/trainingData/','/modeDataDict/mode_training_'))],
             'levels':stages,
            'modes':{k:[i for i in v.get('inactiveEnemyKey',[]) if i in IDS] for k,v in act['modeDataDict'].items() if not k.startswith('mode_training_')},
            'cannonCharacter':{k:v for k,v in read(ch)['trap_196_cnnon'].items() if k in ('name','description','phases','skills','talents')},
            'cannonSkill':read(sk)['sktok_cnnon'],'ranges':{},'buffAliases' :{k:bf[k] for k in ALIAS},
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
    projectile={x['fields']['_projectileKey'] for b in pfb for x in b['components'] if x['fields'].get('_projectileKey')} | {'projectile_snslime'}
    cannon=r.extract_prefabs(paths['pkgrps/btl_pfb_tokens_2'],sm,{'trap_196_cnnon'})
    cannon['components']=[c for c in cannon['components'] if c['pathId'] in CANNON_ROWS]
    pfb.append(cannon)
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
    # Keep actual installed template keys; a mere condition checking an uninstalled sibling key is not a dependency.
    bf=read(P/'buff_table.json')
    def installs(v):
        for path,x in walk(v):
            if isinstance(x,str) and path.endswith('/templateKey') and x in allrows:yield x
            if isinstance(x,str) and path.endswith('/_buffKey') and x in bf:
                key=bf[x]['templateKey']
                if key in allrows:yield key
    initial=set(installs(pfb)) | {bf[k]['templateKey'] for k in ALIAS}
    pending=set(initial); done=set()
    while pending:
        k=pending.pop()
        if k in done:continue
        done.add(k);pending.update(set(installs(allrows[k]))-done)
    cfg={'provenance':{'manifest':fingerprint(hot/'hot_update_list.json'),'versionId':manifest['versionId'],'baseManifest':fingerprint(base/'hot_update_list.json'),'baseVersionId':base_manifest['versionId'],'selectedEntries':entries,'scripts':fingerprint(sp),'helper':fingerprint(HELPER),'decoder':fingerprint(DECODE)},'scope':'Behavior components (including fieldless trigger types), exact hierarchy/serialized IDs; visual-only fields excluded. Base/hot selection by active manifest, no runtime Lua confirmation.','prefabs':pfb,'holder':{'source':fingerprint(paths[SELECT[-1]]),'initialKeys':sorted(initial),'templates':[allrows[k] for k in sorted(done,key=lambda k:allrows[k]['index'])]}}
    t=tables(sorted(done)); dump(a.out/'tables.json',t);dump(a.out/'config.json',cfg)
    print('levels',len(t['levels']),'components',sum(len(x['components']) for x in pfb),'errors',sum(len(x['failures']) for x in pfb),'holder',len(done))
if __name__=='__main__':main()
