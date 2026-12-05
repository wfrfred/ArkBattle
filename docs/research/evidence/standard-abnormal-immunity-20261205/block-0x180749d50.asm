; native.py disasm-at 0x180749d50, end=0x180749de1, bytesSha256=ee21e467b6342e1bfe8c7ed955094a6de0f7f7061866a48217e50974ddded82d, capstone=5.0.7
0x180749d50: push rbx
0x180749d52: sub rsp, 0x20
0x180749d56: cmp byte ptr [rip + 0x89a44e1], 0
0x180749d5d: mov rbx, rcx
0x180749d60: jne 0x180749d75
0x180749d62: lea rcx, [rip + 0x85ca0cf]
0x180749d69: call 0x1804a64c0
0x180749d6e: mov byte ptr [rip + 0x89a44c9], 1
0x180749d75: mov rax, qword ptr [rip + 0x85ca0bc]
0x180749d7c: cmp dword ptr [rax + 0xe0], 0
0x180749d83: jne 0x180749d94
0x180749d85: mov rcx, rax
0x180749d88: call 0x1804a6700
0x180749d8d: mov rax, qword ptr [rip + 0x85ca0a4]
0x180749d94: mov rax, qword ptr [rax + 0xb8]
0x180749d9b: mov rcx, qword ptr [rax + 0x498]
0x180749da2: test rcx, rcx
0x180749da5: jne 0x180749dcb
0x180749da7: xor edx, edx
0x180749da9: mov rcx, rbx
0x180749dac: call 0x1807457d0; Torappu.Battle.Entity.get_attributes
0x180749db1: test rax, rax
0x180749db4: je 0x180749ddb
0x180749db6: xor r8d, r8d
0x180749db9: mov edx, 0x28
0x180749dbe: mov rcx, rax
0x180749dc1: add rsp, 0x20
0x180749dc5: pop rbx
0x180749dc6: jmp 0x1806836d0; Torappu.Battle.Attributes.GetAbnormalFlag
0x180749dcb: xor r8d, r8d
0x180749dce: mov rdx, rbx
0x180749dd1: add rsp, 0x20
0x180749dd5: pop rbx
0x180749dd6: jmp 0x18338b780; XLua.DelegateBridge.__Gen_Delegate_Imp21
0x180749ddb: call 0x1804a6670
0x180749de0: int3
