"""Run at repo root with native.py on PYTHONPATH. Pass the PC game root as argv[1]."""
import hashlib
import json
from pathlib import Path
import struct
import sys

from native import PE


table = Path('assets/arknights-game-data/zh_CN/gamedata/battle/buff_template_data.json')
raw = table.read_bytes()
sha = hashlib.sha256(raw).hexdigest()
assert sha == 'e5ba32f7e9953e352bd4f813ffa45de61674e18aae18f5e8e40a4d22583fcdf2'
templates = json.loads(raw)
outer = '[g]trigger_burn'
child = '[env]burn_dmg'
other = '[env]burn'
assert templates[outer]['eventToActions']['ON_BUFF_TRIGGER'][0]['_failNodes'][0]['_buff']['templateKey'] == child
alt = templates[other]['eventToActions']['ON_BUFF_START'][0]
assert alt['_buff']['templateKey'] == child

reset = json.loads(Path('docs/research/evidence/buff-slowdown-20261212/timer.json').read_bytes())
game = Path(sys.argv[1])
pe = PE(game / 'GameAssembly.dll')
metadata = (game / 'Arknights_Data/il2cpp_data/Metadata/global-metadata.dat').read_bytes()
hashes = {'dll': hashlib.sha256(pe.data).hexdigest(), 'metadata': hashlib.sha256(metadata).hexdigest()}
assert all(reset['sha256'][k] == v for k, v in hashes.items())
records, size, data, length = struct.unpack_from('<4I', metadata, 8)
keys = {}
for line in reset['windows']['66613 Torappu.Battle.Buff.Reset 0x1806c7cb0']:
    address, code, _ = line.split(' ', 2)
    if address not in ('0x1806c8873', '0x1806c88aa', '0x1806c891d'):
        continue
    va = int(address, 16)
    ins = pe.read(va, 7)
    assert ins.hex() == code and ins[:3] == bytes.fromhex('488b15')
    slot = hex(va + 7 + struct.unpack_from('<i', ins, 3)[0])
    enc, = pe.unpack('<Q', int(slot, 16))
    index = (enc & 0x1fffffff) >> 1
    assert enc >> 29 == 5 and enc & 1 and 8 * index + 8 <= size
    count, offset = struct.unpack_from('<II', metadata, records + 8 * index)
    assert count + offset <= length
    value = metadata[data + offset:data + offset + count].decode('utf-8')
    keys[address] = dict(slot=slot, encoded=hex(enc), literalIndex=index, value=value)
assert len(keys) == 3

print(json.dumps(dict(
    provenance=dict(source=dict(path=str(table), sha256=sha, bytes=len(raw),
                                gitCommit='9a71210244df6a1db918b9637a43418c4727a5fd'),
                    clientSha256=hashes, reset='buff-slowdown-20261212/timer.json',
                    scope='Mirror JSON pointers, plus ordinary Buff.Reset key literals. No prefab, instance overrides, game execution or active hotfix verification.'),
    result=dict(resetKeys=keys, selections={
        '/' + outer: templates[outer],
        '/' + child: templates[child],
        '/' + other + '/eventToActions/ON_BUFF_START/0': alt,
    })), indent=2, ensure_ascii=False))
