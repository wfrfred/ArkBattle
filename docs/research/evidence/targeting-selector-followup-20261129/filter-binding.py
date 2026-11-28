#!/usr/bin/env python3
"""Resolve the encoded MethodDef used by the ALL filter's actual registration."""
import argparse
import json
from pathlib import Path
import sys
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path.cwd() / '.agents/skills/arkbattle-native-research/scripts'))
from native import PE, DEFAULT_GAME, fingerprint

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--game', type=Path, default=DEFAULT_GAME)
parser.add_argument('--out', type=Path, required=True)
args = parser.parse_args()
dll = args.game / 'GameAssembly.dll'
source = fingerprint(dll)
assert source['sha256'] == 'cf7956bf88a61986859ef55c026d231713e2d12cf69ffd9a19779ab491cf76ff'
address = 0x188c327b8
raw = PE(dll).unpack('<Q', address)[0]
assert raw >> 29 == 3 and (raw & 0x1ffffffe) >> 1 == 75926
payload = {'provenance': {'collectedOn': '2026-11-29', 'dll': source,
    'script': fingerprint(Path(__file__)),
    'scope': 'Encoded MethodDef loaded by _CreateFilterFuncs at 0x180a22ba7 before dictionary key 0 addition.'},
    'result': {'address': hex(address), 'encodedUsage': hex(raw), 'usage': raw >> 29,
               'methodDefinitionIndex': (raw & 0x1ffffffe) >> 1, 'delegateRegistrationKey': 0}}
args.out.parent.mkdir(parents=True, exist_ok=True)
args.out.write_text(json.dumps(payload, indent=2) + '\n')
