0x1810f4ae3: mov qword ptr [rsp + 0x50], r12
0x1810f4ae8: mov qword ptr [rsp + 0x58], r15
0x1810f4aed: mov rdi, qword ptr [rbx + 0x10]
0x1810f4af1: cmp byte ptr [rbx + 0x1d], cl
0x1810f4af4: je 0x1810f4b1c
0x1810f4af6: test rbp, rbp
0x1810f4af9: je 0x1810f4c53
0x1810f4aff: mov rdx, qword ptr [rip + 0x7bbff0a]
0x1810f4b06: mov r9b, 1
0x1810f4b09: mov qword ptr [rsp + 0x20], rcx
0x1810f4b0e: mov r8, rdi
0x1810f4b11: mov rcx, rbp
0x1810f4b14: call 0x18237a130
0x1810f4b19: mov rdi, rax
0x1810f4b1c: xor edx, edx
0x1810f4b1e: mov rcx, rdi
0x1810f4b21: call 0x1861155e0
0x1810f4b26: test al, al
0x1810f4b28: jne 0x1810f4c26
0x1810f4b2e: mov edx, dword ptr [rbx + 0x18]
0x1810f4b31: xor r8d, r8d
0x1810f4b34: mov rcx, rsi
0x1810f4b37: call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x1810f4b3c: mov rcx, qword ptr [rip + 0x7b9c175]
0x1810f4b43: mov r15, rax
0x1810f4b46: cmp dword ptr [rcx + 0xe0], 0
0x1810f4b4d: jne 0x1810f4b54
0x1810f4b4f: call 0x1804a6700
0x1810f4b54: xor r8d, r8d
0x1810f4b57: xor edx, edx
0x1810f4b59: mov rcx, r15
0x1810f4b5c: call 0x186ed7790
0x1810f4b61: test al, al
0x1810f4b63: jne 0x1810f4c26
0x1810f4b69: mov rcx, qword ptr [rsi + 0x10]
0x1810f4b6d: test rcx, rcx
0x1810f4b70: je 0x1810f4c53
0x1810f4b76: xor edx, edx
0x1810f4b78: call 0x1806d08c0 ; Torappu.Battle.Buff.get_source
0x1810f4b7d: mov rcx, qword ptr [rsi + 0x10]
0x1810f4b81: mov r12, rax
0x1810f4b84: test rcx, rcx
0x1810f4b87: je 0x1810f4c53
0x1810f4b8d: xor edx, edx
0x1810f4b8f: call 0x1806cf510 ; Torappu.Battle.Buff.get_ability
0x1810f4b94: test r15, r15
0x1810f4b97: je 0x1810f4c53
0x1810f4b9d: mov qword ptr [rsp + 0x28], 0
0x1810f4ba6: mov r9, rax
0x1810f4ba9: mov r8, r12
0x1810f4bac: mov qword ptr [rsp + 0x20], rbp
0x1810f4bb1: mov rdx, rdi
0x1810f4bb4: mov rcx, r15
0x1810f4bb7: call 0x180732270 ; Torappu.Battle.Entity.AddBuffById
0x1810f4bbc: cmp byte ptr [rbx + 0x1c], 0
0x1810f4bc0: mov rdi, rax
0x1810f4bc3: je 0x1810f4bf4
0x1810f4bc5: mov rcx, qword ptr [rip + 0x7bb4504]
0x1810f4bcc: mov rsi, qword ptr [rsi + 0x10]
0x1810f4bd0: movzx ebp, byte ptr [rbx + 0x1e]
0x1810f4bd4: cmp dword ptr [rcx + 0xe0], 0
0x1810f4bdb: jne 0x1810f4be2
0x1810f4bdd: call 0x1804a6700
0x1810f4be2: xor r9d, r9d
0x1810f4be5: movzx r8d, bpl
0x1810f4be9: mov rdx, rdi
0x1810f4bec: mov rcx, rsi
0x1810f4bef: call 0x1806bfd10 ; Torappu.Battle.Buff.AddDerivedBuffSafe
0x1810f4bf4: cmp byte ptr [rbx + 0x1f], 0
0x1810f4bf8: jne 0x1810f4c13
0x1810f4bfa: mov al, 1
0x1810f4bfc: mov r12, qword ptr [rsp + 0x50]
0x1810f4c01: mov r15, qword ptr [rsp + 0x58]
0x1810f4c06: mov rbx, qword ptr [rsp + 0x60]
0x1810f4c0b: add rsp, 0x30
0x1810f4c0f: pop rdi
0x1810f4c10: pop rsi
0x1810f4c11: pop rbp
0x1810f4c12: ret
