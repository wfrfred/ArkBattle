"""From repo root: python timer.py --game /path/to/Arknights > timer.json"""
import argparse
import bisect
import hashlib
import json
import struct
import sys
from pathlib import Path

import capstone as cs

sys.dont_write_bytecode = True
sys.path.insert(0, '.agents/skills/arkbattle-native-research/scripts')
from native import Native

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--game', required=True)
n = Native(parser.parse_args().game)
hashes = {k: n.provenance()['client'][k]['sha256'] for k in ('dll', 'metadata')}
assert hashes == dict(dll='814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81',
                      metadata='b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084')
cs64 = cs.Cs(cs.CS_ARCH_X86, cs.CS_MODE_64)
cs64.detail = True


def body(index):
    start = n.methods[index]['address']
    end = n.addresses[bisect.bisect_right(n.addresses, start)]
    code = n.pe.read(start, end - start)
    rows = list(cs64.disasm(code, start))
    assert rows[-1].address + rows[-1].size == end, index
    return rows


def line(r):
    return f'{r.address:#x} {r.bytes.hex()} {r.mnemonic} {r.op_str}'.rstrip()


def method(index):
    m = n.method(index)
    return f"{index} {m['fullname']} {m['address']:#x}"


buff = n.types[n.methods[66586]['declaringType']]
timer = n.types[n.methods[26709]['declaringType']]
types = [buff, timer, n.types[n.methods[26696]['declaringType']], n.types[n.methods[31798]['declaringType']]]
fields = {n.typename(t['index']): [[f['name'], f['typeName'], f['static'], hex(f['offset'])]
                                    for f in n.fields(t['index']) if f['name'] in
                                    ('m_triggerTimer', 'm_periodTime', 'm_remainingTime') or f['offset'] == 0xa8]
          for t in types}
hits = {}
for index in range(buff['methodStart'], buff['methodStart'] + buff['methodCount']):
    for row in body(index):
        if any(o.type == cs.x86.X86_OP_MEM and o.mem.disp == 0xa8 and o.mem.base not in
               (cs.x86.X86_REG_RSP, cs.x86.X86_REG_RIP) for o in row.operands):
            hits.setdefault(method(index), []).append(line(row))

slots = {}
for slot in (4, 5, 7):
    pos = n.table(17)[0] + 4 * (timer['vtableStart'] + slot)
    encoded, = struct.unpack_from('<I', n.metadata, pos)
    target = (encoded & 0x1fffffff) >> 1
    assert encoded >> 29 == 3 and n.methods[target]['slot'] == slot
    slots[slot] = [hex(encoded), method(target)]

edges = {}
for target in (66586, 66619, 66836, 68114):
    refs = n.xrefs(n.methods[target]['address'])
    for cand in refs['candidates']:
        index, = cand['precedingMethodCandidates']
        row, = [r for r in body(index) if hex(r.address) == cand['address']]
        assert row.mnemonic in ('call', 'jmp') and row.operands[0].imm == n.methods[target]['address']
        edges.setdefault(method(target), []).append([method(index), line(row)])

windows = {}
for index, lo, hi in [(66613, 0x1806c87dc, 0x1806c8988),
                      (66567, 0x1806cf8e4, 0x1806cf8fe), (66765, 0x1806cad19, 0x1806cad2b),
                      (66585, 0x1806d0b27, 0x1806d0b3d), (66586, 0x1806d0bb7, 0x1806d0bc4),
                      (75660, 0x180a053d3, 0x180a053fa), (66619, 0x1806cdd57, 0x1806cdd89),
                      (26696, 0x181e4aacc, 0x181e4aafe), (26700, 0x181e4a6ca, 0x181e4a6de),
                      (26706, 0x181e4bbcc, 0x181e4bc17)]:
    rows = [r for r in body(index) if lo <= r.address < hi]
    assert rows[0].address == lo and rows[-1].address + rows[-1].size == hi
    windows[method(index)] = [line(r) for r in rows]
for index in (66611, 66773, 26697, 26702, 26709, 26710):
    data = n.disassemble(index)
    assert data['fullyDecoded']
    windows[method(index)] = [line(row) for row in body(index)
                              if row.address < int(data['end'], 16)]
for start in (0x18000e3a0, 0x180005610):
    windows[hex(start)] = []
    for row in cs64.disasm(n.pe.read(start, 0x70), start):
        windows[hex(start)].append(line(row))
        if row.mnemonic == 'jmp':
            break

table = Path('assets/arknights-game-data/zh_CN/gamedata/battle/buff_template_data.json')
data = table.read_bytes()
hashes[str(table)] = hashlib.sha256(data).hexdigest()
assert hashes[str(table)] == 'e5ba32f7e9953e352bd4f813ffa45de61674e18aae18f5e8e40a4d22583fcdf2'
templates = json.loads(data)
bindings = {kind: [key for key, t in templates.items() if ('Nodes+' + kind + ',') in json.dumps(t)]
            for kind in ('ResetAllBuffsTriggerTimer', 'UpdatePalsyDecayInterval')}
print(json.dumps(dict(sha256=hashes, capstone=cs.__version__, fields=fields, slots=slots,
                      buffMethods=buff['methodCount'], displacementCandidates=hits,
                      directE8E9=edges, templates=bindings, windows=windows), indent=2))
