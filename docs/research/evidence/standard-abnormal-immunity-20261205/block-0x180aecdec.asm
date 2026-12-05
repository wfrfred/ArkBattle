; native.py disasm-at 0x180aecdec, end=0x180aece52, bytesSha256=e7c913ca67c7207b99f068c0ce76c9130e195210d4c337ee1b46f040f57f7c4a, capstone=5.0.7
0x180aecdec: xor edx, edx
0x180aecdee: mov rcx, rbx
0x180aecdf1: call 0x180af64a0; Torappu.Battle.Enemy.get_combatAbilityCasted
0x180aecdf6: test rax, rax
0x180aecdf9: je 0x180aece4c
0x180aecdfb: xor r9d, r9d
0x180aecdfe: xor r8d, r8d
0x180aece01: mov edx, 4
0x180aece06: mov rcx, rax
0x180aece09: call 0x18060b070; Torappu.Battle.Ability.DoFinish
0x180aece0e: xor edx, edx
0x180aece10: mov rcx, rbx
0x180aece13: call 0x180afa910; Torappu.Battle.Enemy.get_stateMachine
0x180aece18: test rax, rax
0x180aece1b: je 0x180aece4c
0x180aece1d: mov r8, qword ptr [rip + 0x81d1b64]
0x180aece24: mov edx, 0x10
0x180aece29: mov rcx, rax
0x180aece2c: add rsp, 0x20
0x180aece30: pop rbx
0x180aece31: jmp 0x184c8ff50
0x180aece36: xor r8d, r8d
0x180aece39: mov rdx, rbx
0x180aece3c: add rsp, 0x20
0x180aece40: pop rbx
0x180aece41: jmp 0x1833e7570; XLua.DelegateBridge.__Gen_Delegate_Imp27
0x180aece46: add rsp, 0x20
0x180aece4a: pop rbx
0x180aece4b: ret
0x180aece4c: call 0x1804a6670
0x180aece51: int3
