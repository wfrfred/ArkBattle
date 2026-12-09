#!/usr/bin/env python3
"""Check archived windows and field identities against the fixed client."""
import argparse
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
BATCH = Path(__file__).resolve().parent
ROOT = BATCH.parents[3]
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from native import Native


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--game', type=Path, required=True)
    n = Native(parser.parse_args().game)
    current = n.provenance()
    for filename in ('counter-path.json', 'counter-fields.json'):
        record = json.loads((BATCH / filename).read_text())
        for key in ('dll', 'metadata'):
            assert current['client'][key]['sha256'] == record['provenance']['client'][key]['sha256'], key
        if filename == 'counter-fields.json':
            row = record['result']
            types = [t for t in n.types if n.typename(t['index']) == row['name']]
            assert len(types) == 1
            fields = n.fields(types[0]['index'])
            assert all(f in fields for f in row['fields'])
            assert all(n.method(m['index']) == m for m in row['methods'])
            continue
        for row in record['result'].values():
            address, end = int(row['address'], 16), int(row['end'], 16)
            if row['method'] is not None:
                assert n.method(row['method']['index']) == row['method']
            actual = n.disassemble_at(address, end - address)
            assert actual['bytesSha256'] == row['bytesSha256'], row['address']
            by_address = {ins['address']: ins for ins in actual['instructions']}
            for ins in row['instructions']:
                got = by_address[ins['address']]
                assert all(got[k] == ins[k] for k in ('bytes', 'mnemonic', 'operands')), ins['address']
        print(filename, 'matched')
    print('selected fields and slots matched')


if __name__ == '__main__':
    main()
