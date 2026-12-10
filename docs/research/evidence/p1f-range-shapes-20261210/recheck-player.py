#!/usr/bin/env python3
"""Re-extract the two named Unity radius symbols and constants only."""
import argparse
import json
import struct
import sys
from pathlib import Path

import capstone

BATCH = Path(__file__).resolve().parent
ROOT = BATCH.parents[3]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from native import PE, fingerprint

SYMBOLS = {
    '?CircleCollider2D_Set_Custom_PropRadius@@YAXPEAVScriptingBackendNativeObjectPtrOpaque@@M@Z': 0x1801d2930,
    '?SetRadius@CircleCollider2D@@QEAAXM@Z': 0x180b5802f,
}


def collect(game):
    dll = game / 'UnityPlayer.dll'
    pdb = game / 'UnityPlayer.pdb'
    pe = PE(dll)
    p = pdb.read_bytes()
    # Resolve the actual MSF directory, not stale PDB pages. Verify RSDS
    # GUID+age against stream 1 and the DBI header (stream 3).
    rsds = pe.data.index(b'RSDS')
    guid = pe.data[rsds + 4:rsds + 20]
    age = pe.data[rsds + 20:rsds + 24]
    page_size, _, _, directory_size, _, map_block = struct.unpack_from('<6I', p, 32)
    directory_pages = struct.unpack_from('<' + 'I' * ((directory_size + page_size - 1) // page_size),
                                         p, map_block * page_size)
    directory = b''.join(p[b * page_size:(b + 1) * page_size] for b in directory_pages)[:directory_size]
    count = struct.unpack_from('<I', directory)[0]
    sizes = struct.unpack_from('<' + 'I' * count, directory, 4)
    cursor = 4 + count * 4
    streams = {}
    for index, size in enumerate(sizes):
        if size == 0xffffffff:
            continue
        pages = (size + page_size - 1) // page_size
        streams[index] = struct.unpack_from('<' + 'I' * pages, directory, cursor)
        cursor += pages * 4

    def read_stream(index):
        return b''.join(p[b * page_size:(b + 1) * page_size] for b in streams[index])[:sizes[index]]

    info, dbi = read_stream(1), read_stream(3)
    assert info[8:12] == dbi[8:12] == age and info[12:28] == guid
    symbol_stream_index = struct.unpack_from('<H', dbi, 20)[0]
    symbol_stream = read_stream(symbol_stream_index)
    cs = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_64)
    symbols = {}
    for name, end in SYMBOLS.items():
        # CodeView S_PUB32: record length, kind, flags, offset, section, name.
        name_offset = symbol_stream.index(name.encode() + b'\0')
        start = name_offset - 14
        length, kind, flags, offset, section = struct.unpack_from('<HHIIH', symbol_stream, start)
        assert kind == 0x110e and flags & 2 and section == 1
        va = pe.sections[section - 1]['address'] + offset
        instructions = [
            dict(playerVA=hex(i.address), bytes=i.bytes.hex(), mnemonic=i.mnemonic, operands=i.op_str)
            for i in cs.disasm(pe.read(va, end - va), va)
        ]
        assert int(instructions[-1]['playerVA'], 16) + len(bytes.fromhex(instructions[-1]['bytes'])) == end
        symbols[name] = dict(pdbSymbolStreamOffset=start, recordBytes=symbol_stream[start:start + length + 2].hex(),
                             section=section, offset=offset, playerVA=hex(va), endVA=hex(end),
                             selectedCode=instructions)
    constants = {}
    for name, va in [('changeTolerance', 0x18176131c), ('minimum', 0x181796430), ('maximum', 0x1817ce208)]:
        constants[name] = dict(playerVA=hex(va), bytes=pe.read(va, 4).hex(), value=pe.unpack('<f', va)[0])
    return dict(
        provenance=dict(playerDll=fingerprint(dll), playerPdb=fingerprint(pdb), guidBytes=guid.hex(),
                        age=struct.unpack('<I', age)[0], pdbInfoStream=1, pdbDbiStream=3, pdbSymbolStream=symbol_stream_index,
                        scope='Static named property setter only; no contact/query geometry or runtime observation.'),
        result=dict(symbols=symbols, constants=constants))


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--game', type=Path, required=True)
    parser.add_argument('--collect', action='store_true')
    args = parser.parse_args()
    current = collect(args.game)
    target = BATCH / 'player-radius.json'
    if args.collect:
        target.write_text(json.dumps(current, indent=2) + '\n')
    else:
        expected = json.loads(target.read_text())
        for name in ('playerDll', 'playerPdb'):
            assert expected['provenance'][name]['sha256'] == current['provenance'][name]['sha256']
        assert expected['result'] == current['result']
        print('Unity radius symbols and constants matched')


if __name__ == '__main__':
    main()
