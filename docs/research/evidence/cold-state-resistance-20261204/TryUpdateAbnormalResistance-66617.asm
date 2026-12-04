; Torappu.Battle.Buff.TryUpdateAbnormalResistance metadata=66617 VA=0x1806c9790
0x1806c9790: mov qword ptr [rsp + 0x10], rbx
0x1806c9795: mov qword ptr [rsp + 0x18], rbp
0x1806c979a: push rdi
0x1806c979b: sub rsp, 0x30
0x1806c979f: cmp byte ptr [rip + 0x8a245b9], 0
0x1806c97a6: mov rbx, r8
0x1806c97a9: mov edi, edx
0x1806c97ab: mov rbp, rcx
0x1806c97ae: jne 0x1806c97db
0x1806c97b0: lea rcx, [rip + 0x85df919]
0x1806c97b7: call 0x1804a64c0
0x1806c97bc: lea rcx, [rip + 0x86c503d]
0x1806c97c3: call 0x1804a64c0
0x1806c97c8: lea rcx, [rip + 0x86d8ca9]
0x1806c97cf: call 0x1804a64c0
0x1806c97d4: mov byte ptr [rip + 0x8a24584], 1
0x1806c97db: mov rax, qword ptr [rip + 0x85df8ee]
0x1806c97e2: cmp dword ptr [rax + 0xe0], 0
0x1806c97e9: jne 0x1806c97fa
0x1806c97eb: mov rcx, rax
0x1806c97ee: call 0x1804a6700
0x1806c97f3: mov rax, qword ptr [rip + 0x85df8d6]
0x1806c97fa: mov rax, qword ptr [rax + 0xb8]
0x1806c9801: mov rcx, qword ptr [rax + 0x238]
0x1806c9808: test rcx, rcx
0x1806c980b: jne 0x1806c998a
