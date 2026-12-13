"""Usage: python3 -B verify.py /path/to/Arknights > verify-result.json

Requires the repository's native.py and its dependencies on PYTHONPATH, plus
unicorn==2.1.4. No game process, DLL loading by the host, or file modification.
"""
import hashlib
import json
import struct
import sys
from pathlib import Path

import unicorn as uc
from unicorn.x86_const import (
    UC_X86_REG_RAX as AX, UC_X86_REG_RCX as CX, UC_X86_REG_RDX as DX,
    UC_X86_REG_R8 as R8, UC_X86_REG_R9 as R9, UC_X86_REG_RIP as IP,
    UC_X86_REG_RSP as SP,
)
from native import PE

game = Path(sys.argv[1])
pe = PE(game / "GameAssembly.dll")
metadata = game / "Arknights_Data/il2cpp_data/Metadata/global-metadata.dat"
fingerprints = dict(dll=hashlib.sha256(pe.data).hexdigest(),
                    metadata=hashlib.sha256(metadata.read_bytes()).hexdigest())
if fingerprints != dict(dll="814b3bc4344cc46df5d1e0b5817acb41510f46d22e611c509688e9829e660c81",
                        metadata="b441c2bcee7b8fd309894239156ebff019d36cf76180901f45a8a231e99b0084"):
    raise ValueError("Unexpected build")
if not __debug__:
    raise ValueError("Run with assertions enabled")

u = uc.Uc(uc.UC_ARCH_X86, uc.UC_MODE_64)
CARD, DATA, SEL, SOURCE = 0x100000, 0x101000, 0x102000, 0x103000
STACK, STOP = 0x1fff08, 0x1ff000
u.mem_map(CARD, 0x100000)


def put(p, x):
    u.mem_write(p, struct.pack("<q", x))


def read(p):
    return struct.unpack("<q", u.mem_read(p, 8))[0]


def page(u, access, address, size, value, user):
    p = address & ~4095
    for section in pe.sections:
        off = p - section["address"]
        if section["name"] in (".text", "il2cpp", ".rdata", ".data") and 0 <= off < section["size"]:
            mode = uc.UC_PROT_EXEC if section["executable"] else uc.UC_PROT_WRITE
            u.mem_map(p, 4096, uc.UC_PROT_READ | mode)
            if off < section["raw_size"]:
                u.mem_write(p, pe.read(p, min(section["raw_size"] - off, 4096)))
            return True
    raise ValueError((hex(address), hex(u.reg_read(IP))))


u.hook_add(uc.UC_HOOK_MEM_UNMAPPED, page)
# Resolve class slots for Card, CharacterCard, TokenCard, RemoteConfig, BattleUtil.
# Static delegates are all null (ordinary paths).
slots = [0x188d41060, 0x188d412b0, 0x188d422e0, 0x188c39e60, 0x188c839b0]
classes = [0x110000 + i * 0x2000 for i in range(len(slots))]
for slot, klass in zip(slots, classes):
    if not any(lo <= slot <= hi for lo, hi, _ in u.mem_regions()):
        page(u, None, slot, None, None, None)
    put(slot, klass)
    put(klass + 0xb8, klass + 4096)

# isInfinity, ignoreExcludeFromBattle, notShowInDeck, isHiddenByCardState
character = [0x180719230, 0x180704370, 0x180704dc0, 0x1807044e0]
token = [0x18072caf0, 0x18072c890, 0x18072cd70, 0x18072ca70]
for cls, entries in zip(classes[1:3], (character, token)):
    for slot, addr in zip((4, 6, 7, 14), entries):
        put(cls + 0x140 + slot * 16, addr)

CONFIG, KEYS, TAGS, METHOD = 0x104000, 0x105000, 0x106000, 0x107000
put(CONFIG + 0x10, CONFIG + 0x100)
u.mem_write(CONFIG + 0x13f, b"\1")  # enableBattleDeckHiddenReason
put(KEYS + 0x10, KEYS + 0x100)
put(CARD + 0x40, KEYS)
put(CARD + 0x20, DATA)
put(SEL + 0x20, TAGS)  # empty string[]
page(u, None, 0x188d10330, None, None, None)
put(0x188d10330, METHOD)
put(METHOD + 0x38, METHOD + 0x100)
put(METHOD + 0x100, METHOD + 0x200)
u.mem_write(METHOD + 0x336, b"\1")


def stub(u, addr, size, user):
    if addr == 0x185674df0:  # RemoteConfig singleton
        u.reg_write(AX, CONFIG)
    elif addr == 0x180005310:  # empty mapTags count from 0x18475c061
        assert read(u.reg_read(SP)) == 0x18475c066 and u.reg_read(R8) == TAGS
        u.reg_write(AX, read(TAGS + 0x18))
    else:
        assert addr == 0x1804a64c0  # metadata already initialized
    sp = u.reg_read(SP)
    u.reg_write(SP, sp + 8)
    u.reg_write(IP, read(sp))


for addr in (0x1804a64c0, 0x185674df0, 0x180005310):
    u.hook_add(uc.UC_HOOK_CODE, stub, begin=addr, end=addr)


def run(addr, cx=CARD, dx=0, r8=0):
    put(STACK, STOP)
    for reg, x in ((SP, STACK), (CX, cx), (DX, dx), (R8, r8), (R9, 0)):
        u.reg_write(reg, x)
    u.emu_start(addr, STOP, count=5000)
    assert u.reg_read(IP) == STOP, hex(u.reg_read(IP))
    return u.reg_read(AX) & 255


# Unboxed DeckSelector: categoryMask +0 and three flags +0x29..+0x2b.
selectors = {
    "svash2_s_3": (639, 0, 1, 0),
    "svash2_s_3_right": (35, 0, 1, 0),
    "makiri_s_2": (20, 0, 0, 1),
    "CSR-X": (639, 1, 1, 1),
}
cases = [
    # Profession, state, excluded, hidden keys, notShowInDeck, stock, host alive, infinite, ignore exclusion
    (4, 1, 0, 0, 0, 1, 1, 1, 0), (4, 1, 1, 0, 0, 1, 1, 1, 0), (4, 1, 0, 1, 0, 1, 1, 1, 0),
    (8, 1, 0, 0, 0, 1, 1, 1, 0), (8, 1, 1, 0, 0, 1, 1, 1, 0),
    (1, 1, 0, 0, 0, 1, 1, 1, 0), (1, 1, 1, 0, 0, 1, 1, 1, 0),
    (4, 2, 0, 0, 0, 1, 1, 1, 0), (4, 3, 0, 0, 0, 1, 1, 1, 0), (4, 4, 0, 0, 0, 1, 1, 1, 0),
    (128, 1, 0, 0, 0, 1, 1, 0, 0), (128, 1, 0, 0, 1, 1, 1, 0, 0),
    (128, 1, 0, 0, 0, 1, 0, 0, 0), (128, 4, 0, 0, 0, 0, 1, 0, 0),
    (128, 1, 1, 0, 1, 0, 1, 1, 1), (4, 0, 0, 0, 0, 1, 1, 1, 0),
    (32, 1, 0, 0, 0, 1, 1, 1, 0), (4, 3, 0, 1, 0, 1, 1, 1, 0),
]
rows = []
for case in cases:
    profession, state, excluded, keys, permanent, stock, alive, infinite, ignore = case
    is_token = profession == 128
    put(CARD, classes[2 if is_token else 1])
    put(CARD + 0x18, stock)
    put(DATA + 0x70, profession)
    put(CARD + 0x1c0, state)
    u.mem_write(CARD + 0x131, bytes([excluded]))
    put(KEYS + 0x120, keys)
    if is_token:
        u.mem_write(CARD + 0x1ec, bytes([alive]))
        u.mem_write(CARD + 0x1fc, bytes([infinite, ignore, permanent]))
    hidden_state = run((token if is_token else character)[3])
    values = [run(0x1807045b0), hidden_state, run(0x180704720), run(0x180704ba0), run(0x180704b00), run(0x180704840)]
    for mask, hand, listed, by_state in selectors.values():
        put(SEL, mask)
        u.mem_write(SEL + 0x29, bytes([hand, listed, by_state]))
        values.append(run(0x18071ee90, SEL, CARD, SOURCE))
    assert set(values) <= {0, 1}
    rows.append([*case, *values])

columns = ["profession", "state", "excluded", "hiddenKeys", "notShowInDeck",
           "stock", "hostAlive", "infinite", "ignoreExclude", "hiddenExcludeInternal",
           "hiddenByState", "hidden", "show", "inList", "inHand", *selectors]
print(json.dumps(dict(fingerprints=fingerprints, unicorn=uc.__version__, selectors=selectors,
                      columns=columns, rows=rows), indent=2))
