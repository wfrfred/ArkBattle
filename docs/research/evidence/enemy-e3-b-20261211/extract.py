#!/usr/bin/env python3
"""Read-only selection of the E3-B thematic roots and actual corpse companions and directly bound assets."""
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
IDS = set(['enemy_1158_divman', 'enemy_1160_hvyslr', 'enemy_1160_hvyslr_2', 'enemy_1161_tidmag', 'enemy_1161_tidmag_2', 'enemy_1195_sfyin', 'enemy_1195_sfyin_2', 'enemy_1197_sfshu', 'enemy_1197_sfshu_2', 'enemy_1199_sfjin', 'enemy_1207_sfji', 'enemy_1207_sfji_2', 'enemy_1229_darmy', 'enemy_1229_darmy_2', 'enemy_1234_dsubrl', 'enemy_1234_dsubrl_2', 'enemy_1267_nhpbr', 'enemy_1267_nhpbr_2', 'enemy_1270_nhstlk', 'enemy_1270_nhstlk_2'])
COMPANIONS = set(['enemy_1196_msfyin', 'enemy_1196_msfyin_2', 'enemy_1198_msfshu', 'enemy_1198_msfshu_2', 'enemy_1200_msfjin', 'enemy_1208_msfji', 'enemy_1208_msfji_2'])
P = ROOT/'assets/arknights-game-data/zh_CN/gamedata'
SELECT = ['battle/enm_pfb_'+str(i) for i in range(7,12)] + ['battle/prefabs/[uc]projectiles', 'battle/prefabs/[uc]skills','config/buff_template_holder']
ALIAS = ['stun','status_resistance[inf]']
SKIP = {'UberEffectEmitter','BoneFollower','ShadowController','SkeletonAnimation','SingleSpineAnimator','EffectBehaviour','ChainLightningEffectBehaviour','BoxColliderLineEffectBehaviour','EffectWhenPlayAnimation','SimpleUnitAnimatorHooker','EmptyAnimator','AnimatorAbilityEffect','FaceSwitcher','ReadyEnemySkillEffect','Rigidbody2D'}
GAME = pathlib.Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights'
def read(p): return json.loads(p.read_text())
def dump(p,v): p.write_text(json.dumps(v, ensure_ascii=False,indent=2)+'\n')
def walk(x,p=''):
    if isinstance(x, dict):
        for k,v in x.items(): yield from walk(v,p+'/'+k.replace('~','~0').replace('/','~1'))
    elif isinstance(x,list):
        for i,v in enumerate(x): yield from walk(v,p+'/'+str(i))
    else: yield p,x
def tables():
    h=P/'excel/enemy_handbook_table.json'; d=P/'levels/enemydata/enemy_database.json'; a=P/'excel/activity_table.json'
    db=read(d)['enemies']; hand=read(h)['enemyData']; act=read(a)['activity']['AUTOCHESS']['act3autochess']['V3_1_1']
    allids=IDS|COMPANIONS
    stages=[]
    for p in sorted((P/'levels/activities/act3autochess').rglob('level_*.json')):
        if re.search(r'tr0[1-4]\.json$',p.name): continue
        v=read(p)
        hits=[{'pointer':k,'value':x} for k,x in walk(v) if isinstance(x,str) and x in allids]
        seaTiles=[{'pointer':'/mapData/tiles/'+str(i),'value':x} for i,x in enumerate((v.get('mapData') or {}).get('tiles') or []) if x.get('tileKey')=='tile_deepsea']
        seaCtrl=[{'pointer':'/predefines/tokenInsts/'+str(i),'value':x} for i,x in enumerate((v.get('predefines') or {}).get('tokenInsts') or []) if (x.get('inst') or {}).get('characterKey')=='trap_042_tidectrl']
        stages.append({'source':fingerprint(p),'hits':hits, 'deepseaTiles':seaTiles, 'deepseaController':seaCtrl})
    matches=[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in allids and not k.startswith('/trainingData/')]
    effects={x['pointer'].split('/')[2] for x in matches if x['pointer'].startswith('/effectBuffInfoDataDict/')}
    spec={x['pointer'].split('/')[2] for x in matches if x['pointer'].startswith('/specialEnemyInfoDict/')}
    skill=P/'excel/skill_table.json'; char=P/'excel/character_table.json'; rng=P/'excel/range_table.json'; tile=P/'excel/stage_table.json'; bf=P/'battle/buff_template_data.json'
    mirror=read(bf)
    eventnames={k:list(mirror[k]['eventToActions']) for k in ('enemy_dead_spawn','enemy_dead_spawn[sfji]','enemy_nhstlk_t[bleeding]','enemy_dsubrl_aoe[aura]','trap_creep_ep_damage','trap_creep_apply_ep_damage','polluted_area','enemy_divman_swim','enemy_hvyslr_drown','projectile_on_killed','switch_mode_restart_fsm')}
    return {'revision':'9a71210244df6a1db918b9637a43418c4727a5fd','sources':[fingerprint(p) for p in (h,d,a,skill,char,rng,tile,bf)],'range':{'x-5':read(rng)['x-5']},'deepseaSkill':read(skill)['sktok_tidectrl_3']['levels'][0],'deepseaCharacterSkill':read(char)['trap_042_tidectrl']['skills'],'deepseaTile':read(tile)['tileInfo']['tile_deepsea'],'mirrorEventNames':eventnames,
            'handbook':{k:hand[k] for k in sorted(allids) if k in hand},'database':[{'pointer':'/enemies/'+str(i),'value':x} for i,x in enumerate(db) if x['Key'] in allids],
            'activityPointer':'/activity/AUTOCHESS/act3autochess/V3_1_1',
            'activity':{'effectBuffInfoDataDict':{k:act['effectBuffInfoDataDict'][k] for k in sorted(effects)},
                        'effectInfoDataDict':{k:act['effectInfoDataDict'][k] for k in sorted(effects)},
                        'specialEnemyInfoDict':{k:act['specialEnemyInfoDict'][k] for k in sorted(spec)}},
            'activityIdMatches':matches,'effectReferences':[{'pointer':k,'value':v} for k,v in walk(act) if isinstance(v,str) and v in effects and not k.startswith('/trainingData/')],
            'levels':stages}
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
    pfb=[r.extract_prefabs(paths[k],sm,IDS|COMPANIONS) for k in SELECT[:5]]
    projectile={v for _,v in walk(pfb) if isinstance(v,str) and v.startswith('projectile_enemy_')}
    pfb.append(r.extract_prefabs(paths[SELECT[5]],sm,projectile))
    pfb.append(r.extract_prefabs(paths[SELECT[6]],sm,{'sktok_tidectrl_3'}))
    for entry in pfb:
        entry['components']=[c for c in entry['components'] if c['script'].get('cl') not in SKIP and '_hitEffects' not in c['fields'] and '_replaceHitEffectAfterFirstHit' not in c['fields']]
    # Select installed template dependencies by exact key, including resolved DB aliases.
    allrows={}
    for n,d in bundle(paths[SELECT[7]])[0]:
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
    initial=set(keys(pfb))|set(keys(tables()['database']))
    pending=set(initial); done=set()
    while pending:
        k=pending.pop()
        if k in done:continue
        done.add(k);pending.update(set(keys(allrows[k]))-done)
    cfg={'provenance':{'manifest':fingerprint(hot/'hot_update_list.json'),'versionId':manifest['versionId'],'baseManifest':fingerprint(base/'hot_update_list.json'),'baseVersionId':base_manifest['versionId'],'selectedEntries':entries,'scripts':fingerprint(sp),'helper':fingerprint(HELPER),'decoder':fingerprint(DECODE)},'scope':'Behavior components (including fieldless trigger types), exact hierarchy/serialized IDs; visual-only fields excluded. Base/hot selection by active manifest, no runtime Lua confirmation.','prefabs':pfb,'holder':{'source':fingerprint(paths[SELECT[7]]),'initialKeys':sorted(initial),'templates':[allrows[k] for k in sorted(done,key=lambda k:allrows[k]['index'])]}}
    dump(a.out/'tables.json',tables());dump(a.out/'config.json',cfg)
    print('levels',len(tables()['levels']),'components',sum(len(x['components']) for x in pfb),'errors',sum(len(x['failures']) for x in pfb),'holder',len(done))
if __name__=='__main__':main()
