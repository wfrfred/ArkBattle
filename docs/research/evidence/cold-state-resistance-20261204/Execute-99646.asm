; Torappu.Battle.Action.Nodes/CheckTriggerableBuffsByKeys.Execute metadata=99646 VA=0x1810f4110
0x1810f4110: mov qword ptr [rsp + 8], rbx
0x1810f4115: mov qword ptr [rsp + 0x10], rbp
0x1810f411a: mov qword ptr [rsp + 0x18], rsi
0x1810f411f: push rdi
0x1810f4120: sub rsp, 0x30
0x1810f4124: cmp byte ptr [rip + 0x80002e9], 0
0x1810f412b: mov rsi, r9
0x1810f412e: mov ebx, r8d
0x1810f4131: mov rbp, rdx
0x1810f4134: mov rdi, rcx
0x1810f4137: jne 0x1810f4164
0x1810f4139: lea rcx, [rip + 0x7c77e98]
0x1810f4140: call 0x1804a64c0
0x1810f4145: lea rcx, [rip + 0x7c1c1e4]
0x1810f414c: call 0x1804a64c0
0x1810f4151: lea rcx, [rip + 0x7b9cb60]
0x1810f4158: call 0x1804a64c0
0x1810f415d: mov byte ptr [rip + 0x80002b0], 1
0x1810f4164: mov rax, qword ptr [rip + 0x7c77e6d]
0x1810f416b: mov rcx, qword ptr [rax + 0xb8]
0x1810f4172: mov rcx, qword ptr [rcx + 8]
0x1810f4176: test rcx, rcx
0x1810f4179: jne 0x1810f4202
0x1810f417f: mov edx, dword ptr [rdi + 0x10]
0x1810f4182: xor r8d, r8d
0x1810f4185: mov rcx, rsi
0x1810f4188: call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x1810f418d: mov rcx, qword ptr [rip + 0x7b9cb24]
0x1810f4194: mov rbx, rax
0x1810f4197: cmp dword ptr [rcx + 0xe0], 0
0x1810f419e: jne 0x1810f41a5
0x1810f41a0: call 0x1804a6700
0x1810f41a5: xor r8d, r8d
0x1810f41a8: xor edx, edx
0x1810f41aa: mov rcx, rbx
0x1810f41ad: call 0x186ed7790
0x1810f41b2: test al, al
0x1810f41b4: jne 0x1810f41fe
0x1810f41b6: mov rdx, qword ptr [rip + 0x7c1c173]
0x1810f41bd: mov rcx, qword ptr [rdi + 0x18]
0x1810f41c1: call 0x18475c010
0x1810f41c6: test al, al
0x1810f41c8: jne 0x1810f41fe
0x1810f41ca: mov rdx, qword ptr [rdi + 0x18]
0x1810f41ce: cmp byte ptr [rdi + 0x14], al
0x1810f41d1: jne 0x1810f41e8
0x1810f41d3: test rbx, rbx
0x1810f41d6: je 0x1810f4233
0x1810f41d8: xor r9d, r9d
0x1810f41db: xor r8d, r8d
0x1810f41de: mov rcx, rbx
0x1810f41e1: call 0x180734850 ; Torappu.Battle.Entity.CheckTriggerableBuffByKeys
0x1810f41e6: jmp 0x1810f421e
0x1810f41e8: test rbx, rbx
0x1810f41eb: je 0x1810f4233
0x1810f41ed: mov r8, qword ptr [rsi + 0x10]
0x1810f41f1: xor r9d, r9d
0x1810f41f4: mov rcx, rbx
0x1810f41f7: call 0x180734850 ; Torappu.Battle.Entity.CheckTriggerableBuffByKeys
0x1810f41fc: jmp 0x1810f421e
0x1810f41fe: xor al, al
0x1810f4200: jmp 0x1810f421e
0x1810f4202: mov qword ptr [rsp + 0x28], 0
0x1810f420b: mov r9d, ebx
0x1810f420e: mov r8, rbp
0x1810f4211: mov qword ptr [rsp + 0x20], rsi
0x1810f4216: mov rdx, rdi
0x1810f4219: call 0x1831d8cc0
0x1810f421e: mov rbx, qword ptr [rsp + 0x40]
0x1810f4223: mov rbp, qword ptr [rsp + 0x48]
0x1810f4228: mov rsi, qword ptr [rsp + 0x50]
0x1810f422d: add rsp, 0x30
0x1810f4231: pop rdi
0x1810f4232: ret
0x1810f4233: call 0x1804a6670
0x1810f4238: int3
