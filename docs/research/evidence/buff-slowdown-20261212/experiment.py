"""Usage: python3 -B experiment.py /path/to/Arknights > result.json

Requires the repository's native.py and its dependencies on PYTHONPATH, plus
unicorn==2.1.4. No game process, DLL loading by the host, or file modification.
"""
import hashlib
import json
import struct
import sys
from collections import Counter
from pathlib import Path

import unicorn as uc
from unicorn.x86_const import (
    UC_X86_REG_RAX as AX, UC_X86_REG_RCX as CX, UC_X86_REG_RDX as DX,
    UC_X86_REG_R8 as R8, UC_X86_REG_R9 as R9, UC_X86_REG_RIP as IP,
    UC_X86_REG_RSP as SP, UC_X86_REG_XMM0 as XMM0,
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
B, T, V, E = 0x100000, 0x101000, 0x102000, 0x103000  # Buff, timer, class, owner
STACK, STOP = 0x1fff08, 0x1ff000
u.mem_map(B, 0x100000)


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
# Resolved IL2CPP class slots. Zero-filled static delegate fields disable XLua.
for i, slot in enumerate([0x188ca90d0, 0x188d2e300, 0x188da2478, 0x188d7e4b0, 0x188da1fd8]):
    if not any(lo <= slot <= hi for lo, hi, _ in u.mem_regions()):
        page(u, None, slot, None, None, None)
    klass = 0x110000 + i * 0x2000
    put(slot, klass)
    put(klass + 0xe0, 1)
    put(klass + 0xb8, klass + 4096)
# PrecisePeriodicTimer vtable entries from timer.json. Execute dispatch itself.
put(T, V)
for slot, addr in [(4, 0x181e4bb90), (5, 0x181e4ba40), (7, 0x181e4b870)]:
    put(V + 0x140 + 16 * slot, addr)

counts = Counter()
watch = {
    0x181e4a9b0: "reset", 0x181e4abd0: "setRemainingTime", 0x1806c75a0: "tick",
    0x1806cd970: "preprocess", 0x181e4bb90: "ready", 0x181e4ba40: "update",
    0x181e4b870: "next", 0x1806c7a60: "trigger", 0x1806c0af0: "decStack",
    0x186a5bd90: "division", 0x186a59ed0: "fastMul",
}


def observe(u, addr, size, user):
    counts[watch[addr]] += 1
    if addr == 0x181e4ba40:
        assert u.reg_read(CX) == T
        steps.append(u.reg_read(DX))


# _GetAbnormalResistanceForThisBuff, owner, oneMinusStatusResistance, slowDown
inputs = {0x1806cba70: 0, 0x1806d0430: E, 0x18074b710: 0, 0x18074bb40: 0}


def stub(u, addr, size, user):
    if addr == 0x1806ce230:  # _RunActions: record action type, no side effects
        assert u.reg_read(DX) == B
        if u.reg_read(R8) == 2:
            events.append(tick)
        else:
            assert u.reg_read(R8) == 0 and tick == 1
        u.reg_write(AX, u.reg_read(CX))
    if addr == 0x1806c18f0:  # MarkFinish: record request
        assert u.reg_read(CX) == B
        finish.append(tick)
    if addr in inputs:
        u.reg_write(AX, inputs[addr])
    sp = u.reg_read(SP)
    u.reg_write(SP, sp + 8)
    u.reg_write(IP, read(sp))


for addr in watch:
    u.hook_add(uc.UC_HOOK_CODE, observe, begin=addr, end=addr)
# Remaining stubs: metadata initialization, OnOtherBuffStart, OnBuffStart, OnBuffTrigger.
for addr in [*inputs, 0x1806ce230, 0x1806c18f0, 0x1804a64c0, 0x18073cd70, 0x18073b9d0, 0x18073bb30]:
    u.hook_add(uc.UC_HOOK_CODE, stub, begin=addr, end=addr)


def run(addr, cx=0, dx=0, r8=0, end=STOP):
    put(STACK, STOP)
    for reg, x in ((SP, STACK), (CX, cx), (DX, dx), (R8, r8), (R9, 0)):
        u.reg_write(reg, x)
    u.emu_start(addr, end, count=20000)
    assert u.reg_read(IP) == end, hex(u.reg_read(IP))
    return u.reg_read(AX)


def fp(value):
    u.reg_write(XMM0, struct.unpack("<I", struct.pack("<f", value))[0])
    return run(0x186a5c130)  # FP.op_Implicit(float)


# FP.One through EN5, MathUtil.FP_LARGE_EPS and FP_HUGE_EPS: cctor slices.
run(0x186a5b740, dx=10 << 32, end=0x186a5b8f1)
run(0x186a45196, end=0x186a451f5)
one = run(0x186a5c120, 1)
epsilon = read(0x115000)
assert one == read(0x113020) == 1 << 32 and epsilon == 42950
delta = fp(1/30)
out = {}
# Synthetic fields after Buff.Reset. Both gates are supplied, never inferred by this test.
# name, slowDown, status resistance, isStatusResistable, canSlowDown, lifetime, period, first
cases = [
    ("normal", 1, 0, True, True, 4, 1, None),
    ("slow", .5, 0, True, True, 4, 1, None),
    ("resist", 1, .5, True, True, 4, 1, None),
    ("both", .5, .5, True, True, 4, 1, None),
    ("change", 1, 0, True, True, 4, 1, None),
    ("ineligible", .5, 0, False, False, 4, 1, None),
    ("slowExcluded", .5, .5, True, False, 4, 1, None),
    ("burn", 1, 0, True, True, 1, .1, .09),
    ("burnSlow", .5, 0, True, True, 1, .1, .09),
]
for name, slow, resistance, resistable, can_slow, life, period, first in cases:
    u.mem_write(B, bytes(0x300))
    put(B + 0x80, fp(life))
    put(B + 0x88, fp(life))
    u.mem_write(B + 0x98, struct.pack("<iii", -1, 1, 1))  # unlimited, one stack
    put(B + 0xa8, T)
    for flag in (0x1fe, 0x200, 0x201):
        u.mem_write(B + flag, b"\1")
    u.mem_write(B + 0x1f5, bytes([resistable, can_slow]))
    inputs[0x18074b710] = fp(1 - resistance)
    inputs[0x18074bb40] = fp(slow)
    events, finish, steps, samples = [], [], [], []
    counts.clear()
    interval = fp(period)
    run(0x181e4a9b0, T, interval, 1)
    assert read(T + 0x10) == read(T + 0x18) == interval
    if first is not None:
        run(0x181e4abd0, T, fp(first))
    initial = read(T + 0x18)
    for tick in range(1, 300):
        if name == "change" and tick in (13, 37):
            inputs[0x18074bb40] = fp(.5 if tick == 13 else 1)
        before = read(B + 0x88)
        elapsed = read(B + 0x90)
        run(0x1806c75a0, B, delta)
        remaining = read(B + 0x88)
        timer = read(T + 0x18)
        assert read(T + 0x10) == interval
        assert len(steps) == tick and read(B + 0x90) - elapsed == steps[-1]
        assert remaining == max(0, before - steps[-1])
        if tick == 1 or (name == "change" and tick in (12, 13, 36, 37, 42)):
            samples.append([tick, steps[-1], timer, remaining])
        if finish:
            break
    assert finish == [tick] and remaining == 0
    assert counts["tick"] == counts["update"] == counts["preprocess"] == tick
    assert counts["division"] == tick * resistable
    assert counts["fastMul"] == tick * (resistable + can_slow)
    assert counts["ready"] == tick + len(events)
    assert counts["trigger"] == counts["next"] == len(events)
    out[name] = dict(periodFP=interval, firstFP=initial, triggers=events,
                     inFirst30=sum(t <= 30 for t in events), finish=tick,
                     samples=samples, calls=dict(counts))
print(json.dumps(dict(sha256=fingerprints, unicorn=uc.__version__, one=one, delta=delta,
                      epsilon=epsilon, samples=["tick", "updateDeltaFP", "timerLeftFP", "lifeLeftFP"],
                      runs=out), indent=2))
