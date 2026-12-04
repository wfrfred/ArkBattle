; Torappu.Battle.Buff._PreprocessDeltaTime metadata=66776 VA=0x1806cd970
0x1806cd970: mov qword ptr [rsp + 0x20], rbp
0x1806cd975: push r14
0x1806cd977: sub rsp, 0x20
0x1806cd97b: cmp byte ptr [rip + 0x8a2047c], 0
0x1806cd982: mov r14, rdx
0x1806cd985: mov rbp, rcx
0x1806cd988: jne 0x1806cd9c1
0x1806cd98a: lea rcx, [rip + 0x85db73f]
0x1806cd991: call 0x1804a64c0
0x1806cd996: lea rcx, [rip + 0x8660963]
0x1806cd99d: call 0x1804a64c0
0x1806cd9a2: lea rcx, [rip + 0x86d4acf]
0x1806cd9a9: call 0x1804a64c0
0x1806cd9ae: lea rcx, [rip + 0x86b0afb]
0x1806cd9b5: call 0x1804a64c0
0x1806cd9ba: mov byte ptr [rip + 0x8a2043d], 1
0x1806cd9c1: mov rax, qword ptr [rip + 0x85db708]
0x1806cd9c8: cmp dword ptr [rax + 0xe0], 0
0x1806cd9cf: jne 0x1806cd9e0
0x1806cd9d1: mov rcx, rax
0x1806cd9d4: call 0x1804a6700
0x1806cd9d9: mov rax, qword ptr [rip + 0x85db6f0]
0x1806cd9e0: mov rax, qword ptr [rax + 0xb8]
0x1806cd9e7: mov rcx, qword ptr [rax + 0x730]
0x1806cd9ee: test rcx, rcx
0x1806cd9f1: jne 0x1806cdbfa
