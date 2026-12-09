0x181173897: cmp byte ptr [r15 + 0x31], 0
0x18117389c: mov edi, 1
0x1811738a1: mov dword ptr [rsp + 0x30], edi
0x1811738a5: je 0x1811738cc
0x1811738a7: mov rcx, qword ptr [r13 + 0x10]
0x1811738ab: test rcx, rcx
0x1811738ae: je 0x181173c31
0x1811738b4: xor edx, edx
0x1811738b6: cmp byte ptr [r15 + 0x32], dl
0x1811738ba: je 0x1811738c3
0x1811738bc: call 0x1806d0c60 ; Torappu.Battle.Buff.get_validStackCnt
0x1811738c1: jmp 0x1811738c8
0x1811738c3: call 0x1806d0950 ; Torappu.Battle.Buff.get_stackCnt
0x1811738c8: mov dword ptr [rsp + 0x30], eax
0x1811738cc: mov rcx, qword ptr [rip + 0x7ad4375]
0x1811738d3: cmp dword ptr [rcx + 0xe0], 0
0x1811738da: jne 0x1811738e1
0x1811738dc: call 0x1804a6700
0x1811738e1: lea rcx, [r13 + 0x20]
0x1811738e5: xor edx, edx
0x1811738e7: call 0x180955cc0 ; Torappu.Battle.Modifier.get_value
0x1811738ec: mov rcx, qword ptr [r15 + 0x40]
0x1811738f0: mov r14, rax
0x1811738f3: xor edx, edx
0x1811738f5: cmp byte ptr [r15 + 0x30], dl
0x1811738f9: jne 0x181173a44
0x1811738ff: call 0x1861155e0 ; System.String.IsNullOrEmpty
0x181173904: test al, al
0x181173906: jne 0x18117390e
0x181173908: mov rbx, qword ptr [r15 + 0x40]
0x18117390c: jmp 0x181173915
0x18117390e: mov rbx, qword ptr [rip + 0x7bf4fcb]
0x181173915: mov rcx, qword ptr [rip + 0x7bba9e4]
0x18117391c: cmp dword ptr [rcx + 0xe0], 0
0x181173923: jne 0x18117392a
0x181173925: call 0x1804a6700
0x18117392a: movss xmm0, dword ptr [rip + 0x60442ae]
0x181173932: xor edx, edx
0x181173934: call 0x186a5c130 ; Torappu.FP.op_Implicit
0x181173939: test rsi, rsi
0x18117393c: je 0x181173c31
0x181173942: xor r12d, r12d
0x181173945: movzx r9d, dil
0x181173949: mov r8, rax
0x18117394c: mov qword ptr [rsp + 0x20], r12
0x181173951: mov rdx, rbx
0x181173954: mov rcx, rsi
0x181173957: call 0x182379e60 ; Torappu.Blackboard.GetFpOrDefault
0x18117395c: mov rdi, rax
0x18117395f: cmp byte ptr [r15 + 0x31], r12b
0x181173963: je 0x1811739ea
0x181173969: mov rcx, qword ptr [rip + 0x7bba990]
0x181173970: cmp dword ptr [rcx + 0xe0], r12d
0x181173977: jne 0x18117397e
0x181173979: call 0x1804a6700
0x18117397e: xor edx, edx
0x181173980: xorps xmm0, xmm0
0x181173983: call 0x186a5c130 ; Torappu.FP.op_Implicit
0x181173988: mov rcx, qword ptr [rip + 0x7c0ab21]
0x18117398f: mov rbx, rax
0x181173992: cmp dword ptr [rcx + 0xe0], r12d
0x181173999: jne 0x1811739a0
0x18117399b: call 0x1804a6700
0x1811739a0: xor r8d, r8d
0x1811739a3: mov rdx, rdi
0x1811739a6: mov rcx, rbx
0x1811739a9: call 0x186a5ddb0 ; Torappu.TSMath.Max
0x1811739ae: mov ecx, dword ptr [rsp + 0x30]
0x1811739b2: xor edx, edx
0x1811739b4: mov rbx, rax
0x1811739b7: call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1811739bc: xor r8d, r8d
0x1811739bf: mov rdx, rax
0x1811739c2: mov rcx, rbx
0x1811739c5: call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1811739ca: xor edx, edx
0x1811739cc: mov ecx, 1
0x1811739d1: mov rbx, rax
0x1811739d4: call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1811739d9: xor r8d, r8d
0x1811739dc: mov rdx, rax
0x1811739df: mov rcx, rbx
0x1811739e2: call 0x1848d1350 ; Torappu.FP.op_Addition, Torappu.FP.FastAdd, UnityEngine.Timeline.DiscreteTime.op_Addition
0x1811739e7: mov rdi, rax
0x1811739ea: mov rcx, qword ptr [rip + 0x7ad4257]
0x1811739f1: cmp dword ptr [rcx + 0xe0], r12d
0x1811739f8: jne 0x1811739ff
0x1811739fa: call 0x1804a6700
0x1811739ff: xor edx, edx
0x181173a01: lea rcx, [r13 + 0x20]
0x181173a05: call 0x180955cc0 ; Torappu.Battle.Modifier.get_value
0x181173a0a: mov rcx, qword ptr [rip + 0x7bba8ef]
0x181173a11: mov rbx, rax
0x181173a14: cmp dword ptr [rcx + 0xe0], r12d
0x181173a1b: jne 0x181173a22
0x181173a1d: call 0x1804a6700
0x181173a22: xor r8d, r8d
0x181173a25: mov rdx, rdi
0x181173a28: mov rcx, rbx
0x181173a2b: call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x181173a30: xor r8d, r8d
0x181173a33: lea rcx, [r13 + 0x20]
0x181173a37: mov rdx, rax
0x181173a3a: call 0x180956850 ; Torappu.Battle.Modifier.set_value
0x181173a3f: jmp 0x181173b6e
0x181173a44: call 0x1861155e0 ; System.String.IsNullOrEmpty
0x181173a49: test al, al
0x181173a4b: jne 0x181173a53
0x181173a4d: mov rbx, qword ptr [r15 + 0x40]
0x181173a51: jmp 0x181173a5a
0x181173a53: mov rbx, qword ptr [rip + 0x7bf4c36]
0x181173a5a: mov rcx, qword ptr [rip + 0x7bba89f]
0x181173a61: cmp dword ptr [rcx + 0xe0], 0
0x181173a68: jne 0x181173a6f
0x181173a6a: call 0x1804a6700
0x181173a6f: movss xmm6, dword ptr [rip + 0x6044169]
0x181173a77: xor edx, edx
0x181173a79: movaps xmm0, xmm6
0x181173a7c: call 0x186a5c130 ; Torappu.FP.op_Implicit
0x181173a81: test rsi, rsi
0x181173a84: je 0x181173c31
0x181173a8a: xor r12d, r12d
0x181173a8d: movzx r9d, dil
0x181173a91: mov r8, rax
0x181173a94: mov qword ptr [rsp + 0x20], r12
0x181173a99: mov rdx, rbx
0x181173a9c: mov rcx, rsi
0x181173a9f: call 0x182379e60 ; Torappu.Blackboard.GetFpOrDefault
0x181173aa4: cmp byte ptr [r15 + 0x31], r12b
0x181173aa8: mov rbx, rax
0x181173aab: cmovne edi, dword ptr [rsp + 0x30]
0x181173ab0: mov rcx, qword ptr [rip + 0x7bba849]
0x181173ab7: cmp dword ptr [rcx + 0xe0], r12d
0x181173abe: jne 0x181173ac5
0x181173ac0: call 0x1804a6700
0x181173ac5: xor edx, edx
0x181173ac7: mov ecx, edi
0x181173ac9: call 0x186a5c120 ; Torappu.FP.op_Implicit
0x181173ace: xor r8d, r8d
0x181173ad1: mov rdx, rax
0x181173ad4: mov rcx, rbx
0x181173ad7: call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x181173adc: mov rcx, qword ptr [rip + 0x7ad4165]
0x181173ae3: mov rbx, rax
0x181173ae6: cmp dword ptr [rcx + 0xe0], r12d
0x181173aed: jne 0x181173af4
0x181173aef: call 0x1804a6700
0x181173af4: xor edx, edx
0x181173af6: lea rcx, [r13 + 0x20]
0x181173afa: call 0x180955cc0 ; Torappu.Battle.Modifier.get_value
0x181173aff: xor edx, edx
0x181173b01: xorps xmm0, xmm0
0x181173b04: mov rdi, rax
0x181173b07: call 0x186a5c130 ; Torappu.FP.op_Implicit
0x181173b0c: xor edx, edx
0x181173b0e: movaps xmm0, xmm6
0x181173b11: mov rsi, rax
0x181173b14: call 0x186a5c130 ; Torappu.FP.op_Implicit
0x181173b19: xor r8d, r8d
0x181173b1c: mov rdx, rbx
0x181173b1f: mov rcx, rax
0x181173b22: call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x181173b27: mov rcx, qword ptr [rip + 0x7c0a982]
0x181173b2e: mov rbx, rax
0x181173b31: cmp dword ptr [rcx + 0xe0], r12d
0x181173b38: jne 0x181173b3f
0x181173b3a: call 0x1804a6700
0x181173b3f: xor r8d, r8d
0x181173b42: mov rdx, rbx
0x181173b45: mov rcx, rsi
0x181173b48: call 0x186a5ddb0 ; Torappu.TSMath.Max
0x181173b4d: xor r8d, r8d
0x181173b50: mov rdx, rax
0x181173b53: mov rcx, rdi
0x181173b56: call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x181173b5b: xor r8d, r8d
0x181173b5e: lea rcx, [r13 + 0x20]
0x181173b62: mov rdx, rax
0x181173b65: call 0x180956850 ; Torappu.Battle.Modifier.set_value
0x181173b6a: mov rsi, qword ptr [rbp + 0x67]
0x181173b6e: mov rcx, qword ptr [r15 + 0x38]
0x181173b72: xor edx, edx
0x181173b74: call 0x1861155e0 ; System.String.IsNullOrEmpty
0x181173b79: test al, al
0x181173b7b: jne 0x181173c0a
0x181173b81: mov rcx, qword ptr [rip + 0x7bba778]
0x181173b88: mov rbx, qword ptr [r15 + 0x38]
0x181173b8c: cmp dword ptr [rcx + 0xe0], 0
0x181173b93: jne 0x181173b9a
0x181173b95: call 0x1804a6700
0x181173b9a: xor edx, edx
0x181173b9c: xor ecx, ecx
0x181173b9e: call 0x186a5c120 ; Torappu.FP.op_Implicit
0x181173ba3: xor r9d, r9d
0x181173ba6: mov qword ptr [rsp + 0x20], r12
0x181173bab: mov r8, rax
0x181173bae: mov rdx, rbx
0x181173bb1: mov rcx, rsi
0x181173bb4: call 0x182379e60 ; Torappu.Blackboard.GetFpOrDefault
0x181173bb9: mov rcx, qword ptr [rip + 0x7ad4088]
0x181173bc0: mov rbx, rax
0x181173bc3: cmp dword ptr [rcx + 0xe0], 0
0x181173bca: jne 0x181173bd1
0x181173bcc: call 0x1804a6700
0x181173bd1: lea rcx, [r13 + 0x20]
0x181173bd5: xor edx, edx
0x181173bd7: call 0x180955cc0 ; Torappu.Battle.Modifier.get_value
0x181173bdc: xor r8d, r8d
0x181173bdf: mov rdx, r14
0x181173be2: mov rcx, rax
0x181173be5: call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x181173bea: xor r8d, r8d
0x181173bed: mov rdx, rbx
0x181173bf0: mov rcx, rax
0x181173bf3: call 0x1848d1350 ; Torappu.FP.op_Addition, Torappu.FP.FastAdd, UnityEngine.Timeline.DiscreteTime.op_Addition
0x181173bf8: mov rdx, qword ptr [r15 + 0x38]
0x181173bfc: xor r9d, r9d
0x181173bff: mov r8, rax
0x181173c02: mov rcx, rsi
0x181173c05: call 0x1823789e0 ; Torappu.Blackboard.Assign
0x181173c0a: mov al, 1
0x181173c0c: jmp 0x181173868
