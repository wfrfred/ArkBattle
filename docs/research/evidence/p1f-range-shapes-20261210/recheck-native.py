#!/usr/bin/env python3
"""Verify the recorded native method identities, selected code and fields."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

BATCH = Path(__file__).resolve().parent
ROOT = BATCH.parents[3]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / '.agents/skills/arkbattle-native-research/scripts'))
from native import Native


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--game', type=Path, required=True)
    args = parser.parse_args()
    n = Native(args.game)
    current = n.provenance()
    for filename in ('native.json', 'fields-and-constants.json'):
        record = json.loads((BATCH / filename).read_text())
        for name in ('dll', 'metadata'):
            assert current['client'][name]['sha256'] == record['provenance']['client'][name]['sha256']
        if filename == 'native.json':
            for row in record['result'].values():
                if row.get('method') is not None:
                    assert n.method(row['method']['index']) == row['method']
                start, end = int(row['address'], 16), int(row['end'], 16)
                assert hashlib.sha256(n.pe.read(start, end - start)).hexdigest() == row['bytesSha256']
                for ins in row['instructions']:
                    expected = bytes.fromhex(ins['bytes'])
                    assert n.pe.read(int(ins['address'], 16), len(expected)) == expected
        else:
            for name, rows in record['result']['selectedFields'].items():
                t = next(t for t in n.types if n.typename(t['index']) == name)
                assert all(row in n.fields(t['index']) for row in rows)
            for row in record['result']['constants'].values():
                assert n.pe.read(int(row['address'], 16), 4).hex() == row['bytes']
                assert n.pe.unpack(row['format'], int(row['address'], 16))[0] == row['float32']
        print(filename, 'matched')


if __name__ == '__main__':
    main()
