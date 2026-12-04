; Torappu.Battle.Action.Nodes/UpdateAbnormalResistanceModifier.Execute metadata=99696 VA=0x181104a90
0x181104a90: mov qword ptr [rsp + 8], rbx
0x181104a95: mov qword ptr [rsp + 0x10], rbp
0x181104a9a: mov qword ptr [rsp + 0x18], rsi
0x181104a9f: push rdi
0x181104aa0: sub rsp, 0x40
0x181104aa4: cmp byte ptr [rip + 0x7fef99b], 0
0x181104aab: mov rdi, r9
0x181104aae: mov ebp, r8d
0x181104ab1: mov rbx, rdx
0x181104ab4: mov rsi, rcx
0x181104ab7: jne 0x181104afc
0x181104ab9: lea rcx, [rip + 0x7be53a0]
0x181104ac0: call 0x1804a64c0
0x181104ac5: lea rcx, [rip + 0x7c29834]
0x181104acc: call 0x1804a64c0
0x181104ad1: lea rcx, [rip + 0x7b69bd8]
0x181104ad8: call 0x1804a64c0
0x181104add: lea rcx, [rip + 0x7c8a69c]
0x181104ae4: call 0x1804a64c0
0x181104ae9: lea rcx, [rip + 0x7c8ab30]
0x181104af0: call 0x1804a64c0
0x181104af5: mov byte ptr [rip + 0x7fef94a], 1
0x181104afc: mov rax, qword ptr [rip + 0x7b69bad]
0x181104b03: mov dword ptr [rsp + 0x30], 0
0x181104b0b: mov rcx, qword ptr [rax + 0xb8]
0x181104b12: mov rcx, qword ptr [rcx + 8]
0x181104b16: test rcx, rcx
0x181104b19: jne 0x181104bb1
0x181104b1f: mov rdi, qword ptr [rdi + 0x10]
0x181104b23: test rdi, rdi
0x181104b26: je 0x181104bad
0x181104b2c: test rbx, rbx
0x181104b2f: je 0x181104be2
0x181104b35: mov r9, qword ptr [rip + 0x7be5324]
0x181104b3c: lea r8, [rsp + 0x30]
0x181104b41: mov rdx, qword ptr [rip + 0x7c8a638]
0x181104b48: mov rcx, rbx
0x181104b4b: call 0x18474ebc0
0x181104b50: test al, al
0x181104b52: jne 0x181104b5b
0x181104b54: mov eax, dword ptr [rsi + 0x10]
0x181104b57: mov dword ptr [rsp + 0x30], eax
0x181104b5b: mov rcx, qword ptr [rip + 0x7c2979e]
0x181104b62: cmp dword ptr [rcx + 0xe0], 0
0x181104b69: jne 0x181104b70
0x181104b6b: call 0x1804a6700
0x181104b70: xor edx, edx
0x181104b72: xor ecx, ecx
0x181104b74: call 0x186a5c120 ; Torappu.FP.op_Implicit
0x181104b79: mov rdx, qword ptr [rip + 0x7c8aaa0]
0x181104b80: mov r9b, 1
0x181104b83: mov r8, rax
0x181104b86: mov qword ptr [rsp + 0x20], 0
0x181104b8f: mov rcx, rbx
0x181104b92: call 0x182379e60 ; Torappu.Blackboard.GetFpOrDefault
0x181104b97: mov edx, dword ptr [rsp + 0x30]
0x181104b9b: xor r9d, r9d
0x181104b9e: mov r8, rax
0x181104ba1: mov rcx, rdi
0x181104ba4: call 0x1806c9790 ; Torappu.Battle.Buff.TryUpdateAbnormalResistance
0x181104ba9: mov al, 1
0x181104bab: jmp 0x181104bcd
0x181104bad: xor al, al
0x181104baf: jmp 0x181104bcd
0x181104bb1: mov qword ptr [rsp + 0x28], 0
0x181104bba: mov r9d, ebp
0x181104bbd: mov r8, rbx
0x181104bc0: mov qword ptr [rsp + 0x20], rdi
0x181104bc5: mov rdx, rsi
0x181104bc8: call 0x1831d8cc0
0x181104bcd: mov rbx, qword ptr [rsp + 0x50]
0x181104bd2: mov rbp, qword ptr [rsp + 0x58]
0x181104bd7: mov rsi, qword ptr [rsp + 0x60]
0x181104bdc: add rsp, 0x40
0x181104be0: pop rdi
0x181104be1: ret
0x181104be2: call 0x1804a6670
0x181104be7: int3
