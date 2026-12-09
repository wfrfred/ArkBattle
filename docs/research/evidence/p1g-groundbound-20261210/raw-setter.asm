0x18074ccdd: 4889742430 mov qword ptr [rsp + 0x30], rsi
0x18074cce2: 8bb394000000 mov esi, dword ptr [rbx + 0x94]
0x18074cce8: 89bb94000000 mov dword ptr [rbx + 0x94], edi
0x18074ccee: 3bf7 cmp esi, edi
0x18074ccf0: 742b je 0x18074cd1d
0x18074ccf2: 380d78f19d08 cmp byte ptr [rip + 0x89df178], cl
0x18074ccf8: 7608 jbe 0x18074cd02
0x18074ccfa: 488b0b mov rcx, qword ptr [rbx]
0x18074ccfd: e8be45d1ff call 0x1804612c0
0x18074cd02: 4c8b0b mov r9, qword ptr [rbx]
0x18074cd05: 448bc7 mov r8d, edi
0x18074cd08: 8bd6 mov edx, esi
0x18074cd0a: 488bcb mov rcx, rbx
0x18074cd0d: 498b8140090000 mov rax, qword ptr [r9 + 0x940]
0x18074cd14: 4d8b8948090000 mov r9, qword ptr [r9 + 0x948]
0x18074cd1b: ffd0 call rax
0x18074cd1d: 488b742430 mov rsi, qword ptr [rsp + 0x30]
