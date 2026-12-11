#!/usr/bin/env python3
"""Read-only selection of 28 E6-C enemy IDs and actual/conditional offspring and directly bound assets."""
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
IDS = ['enemy_1111_ucommd_2', 'enemy_1162_magmot', 'enemy_1183_mlasrt', 'enemy_1203_sfhu', 'enemy_1203_sfhu_2', 'enemy_1209_sfden', 'enemy_1209_sfden_2', 'enemy_1210_msfden_2', 'enemy_1273_stmgun_2', 'enemy_1302_ymtro_2', 'enemy_1321_wdarft', 'enemy_1413_mmstck', 'enemy_1415_mmkabi_2', 'enemy_1424_lrboom', 'enemy_1427_lrnazg', 'enemy_1430_lrrook', 'enemy_1435_dsflys', 'enemy_1438_dspred', 'enemy_2001_duckmi', 'enemy_2001_duckmi_2', 'enemy_2002_bearmi', 'enemy_2002_bearmi_2', 'enemy_2009_csaudc', 'enemy_2034_sythef', 'enemy_2034_sythef_2', 'enemy_2085_skzjxd', 'enemy_2085_skzjxd_2', 'enemy_2135_shkrbt']
DERIVED = ['enemy_1161_tidmag', 'enemy_1204_msfhu', 'enemy_1204_msfhu_2', 'enemy_1210_msfden', 'enemy_1434_dsshel', 'enemy_1269_nhfly']
ALL = IDS + DERIVED
EFFECTS = ['enemyeffect_12_6','enemyeffect_20_5','enemyeffect_11_2','enemyeffect_11_5','enemyeffect_11_7','enemyeffect_11_6','enemyeffect_16_6','enemyeffect_16_2','enemyeffect_10_8','enemyeffect_17_4','enemyeffect_16_4','enemyeffect_5','enemyeffect_6','enemyeffect_12_9','enemyeffect_7','enemyeffect_8','enemyeffect_16_13','aceffect_band_16']
P = ROOT/'assets/arknights-game-data/zh_CN/gamedata'
ENEMIES = ['battle/enm_pfb_6', 'battle/enm_pfb_8', 'battle/enm_pfb_9', 'battle/enm_pfb_11', 'battle/enm_pfb_12', 'battle/enm_pfb_13', 'battle/enm_pfb_16', 'battle/enm_pfb_17', 'battle/enm_pfb_19', 'battle/enm_pfb_20', 'battle/enm_pfb_33']
SELECT = ENEMIES + ["battle/prefabs/[uc]projectiles","config/buff_template_holder"]
ALIAS = ['stun', 'buff_swim', 'damage_resistance[inf]']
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
    stages=[]
    for p in sorted((P/'levels/activities/act3autochess').rglob('level_*.json')):
        if re.search(r'tr0[1-4]\.json$',p.name): continue
        value=read(p)
        hits=[{'pointer':k,'value':v} for k,v in walk(value) if isinstance(v,str) and v in ALL]
        refIndices=sorted({int(x['pointer'].split('/')[2]) for x in hits if x['pointer'].startswith('/enemyDbRefs/')})
        refs=[{'pointer':'/enemyDbRefs/'+str(i),'value':value['enemyDbRefs'][i]} for i in refIndices]
        associationHits=[{'pointer':k,'value':v} for k,v in walk(value) if isinstance(v,str) and any(z in v for z in ('winfire','sheltr','ads_mark','originum','originium','enemy_bigstorm','enemy_lrcmra','Bmbcar','bmbcar','bmb','lrcmra','orig_aura','coldzone','cold_area','expose','trap_156_dsshell','bonore','tile_originum','originium','ads_mark','tile_shelter','tile_stairs','mark_neutral','rope','trap_156_dsshell','tile_infection','trap_039_dstnta'))]
        def at(q):
            obj=value
            for part in q.strip('/').split('/'):
                obj=obj[int(part)] if isinstance(obj,list) else obj[part.replace('~1','/').replace('~0','~')]
            return obj
        aliases={x['value'].get('key') or x['value'].get('id') for x in refs}
        actionpaths={k.rsplit('/',1)[0] for k,v in walk(value) if '/actions/' in k and k.endswith('/key') and v in aliases}
        stages.append({'scope':'lookup' if p.name=='level_autochess_enemy_data.json' else ('top-level' if p.parent.name=='act3autochess' else 'sub-level'),'source':fingerprint(p),'hits':hits,'enemyDbRefs':refs,'spawnActions':[{'pointer':q,'value':at(q)} for q in sorted(actionpaths)],'associationHits':associationHits,'tileKeys':sorted({t['tileKey'] for t in (value.get('mapData') or {}).get('tiles',[])})})
    return {'roster':IDS, 'derived':DERIVED, 'revision':'9a71210244df6a1db918b9637a43418c4727a5fd','sources':[fingerprint(p) for p in (h,d,a,b,t,rng)],
            'handbook':{k:hand[k] for k in sorted(ALL) if k in hand}, 'database':[{'pointer':'/enemies/'+str(i),'value':x} for i,x in enumerate(db) if x['Key'] in ALL],
            'activityPointer':'/activity/AUTOCHESS/act3autochess/V3_1_1', 
            'candidateTrap':{'source':fingerprint(P/'excel/character_table.json'),'value':read(P/'excel/character_table.json')['trap_156_dsshell']},'lookupReference':{'pointer':'/autoChessData/constData/enemyDataLevelId','value':read(a)['autoChessData']['constData']['enemyDataLevelId']},
            'activity':{x:{k:act[x][k] for k in EFFECTS if k in act[x]} for x in ('effectInfoDataDict','effectBuffInfoDataDict')},
            'specialEnemyInfo':{k:v for k,v in act['specialEnemyInfoDict'].items() if k in ALL or any(i in str(v) for i in ALL)},
            'associationMatches':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and any(z in v for z in ('winfire','sheltr','ads_mark','originum','originium','enemy_bigstorm','enemy_lrcmra','Bmbcar','bmbcar','bmb','lrcmra','orig_aura','coldzone','cold_area','expose','trap_156_dsshell','bonore','tile_originum','originium','ads_mark','tile_shelter','tile_stairs','mark_neutral','rope','trap_156_dsshell','tile_infection','trap_039_dstnta'))],
            'activityIdMatches':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in ALL and '/mode_training_' not in k and not k.startswith('/trainingData/')],
            'effectReferences':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in EFFECTS and '/mode_training_' not in k and not k.startswith('/trainingData/')],
            'levels':stages,'ranges':{k:read(rng)[k] for k in ('x-4','x-5')},'buffAliases':{k:bf[k] for k in ALIAS if k in bf},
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
    pfb=[r.extract_prefabs(paths[k],sm,set(['enemy_1111_ucommd_2', 'enemy_1162_magmot', 'enemy_1183_mlasrt', 'enemy_1203_sfhu', 'enemy_1203_sfhu_2', 'enemy_1209_sfden', 'enemy_1209_sfden_2', 'enemy_1210_msfden_2', 'enemy_1273_stmgun_2', 'enemy_1302_ymtro_2', 'enemy_1321_wdarft', 'enemy_1413_mmstck', 'enemy_1415_mmkabi_2', 'enemy_1424_lrboom', 'enemy_1427_lrnazg', 'enemy_1430_lrrook', 'enemy_1435_dsflys', 'enemy_1438_dspred', 'enemy_2001_duckmi', 'enemy_2002_bearmi', 'enemy_2009_csaudc', 'enemy_2034_sythef', 'enemy_2085_skzjxd', 'enemy_2135_shkrbt', 'enemy_1161_tidmag', 'enemy_1204_msfhu', 'enemy_1204_msfhu_2', 'enemy_1210_msfden', 'enemy_1434_dsshel', 'enemy_1269_nhfly'])) for k in ENEMIES]
    projectile=set(re.findall(r'projectile_[A-Za-z0-9_]+',json.dumps(pfb)))
    pfb.append(r.extract_prefabs(paths[SELECT[-2]],sm,projectile))
    for entry in pfb:
        entry['components']=[c for c in entry['components'] if c['script'].get('cl',c['script'].get('name')) not in SKIP | {'PositionBasedLineRenderer','ThreePartChannelingAnimation'}]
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
    initial=set(keys(pfb)) | {read(P/'buff_table.json')[k]['templateKey'] for k in ALIAS if k in read(P/'buff_table.json')}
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
