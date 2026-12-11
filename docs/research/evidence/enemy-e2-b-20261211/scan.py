#!/usr/bin/env python3
import sys, pathlib, json, importlib.util, hashlib, re, argparse
sys.dont_write_bytecode=True
ROOT=pathlib.Path.cwd(); sys.path.insert(0,str(ROOT/'.agents/skills/arkbattle-native-research/scripts'))
from unity_assets import Reader,bundle,serialized,script
from native import fingerprint
spec=importlib.util.spec_from_file_location('helper',ROOT/'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'); h=importlib.util.module_from_spec(spec); spec.loader.exec_module(h)
BASE=pathlib.Path.home()/'.local/share/Steam/steamapps/compatdata/3974169379/pfx/drive_c/Program Files/Hypergryph Launcher/games/Arknights/Arknights_Data/StreamingAssets/AB/Windows'

def read_bundle(path, wanted=None):
    rows=[]; errors=[]; names_index={}; script_rows={}; roots_index={}
    fs,uv=bundle(path)
    for filename,data in fs:
        if filename.endswith(('.resS','.resource')):continue
        state=serialized(data); layouts,externals=h.helper.trees(data); names={}; transforms={}; objects={o['id']:o for o in state['objects']}
        for obj in state['objects']:
            raw=data[obj['start']:obj['start']+obj['size']]
            if obj['classid']==1:
                reader=Reader(raw); reader.read(reader.val('i')*12); reader.val('i'); names[obj['id']]=reader.string()
            elif obj['classid']==4:
                value=h.decode(raw,layouts[obj['typeid']]); transforms[obj['id']]=(value['common:374']['m_PathID'],value['m_Father']['m_PathID'])
            elif obj['classid']==115:script_rows[f'{filename}:{obj["id"]}']=script(obj,data)
        by_owner={owner:tid for tid,(owner,_) in transforms.items()}
        def hierarchy(owner):
            hier=[]; tid=by_owner.get(owner)
            while tid in transforms:
                go,tid=transforms[tid]; hier.append(names.get(go,str(go)))
            return hier[::-1] or [names.get(owner,'')]
        root_owner={owner:hierarchy(owner)[0] for owner in names}
        for owner in names:
            if re.match('enemy_[0-9]+_',names[owner]): names_index.setdefault(names[owner],[]).append({'bundle':str(path.relative_to(BASE)),'file':filename,'id':str(owner),'hierarchy':hierarchy(owner)})
        for obj in state['objects']:
            if obj['classid']!=114:continue
            raw=data[obj['start']:obj['start']+obj['size']]; owner=int.from_bytes(raw[4:12],'little',signed=True); hier=hierarchy(owner); root=hier[0]
            if not root.startswith('enemy_') and wanted is None:continue
            if wanted is not None and not any(root.startswith(w) for w in wanted):continue
            # skip art-only component types; include custom fields, static data and pointers
            try: value=h.decode(raw,layouts[obj['typeid']])
            except Exception as e: errors.append([filename,str(obj['id']),hier,str(e)]);continue
            pointer=value.get('common:490',{}); sf=filename if not pointer.get('m_FileID') else externals[pointer['m_FileID']-1]['path'].split('/')[-1]
            v={k:v for k,v in value.items() if not k.startswith('common:')}
            if not v: continue
            rows.append(dict(bundle=str(path.relative_to(BASE)),file=filename,pathId=str(obj['id']),hierarchy=hier,scriptFile=sf,script=pointer,sha256=hashlib.sha256(raw).hexdigest(),value=v))
    return rows,errors,names_index,script_rows

def main():
    p=argparse.ArgumentParser();p.add_argument('--out',required=True,type=pathlib.Path);p.add_argument('--bundle',action='append',default=[]);p.add_argument('--prefix',action='append');p.add_argument('--index-only',action='store_true');args=p.parse_args();
    files=[BASE/b for b in args.bundle] if args.bundle else sorted((BASE/'battle').glob('enm_pfb_*.ab'))
    args.out.mkdir(parents=True,exist_ok=True); index={};sources=[];errors=[];scripts={}
    for path in files:
        print(path.name,flush=True)
        rows,err,names,sp=read_bundle(path,args.prefix); errors+=err;scripts.update(sp)
        print('objects',len(rows),'roots',len(names),'errors',len(err),flush=True)
        for name,values in names.items():index.setdefault(name,[]).extend(values)
        if not args.index_only:(args.out/(path.stem+'.json')).write_text(json.dumps({'source':fingerprint(path),'rows':rows,'errors':err},ensure_ascii=False))
        sources.append(fingerprint(path))
    (args.out/'index.json').write_text(json.dumps(dict(sources=sources,index=index,errors=errors,scripts=scripts),ensure_ascii=False,indent=2))
if __name__=='__main__': main()
