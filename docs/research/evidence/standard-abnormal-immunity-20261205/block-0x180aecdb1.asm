; native.py disasm-at 0x180aecdb1, end=0x180aecdec, bytesSha256=0ff1f80f0fc89268dff30f1b04af4bc827c5392a210c41ad16c47e9aef60bddd, capstone=5.0.7
0x180aecdb1: mov qword ptr [rsp + 0x30], rdi
0x180aecdb6: mov rcx, rbx
0x180aecdb9: call 0x180af64a0; Torappu.Battle.Enemy.get_combatAbilityCasted
0x180aecdbe: mov rcx, qword ptr [rip + 0x81a3ef3]
0x180aecdc5: mov rdi, rax
0x180aecdc8: cmp dword ptr [rcx + 0xe0], 0
0x180aecdcf: jne 0x180aecdd6
0x180aecdd1: call 0x1804a6700
0x180aecdd6: xor r8d, r8d
0x180aecdd9: xor edx, edx
0x180aecddb: mov rcx, rdi
0x180aecdde: call 0x186ed7930; UnityEngine.Object.op_Inequality
0x180aecde3: mov rdi, qword ptr [rsp + 0x30]
0x180aecde8: test al, al
0x180aecdea: je 0x180aece0e
