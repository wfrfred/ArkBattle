#!/usr/bin/env python3
"""Read-only selection of 22 E6-A enemy IDs and directly bound assets."""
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
IDS = ['enemy_10001_trslim', 'enemy_10003_trwlpl_2', 'enemy_10018_sgrobh', 'enemy_10027_vtsk', 'enemy_10028_vtswd', 'enemy_10029_vtshld', 'enemy_10030_vtwand', 'enemy_10040_cnvbln', 'enemy_10044_wintun', 'enemy_10045_parrot', 'enemy_10054_cjhot', 'enemy_10073_mpcar', 'enemy_10077_mpbarr', 'enemy_1007_slime', 'enemy_10081_mpplai', 'enemy_10085_hllevi_2', 'enemy_10087_hlchgr', 'enemy_10094_crstf', 'enemy_10097_crshd', 'enemy_10098_crhro', 'enemy_10099_crvln', 'enemy_10112_ymgds']
DERIVED = ['enemy_10043_sailor']
ALL = IDS + DERIVED
EFFECTS = []
P = ROOT/'assets/arknights-game-data/zh_CN/gamedata'
ENEMIES = ['battle/enm_pfb_'+str(i) for i in (0,1,2,25,26)] + ['battle/enm_pfb_base_0']
SELECT = ENEMIES + ["battle/prefabs/[uc]projectiles","config/buff_template_holder"]
ALIAS = ['stun','fear','disarmed_combat','disarmed_and_cant_use_skill']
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
    effect_keys=set(EFFECTS) | {k for k,y in act['effectBuffInfoDataDict'].items() if any(i in str(y) for i in IDS)}
    stages=[]
    for p in sorted((P/'levels/activities/act3autochess').rglob('level_*.json')):
        if re.search(r'tr0[1-4]\.json$',p.name): continue
        value=read(p)
        hits=[{'pointer':k,'value':v} for k,v in walk(value) if isinstance(v,str) and v in ALL]
        refIndices=sorted({int(x['pointer'].split('/')[2]) for x in hits if x['pointer'].startswith('/enemyDbRefs/')})
        refs=[{'pointer':'/enemyDbRefs/'+str(i),'value':value['enemyDbRefs'][i]} for i in refIndices]
        associationHits=[{'pointer':k,'value':v} for k,v in walk(value) if isinstance(v,str) and any(z in v for z in ('env_017_act35side','env_020_act38side','env_act43side','env_025_act43side','trap_247_crfilm','trap_186_cnvfwks','trap_181_sgray','trap_182_sglink','trap_171_trpot','trap_173_slfrut','trap_174_smfrut','trap_175_frfrut','trap_176_frutwn','trap_177_tentcl','tile_gem','enemy_9032_aclionk','enemy_10043_sailor'))]
        def at(q):
            obj=value
            for part in q.strip('/').split('/'):
                obj=obj[int(part)] if isinstance(obj,list) else obj[part.replace('~1','/').replace('~0','~')]
            return obj
        aliases={x['value'].get('key') or x['value'].get('id') for x in refs}
        actionpaths={k.rsplit('/',1)[0] for k,v in walk(value) if '/actions/' in k and k.endswith('/key') and v in aliases}
        stages.append({'scope':'lookup' if p.name=='level_autochess_enemy_data.json' else ('top-level' if p.parent.name=='act3autochess' else 'sub-level'),'source':fingerprint(p),'hits':hits,'enemyDbRefs':refs,'spawnActions':[{'pointer':q,'value':at(q)} for q in sorted(actionpaths)],'associationHits':associationHits,'tileKeys':sorted({t['tileKey'] for t in (value.get('mapData') or {}).get('tiles',[])})})
    return {'roster':IDS, 'derived':DERIVED, 'revision':'9a71210244df6a1db918b9637a43418c4727a5fd','sources':[fingerprint(p) for p in (h,d,a,b,t,rng)],
            'handbook':{k:hand[k] for k in sorted(ALL)}, 'database':[{'pointer':'/enemies/'+str(i),'value':x} for i,x in enumerate(db) if x['Key'] in ALL],
            'activityPointer':'/activity/AUTOCHESS/act3autochess/V3_1_1',
            'rewardTypes':{k:v for k,v in act['enemyRewardTypeDict'].items() if k in ALL},
            'associatedDeviceTable':{'source':fingerprint(P/'excel/character_table.json'),'rows':{k:{'name':v['name'],'skills':v.get('skills'),'description':v.get('description'),'talent':v.get('talents')} for k,v in read(P/'excel/character_table.json').items() if k in ('trap_247_crfilm','trap_186_cnvfwks','trap_181_sgray','trap_182_sglink','trap_171_trpot','trap_173_slfrut','trap_174_smfrut','trap_175_frfrut','trap_176_frutwn','trap_177_tentcl')}},
             
            'lookupReference':{'pointer':'/autoChessData/constData/enemyDataLevelId','value':read(a)['autoChessData']['constData']['enemyDataLevelId']},
            'activity':{x:{k:v for k,v in act[x].items() if k in effect_keys} for x in ('effectInfoDataDict','effectBuffInfoDataDict')},
            'specialEnemyInfo':{k:v for k,v in act['specialEnemyInfoDict'].items() if k in ALL or any(i in str(v) for i in ALL)},
            'associationMatches':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and any(z in v for z in ('env_017_act35side','env_020_act38side','env_act43side','env_025_act43side','trap_247_crfilm','trap_186_cnvfwks','trap_181_sgray','trap_182_sglink','trap_171_trpot','trap_173_slfrut','trap_174_smfrut','trap_175_frfrut','trap_176_frutwn','trap_177_tentcl','tile_gem','enemy_9032_aclionk','enemy_10043_sailor'))],
            'activityIdMatches':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in ALL and '/mode_training_' not in k and not k.startswith('/trainingData/')],
            'effectReferences':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in effect_keys and '/mode_training_' not in k and not k.startswith('/trainingData/')],
            'levels':stages,'ranges':{},'buffAliases':{k:bf[k] for k in ALIAS},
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
    pfb=[r.extract_prefabs(paths[k],sm,ALL) for k in ENEMIES]
    projectile=set(re.findall(r'projectile_[A-Za-z0-9_]+',json.dumps(pfb)))
    pfb.append(r.extract_prefabs(paths[SELECT[-2]],sm,projectile))
    for entry in pfb:
        entry['components']=[c for c in entry['components'] if c['script'].get('cl',c['script'].get('name')) not in SKIP | {'PositionBasedLineRenderer','ThreePartChannelingAnimation'} and '_hitEffects' not in c['fields'] and '_replaceHitEffectAfterFirstHit' not in c['fields']]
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
            elif isinstance(x,str) and x.startswith(('[{','{')):
                try:yield from keys(json.loads(x))
                except ValueError:pass
    initial=set(keys(pfb)) | {read(P/'buff_table.json')[k]['templateKey'] for k in ALIAS}
    pending=set(initial); done=set()
    while pending:
        k=pending.pop()
        if k in done:continue
        done.add(k);pending.update(set(keys(allrows[k]))-done)
    for k in ():
        if k in done:
            allrows[k]['eventsOmitted']='visual-only; linkage retained'; allrows[k].pop('events',None)
    cfg={'provenance':{'manifest':fingerprint(hot/'hot_update_list.json'),'versionId':manifest['versionId'],'baseManifest':fingerprint(base/'hot_update_list.json'),'baseVersionId':base_manifest['versionId'],'selectedEntries':entries,'scripts':fingerprint(sp),'helper':fingerprint(HELPER),'decoder':fingerprint(DECODE)},'scope':'Behavior components (including fieldless trigger types), exact hierarchy/serialized IDs; visual-only fields excluded. Base/hot selection by active manifest, no runtime Lua confirmation.','prefabs':pfb,'holder':{'source':fingerprint(paths[SELECT[-1]]),'initialKeys':sorted(initial),'templates':[allrows[k] for k in sorted(done,key=lambda k:allrows[k]['index'])]}}
    t=tables(sorted(done)); dump(a.out/'tables.json',t);dump(a.out/'config.json',cfg)
    print('levels',len(t['levels']),'components',sum(len(x['components']) for x in pfb),'errors',sum(len(x['failures']) for x in pfb),'holder',len(done))
if __name__=='__main__':main()
