; Torappu.Battle.Attributes.GetAbnormalResistance metadata=65755 VA=0x180683830
0x180683830: mov qword ptr [rsp + 8], rcx
0x180683835: push rbx
0x180683836: push rsi
0x180683837: push rdi
0x180683838: push r12
0x18068383a: push r13
0x18068383c: push r14
0x18068383e: push r15
0x180683840: sub rsp, 0x70
0x180683844: mov ebx, edx
0x180683846: mov r13, rcx
0x180683849: cmp byte ptr [rip + 0x8a6a315], 0
0x180683850: jne 0x1806838a1
0x180683852: lea rcx, [rip + 0x870afa7]
0x180683859: call 0x1804a64c0
0x18068385e: lea rcx, [rip + 0x867c61b]
0x180683865: call 0x1804a64c0
0x18068386a: lea rcx, [rip + 0x867c85f]
0x180683871: call 0x1804a64c0
0x180683876: lea rcx, [rip + 0x867caa3]
0x18068387d: call 0x1804a64c0
0x180683882: lea rcx, [rip + 0x86aaa77]
0x180683889: call 0x1804a64c0
0x18068388e: lea rcx, [rip + 0x862c15b]
0x180683895: call 0x1804a64c0
0x18068389a: mov byte ptr [rip + 0x8a6a2c4], 1
0x1806838a1: xorps xmm0, xmm0
0x1806838a4: xor eax, eax
0x1806838a6: movups xmmword ptr [rsp + 0x58], xmm0
0x1806838ab: mov qword ptr [rsp + 0x68], rax
0x1806838b0: mov rdx, qword ptr [rip + 0x870af49]
0x1806838b7: mov ecx, ebx
0x1806838b9: call 0x18479dcd0
0x1806838be: mov dword ptr [rsp + 0xc8], eax
0x1806838c5: mov dword ptr [rsp + 0x20], eax
0x1806838c9: mov r12d, eax
0x1806838cc: mov dword ptr [rsp + 0xb8], eax
0x1806838d3: mov ecx, eax
0x1806838d5: mov ebx, 1
0x1806838da: shl rbx, cl
0x1806838dd: mov qword ptr [rsp + 0x28], rbx
0x1806838e2: test qword ptr [r13 + 0x48], rbx
0x1806838e6: jle 0x180683ae1
0x1806838ec: mov rcx, qword ptr [rip + 0x86aaa0d]
0x1806838f3: cmp dword ptr [rcx + 0xe0], 0
0x1806838fa: jne 0x180683901
0x1806838fc: call 0x1804a6700
0x180683901: xor edx, edx
0x180683903: xor ecx, ecx
0x180683905: call 0x186a5c120 ; Torappu.FP.op_Implicit
0x18068390a: mov rdi, rax
0x18068390d: mov qword ptr [rsp + 0x30], rax
0x180683912: mov rdx, qword ptr [r13 + 0x38]
0x180683916: test rdx, rdx
0x180683919: je 0x180683b07
0x18068391f: mov r8, qword ptr [rip + 0x862c0ca]
0x180683926: lea rcx, [rsp + 0x40]
0x18068392b: call 0x184c21ca0
0x180683930: movups xmm0, xmmword ptr [rsp + 0x40]
0x180683935: movups xmmword ptr [rsp + 0x58], xmm0
0x18068393a: movsd xmm1, qword ptr [rsp + 0x50]
0x180683940: movsd qword ptr [rsp + 0x68], xmm1
0x180683946: mov qword ptr [rsp + 0x40], 0
0x18068394f: lea rsi, [rsp + 0x58]
0x180683954: mov qword ptr [rsp + 0x48], rsi
0x180683959: nop dword ptr [rax]
0x180683960: mov rdx, qword ptr [rip + 0x867c769]
0x180683967: lea rcx, [rsp + 0x58]
0x18068396c: call 0x185dbc3e0
0x180683971: test al, al
0x180683973: je 0x180683a6a
0x180683979: mov rbx, qword ptr [rsp + 0x68]
0x18068397e: test rbx, rbx
0x180683981: je 0x180683b0d
0x180683987: mov rax, qword ptr [rbx]
0x18068398a: cmp dword ptr [rax + 0x11c], 0x77
0x180683991: je 0x180683a29
0x180683997: mov r14, qword ptr [rip + 0x86f9ec2]
0x18068399e: mov r15, rax
0x1806839a1: cmp byte ptr [rip + 0x8aa84c8], 0
0x1806839a8: je 0x1806839b2
0x1806839aa: mov rcx, rax
0x1806839ad: call 0x1804612c0
0x1806839b2: xor eax, eax
0x1806839b4: movzx ecx, ax
0x1806839b7: movzx edx, word ptr [r15 + 0x12e]
0x1806839bf: cmp ax, dx
0x1806839c2: jae 0x1806839e4
0x1806839c4: mov r8, qword ptr [r15 + 0xb0]
0x1806839cb: nop dword ptr [rax + rax]
0x1806839d0: movzx eax, cx
0x1806839d3: add rax, rax
0x1806839d6: cmp qword ptr [r8 + rax*8], r14
0x1806839da: je 0x180683a0c
0x1806839dc: inc cx
0x1806839df: cmp cx, dx
0x1806839e2: jb 0x1806839d0
0x1806839e4: mov r8d, 1
0x1806839ea: mov rdx, r14
0x1806839ed: mov rcx, rbx
0x1806839f0: call 0x180460280
0x1806839f5: mov r8, rax
0x1806839f8: mov rax, qword ptr [r8]
0x1806839fb: mov r8, qword ptr [r8 + 8]
0x1806839ff: mov edx, r12d
0x180683a02: mov rcx, rbx
0x180683a05: call rax
0x180683a07: mov rbx, rax
0x180683a0a: jmp 0x180683a3a
0x180683a0c: movzx ecx, cx
0x180683a0f: add rcx, rcx
0x180683a12: mov ecx, dword ptr [r8 + rcx*8 + 8]
0x180683a17: inc ecx
0x180683a19: movsxd r8, ecx
0x180683a1c: add r8, 0x14
0x180683a20: shl r8, 4
0x180683a24: add r8, r15
0x180683a27: jmp 0x1806839f8
0x180683a29: xor r8d, r8d
0x180683a2c: mov edx, r12d
0x180683a2f: mov rcx, rbx
0x180683a32: call 0x1806c13c0 ; Torappu.Battle.Buff.GetAbnormalResistance
0x180683a37: mov rbx, rax
0x180683a3a: mov rcx, qword ptr [rip + 0x86aa8bf]
0x180683a41: cmp dword ptr [rcx + 0xe0], 0
0x180683a48: jne 0x180683a4f
0x180683a4a: call 0x1804a6700
0x180683a4f: xor r8d, r8d
0x180683a52: mov rdx, rbx
0x180683a55: mov rcx, rdi
0x180683a58: call 0x1848d1350 ; Torappu.FP.op_Addition, Torappu.FP.FastAdd
0x180683a5d: mov rdi, rax
0x180683a60: mov qword ptr [rsp + 0x30], rax
0x180683a65: jmp 0x180683960
0x180683a6a: mov rdx, qword ptr [rip + 0x867c40f]
0x180683a71: mov rcx, rsi
0x180683a74: call 0x180527f60
0x180683a79: mov rbx, qword ptr [rsp + 0x28]
0x180683a7e: jmp 0x180683ab5
0x180683a80: mov rdx, qword ptr [rip + 0x867c3f9]
0x180683a87: mov rcx, qword ptr [rsp + 0x48]
0x180683a8c: call 0x180527f60
0x180683a91: mov rcx, qword ptr [rsp + 0x40]
0x180683a96: test rcx, rcx
0x180683a99: jne 0x180683b13
0x180683a9b: mov r13, qword ptr [rsp + 0xb0]
0x180683aa3: mov r12d, dword ptr [rsp + 0xb8]
0x180683aab: mov rbx, qword ptr [rsp + 0x28]
0x180683ab0: mov rdi, qword ptr [rsp + 0x30]
0x180683ab5: mov rcx, qword ptr [r13 + 0x40]
0x180683ab9: test rcx, rcx
0x180683abc: je 0x180683b07
0x180683abe: mov eax, dword ptr [rsp + 0xc8]
0x180683ac5: cmp eax, dword ptr [rcx + 0x18]
0x180683ac8: jae 0x180683b19
0x180683aca: movsxd rax, r12d
0x180683acd: mov qword ptr [rcx + rax*8 + 0x20], rdi
0x180683ad2: mov rcx, qword ptr [r13 + 0x48]
0x180683ad6: and rcx, rbx
0x180683ad9: sub qword ptr [r13 + 0x48], rcx
0x180683add: mov eax, dword ptr [rsp + 0x20]
0x180683ae1: mov rcx, qword ptr [r13 + 0x40]
0x180683ae5: test rcx, rcx
0x180683ae8: je 0x180683b07
0x180683aea: cmp eax, dword ptr [rcx + 0x18]
0x180683aed: jae 0x180683b19
0x180683aef: movsxd rax, r12d
0x180683af2: mov rax, qword ptr [rcx + rax*8 + 0x20]
0x180683af7: add rsp, 0x70
0x180683afb: pop r15
0x180683afd: pop r14
0x180683aff: pop r13
0x180683b01: pop r12
0x180683b03: pop rdi
0x180683b04: pop rsi
0x180683b05: pop rbx
0x180683b06: ret
0x180683b07: call 0x1804a6670
0x180683b0c: nop
0x180683b0d: call 0x1804a6670
0x180683b12: nop
0x180683b13: call 0x18048d310
0x180683b18: int3
0x180683b19: call 0x1804a6660
0x180683b1e: int3
