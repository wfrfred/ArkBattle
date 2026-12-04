; Torappu.Battle.Buff._GetAbnormalResistanceForThisBuff metadata=66777 VA=0x1806cba70
0x1806cba70: push rbp
0x1806cba72: sub rsp, 0x20
0x1806cba76: cmp byte ptr [rip + 0x8a22382], 0
0x1806cba7d: mov rbp, rcx
0x1806cba80: jne 0x1806cbaad
0x1806cba82: lea rcx, [rip + 0x85dd647]
0x1806cba89: call 0x1804a64c0
0x1806cba8e: lea rcx, [rip + 0x866286b]
0x1806cba95: call 0x1804a64c0
0x1806cba9a: lea rcx, [rip + 0x85c5217]
0x1806cbaa1: call 0x1804a64c0
0x1806cbaa6: mov byte ptr [rip + 0x8a22352], 1
0x1806cbaad: mov rax, qword ptr [rip + 0x85dd61c]
0x1806cbab4: cmp dword ptr [rax + 0xe0], 0
0x1806cbabb: jne 0x1806cbacc
0x1806cbabd: mov rcx, rax
0x1806cbac0: call 0x1804a6700
0x1806cbac5: mov rax, qword ptr [rip + 0x85dd604]
0x1806cbacc: mov rax, qword ptr [rax + 0xb8]
0x1806cbad3: mov rcx, qword ptr [rax + 0x738]
0x1806cbada: test rcx, rcx
0x1806cbadd: jne 0x1806cbc65
