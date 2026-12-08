#!/usr/bin/env python3
"""Read only the attribute/group fields and binding edges for standard Weaken."""
import argparse
import hashlib
import importlib.util
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
ROOT = Path.cwd()
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from native import fingerprint
from unity_assets import bundle, serialized

reader_path = ROOT / 'docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py'
spec = importlib.util.spec_from_file_location('archived_reader', reader_path)
reader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(reader)

FIELDS = ('buffKey', 'loadFromDB', 'templateKey', 'disableOverride', 'overrideKey',
          'overrideType', 'independentCharacterSource', 'lifeTimeType', 'durationKey',
          'priority', 'priorityBBKeys', 'stripBlackboardParamsWithBuffKey')

def project_buff(buff):
    result = {key: buff[key] for key in FIELDS if key in buff}
    result['attributeModifiers'] = buff['attributes']['attributeModifiers']
    return result

def object_decoder(base, relative, filename):
    path = base / relative
    data = dict(bundle(path)[0])[filename]
    layout, _ = reader.helper.trees(data)
    objects = {str(obj['id']): obj for obj in serialized(data)['objects']}
    def decode(path_id):
        obj = objects[path_id]
        raw = data[obj['start']:obj['start'] + obj['size']]
        return reader.decode(raw, layout[obj['typeid']]), dict(
            file=filename, pathId=path_id, objectSha256=hashlib.sha256(raw).hexdigest())
    return fingerprint(path), decode

def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--game', type=Path, required=True)
    p.add_argument('--out', type=Path, required=True)
    a = p.parse_args()
    base = a.game / 'Arknights_Data/StreamingAssets/AB/Windows'
    sources, prefabs, holders = [], [], []
    selections = [
        ('battle/prefabs/[uc]skills.9ad938.ab', 'CAB-e39773c4d1462aefe0ea30134bbccdbb', [
            ('skchr_frncat_1', '75376970400420682', '_additiveActiveBuffs', 'frncat_s_1[debuff]'),
            ('skchr_tinman_1', '-3864122712601635940', '_activeBuffs', 'tinman_s_1[creator]')]),
        ('battle/prefabs/[uc]equips.77da25.ab', 'CAB-7e3af38637f0d056d61e3e709179a7d1', [
            ('slbell_equip_1_1_p1', '762515236578020841', '_buffs', 'slbell_e_002_tr'),
            ('slbell_equip_1_2_p1', '3368293978382456121', '_buffs', 'slbell_e_002_tr'),
            ('slbell_equip_1_3_p1', '1473720125506194708', '_buffs', 'slbell_e_002_tr')])]
    for relative, filename, objects in selections:
        source, decode = object_decoder(base, relative, filename)
        sources.append(source)
        for name, path_id, field, key in objects:
            value, identity = decode(path_id)
            buffs = value[field]['Array']
            matches = [(i, project_buff(b)) for i, b in enumerate(buffs) if b['buffKey'] == key]
            assert len(matches) == 1, (name, key, matches)
            i, buff = matches[0]
            prefabs.append(dict(name=name, **identity, pointer=f'/{field}/Array/{i}', buff=buff))
    source, decode = object_decoder(base, 'config/buff_template_holder.53b453.ab',
                                     'CAB-7983df61b3ae63c96fb4e076fc3d80af')
    sources.append(source)
    value, identity = decode('6070581171229484677')
    for i, t in enumerate(value['_templates']['Array']):
        if t['templateKey'] not in ('tinman_s_1[creator]', 'tinman_s_1[dot]', 'output_attr_down[atk]', 'ep_break_dark[ratio_atk]'):
            continue
        for event in t['eventToActions']['_items']['Array']:
            actions = json.loads(event['value']['SerializedState'])
            for j, action in enumerate(actions):
                buff = action.get('_buff')
                if isinstance(buff, dict) and buff.get('buffKey', '') in ('attr_down[atk]', 'attr_down[atk][inf]', 'tinman_s_1[dot]'):
                    projection = dict(actionType=action['$type'], buff=project_buff(buff),
                                      owner=action['_buffOwner'], derived=action['_isDerivedBuff'],
                                      finishWithParent=action['_finishDerivedBuffIfParentFinish'])
                elif action.get('_buffKey') == 'attr_down[atk]':
                    projection = dict(actionType=action['$type'], buffKey=action['_buffKey'],
                                      owner=action['_buffOwner'], derived=action['_isDerivedBuff'],
                                      finishWithParent=action['_finishDerivedBuffIfParentFinish'])
                else:
                    continue
                holders.append(dict(templateIndex=i, templateKey=t['templateKey'],
                                    event=event['key'], actionIndex=j, **projection))
    assert len(holders) == 5, holders
    tables = ROOT / 'assets/arknights-game-data/zh_CN/gamedata'
    path = tables / 'buff_table.json'
    db = json.loads(path.read_text())
    mirror = {key: project_buff(db[key]) for key in ('attr_down[atk]', 'attr_down[atk][inf]')}
    mirror_sources = [fingerprint(path)]
    path = tables / 'excel/skill_table.json'
    skills = json.loads(path.read_text())
    skill_params = {}
    for key, keys in [('skchr_tinman_1', ['atk']), ('skchr_frncat_1', ['frncat_s_1[debuff].atk', 'frncat_s_1[debuff].duration'])]:
        skill_params[key] = {b['key']: b['value'] for b in skills[key]['levels'][-1]['blackboard'] if b['key'] in keys}
    mirror_sources.append(fingerprint(path))
    path = tables / 'excel/battle_equip_table.json'
    equips = json.loads(path.read_text())
    trait_params = [{b['key']: b['value'] for b in phase['parts'][0]['overrideTraitDataBundle']['candidates'][0]['blackboard']}
                    for phase in equips['uniequip_002_slbell']['phases']]
    mirror_sources.append(fingerprint(path))
    result = dict(provenance=dict(collectedOn='2026-12-09', sources=sources, mirrorSources=mirror_sources,
                                  scope='Selected configuration fields only; no execution or hotfix verification.'),
                  result=dict(prefabs=prefabs, holder=dict(**identity, actions=holders),
                              buffDB=mirror, maxSkillParams=skill_params, hexerModuleTraitParams=trait_params))
    a.out.parent.mkdir(parents=True, exist_ok=True)
    a.out.write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n')

if __name__ == '__main__':
    main()
