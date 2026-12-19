"""Print the selected HUD fields from the two UI bundles and sample unit prefabs."""
from pathlib import Path
from runpy import run_path
import json
import re
import sys

reader = run_path('docs/research/evidence/targeting-pipeline-20261109/content/extract_content.py')
base = Path(sys.argv[1]) / 'Arknights_Data/StreamingAssets/AB/Windows'
hot = base.parents[2] / 'PersistentData/Bundles'
roots = re.compile(r'hud_unit|(?:char|enemy|enemy_boss)_(?:(?:sp(?:_cast)?|hp|ep)_slider|slider_background|bullet_bar|skill_mark_panel)')
fields = set("""
m_SizeDelta m_AnchoredPosition m_AnchorMin m_AnchorMax m_LocalScale m_Color
m_CellSize m_Spacing m_ChildAlignment m_IgnoreLayout m_VerticalFit m_Constraint
m_ReferenceResolution m_ScreenMatchMode m_MatchWidthOrHeight m_UiScaleMode
m_FillMethod m_FillOrigin m_FillClockwise _gapFactor _from _to _duration _loop
""".split())
hosts = {'char_208_melan', 'char_311_mudrok', 'char_180_amgoat', 'char_151_myrtle',
         'enemy_10087_hlchgr', 'enemy_10088_hlsnip', 'enemy_10088_hlsnip_2'}
unit_fields = {'_uiMountPoint', '_unitHudOffset', '_hudPluginReplacePairs',
               '_alwaysShowHp', '_alwaysHideHp', '_showSpAsBulletMode', '_hideBulletSpModes'}


def inspect(data):
    layouts, _ = reader['helper'].trees(data)
    names, transforms, parts = {}, {}, {}
    for item in reader['serialized'](data)['objects']:
        kind = item['classid']
        if kind not in (1, 4, 224, 114):
            continue
        raw = data[item['start']:item['start'] + item['size']]
        if kind == 1:
            stream = reader['Reader'](raw)
            stream.read(stream.val('i') * 12)
            stream.val('i')
            names[item['id']] = stream.string()
            continue
        obj = reader['decode'](raw, layouts[item['typeid']])
        owner = obj['common:374']['m_PathID']
        if kind in (4, 224):
            transforms[item['id']] = (owner, obj['m_Father']['m_PathID'])
        parts.setdefault(owner, []).append(obj)

    for owner, name in names.items():
        if name in hosts:
            for part in parts.get(owner, []):
                if '_unitHudOffset' in part:
                    print(name, json.dumps({k: v for k, v in part.items() if k in unit_fields}))

    for key in transforms:
        chain = []
        while key:
            owner, key = transforms[key]
            chain.append(owner)
        path = [names[n] for n in reversed(chain)]
        if path[-1] == 'panel_hud':
            print('/'.join(path))
        if roots.fullmatch(path[0]) or path[-1] == 'panel_root_scaler':
            for part in parts[chain[0]]:
                selected = {k: v for k, v in part.items() if k in fields}
                if selected:
                    print('/'.join(path), json.dumps(selected))


paths = [base / 'battle/[pack]common.16e387.ab', base / 'arts/ui/[uc]battlecommon.8942c7.ab',
         base / 'battle/enm_pfb_3.dbefef.ab', hot / 'battle/enm_pfb_2.a3c685.ab']
paths.extend(next(base.glob(f'charpack/{name}.*.ab')) for name in sorted(hosts) if name.startswith('char_'))
for path in paths:
    for entry, data in reader['bundle'](path)[0]:
        if not entry.endswith(('.resS', '.resource')):
            inspect(data)
