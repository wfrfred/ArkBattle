; Torappu.Battle.Action.Nodes/CheckContainsBuff.Execute metadata=102602 VA=0x18120ad10
0x18120ad10: push rbx
0x18120ad12: push rbp
0x18120ad13: push rsi
0x18120ad14: push r14
0x18120ad16: sub rsp, 0x48
0x18120ad1a: cmp byte ptr [rip + 0x7eea459], 0
0x18120ad21: mov rsi, r9
0x18120ad24: mov r14d, r8d
0x18120ad27: mov rbp, rdx
0x18120ad2a: mov rbx, rcx
0x18120ad2d: jne 0x18120ad72
0x18120ad2f: lea rcx, [rip + 0x7b4c11a]
0x18120ad36: call 0x1804a64c0
0x18120ad3b: lea rcx, [rip + 0x7b055ee]
0x18120ad42: call 0x1804a64c0
0x18120ad47: lea rcx, [rip + 0x7aa8c32]
0x18120ad4e: call 0x1804a64c0
0x18120ad53: lea rcx, [rip + 0x7a85f5e]
0x18120ad5a: call 0x1804a64c0
0x18120ad5f: lea rcx, [rip + 0x7aa9caa]
0x18120ad66: call 0x1804a64c0
0x18120ad6b: mov byte ptr [rip + 0x7eea408], 1
0x18120ad72: mov rax, qword ptr [rip + 0x7b4c0d7]
0x18120ad79: mov qword ptr [rsp + 0x70], rdi
0x18120ad7e: mov rcx, qword ptr [rax + 0xb8]
0x18120ad85: mov rcx, qword ptr [rcx + 0x10]
0x18120ad89: test rcx, rcx
0x18120ad8c: jne 0x18120af89
