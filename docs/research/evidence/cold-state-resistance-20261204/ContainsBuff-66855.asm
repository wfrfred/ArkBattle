; Torappu.Battle.Buff/BuffContainer.ContainsBuff metadata=66855 VA=0x1806d79d0
0x1806d79d0: mov qword ptr [rsp + 8], rbx
0x1806d79d5: mov qword ptr [rsp + 0x10], rsi
0x1806d79da: push rdi
0x1806d79db: sub rsp, 0x60
0x1806d79df: mov rsi, rdx
0x1806d79e2: mov rbx, rcx
0x1806d79e5: cmp byte ptr [rip + 0x8a1645e], 0
0x1806d79ec: jne 0x1806d7a3d
0x1806d79ee: lea rcx, [rip + 0x858959b]
0x1806d79f5: call 0x1804a64c0
0x1806d79fa: lea rcx, [rip + 0x86bf577]
0x1806d7a01: call 0x1804a64c0
0x1806d7a06: lea rcx, [rip + 0x85cfcc3]
0x1806d7a0d: call 0x1804a64c0
0x1806d7a12: lea rcx, [rip + 0x867e4a7]
0x1806d7a19: call 0x1804a64c0
0x1806d7a1e: lea rcx, [rip + 0x85d4f5b]
0x1806d7a25: call 0x1804a64c0
0x1806d7a2a: lea rcx, [rip + 0x857f41f]
0x1806d7a31: call 0x1804a64c0
0x1806d7a36: mov byte ptr [rip + 0x8a1640d], 1
0x1806d7a3d: xorps xmm0, xmm0
0x1806d7a40: movups xmmword ptr [rsp + 0x38], xmm0
0x1806d7a45: mov rax, qword ptr [rip + 0x8589544]
0x1806d7a4c: mov rcx, qword ptr [rax + 0xb8]
0x1806d7a53: mov rcx, qword ptr [rcx + 0x138]
0x1806d7a5a: test rcx, rcx
0x1806d7a5d: jne 0x1806d7bc1
0x1806d7a63: mov rcx, qword ptr [rbx + 0x18]
0x1806d7a67: test rcx, rcx
0x1806d7a6a: je 0x1806d7bf6
0x1806d7a70: mov rdx, qword ptr [rip + 0x86bf501]
0x1806d7a77: call 0x185d8a470
0x1806d7a7c: mov qword ptr [rsp + 0x88], rax
0x1806d7a84: mov qword ptr [rsp + 0x28], 0
0x1806d7a8d: lea rbx, [rsp + 0x88]
0x1806d7a95: mov qword ptr [rsp + 0x30], rbx
0x1806d7a9a: nop word ptr [rax + rax]
0x1806d7aa0: mov r8, qword ptr [rsp + 0x88]
0x1806d7aa8: test r8, r8
0x1806d7aab: je 0x1806d7bea
0x1806d7ab1: xor ecx, ecx
0x1806d7ab3: mov rdx, qword ptr [rip + 0x85d4ec6]
0x1806d7aba: call 0x180005310
0x1806d7abf: test al, al
0x1806d7ac1: je 0x1806d7b70
0x1806d7ac7: mov r9, qword ptr [rsp + 0x88]
0x1806d7acf: test r9, r9
0x1806d7ad2: je 0x1806d7be5
0x1806d7ad8: xor edx, edx
0x1806d7ada: mov r8, qword ptr [rip + 0x867e3df]
0x1806d7ae1: lea rcx, [rsp + 0x48]
0x1806d7ae6: call 0x180010240
0x1806d7aeb: movups xmm0, xmmword ptr [rax]
0x1806d7aee: movups xmmword ptr [rsp + 0x38], xmm0
0x1806d7af3: mov rdx, qword ptr [rip + 0x857f356]
0x1806d7afa: lea rcx, [rsp + 0x38]
0x1806d7aff: call 0x18548a520
0x1806d7b04: mov rdi, rax
0x1806d7b07: test rax, rax
0x1806d7b0a: je 0x1806d7aa0
0x1806d7b0c: xor edx, edx
0x1806d7b0e: mov rcx, rax
0x1806d7b11: call 0x1806d0100 ; Torappu.Battle.Buff.get_key
0x1806d7b16: test rax, rax
0x1806d7b19: je 0x1806d7bdf
0x1806d7b1f: xor r8d, r8d
0x1806d7b22: mov rdx, rsi
0x1806d7b25: mov rcx, rax
0x1806d7b28: call 0x186112f80
0x1806d7b2d: test al, al
0x1806d7b2f: je 0x1806d7aa0
0x1806d7b35: xor edx, edx
0x1806d7b37: mov rcx, rdi
0x1806d7b3a: call 0x1806cfe30 ; Torappu.Battle.Buff.get_isEnabled
0x1806d7b3f: test al, al
0x1806d7b41: je 0x1806d7aa0
0x1806d7b47: cmp qword ptr [rbx], 0
0x1806d7b4b: je 0x1806d7b5e
0x1806d7b4d: xor ecx, ecx
0x1806d7b4f: mov r8, qword ptr [rbx]
0x1806d7b52: mov rdx, qword ptr [rip + 0x85cfb77]
0x1806d7b59: call 0x180005310
0x1806d7b5e: mov al, 1
0x1806d7b60: mov rbx, qword ptr [rsp + 0x70]
0x1806d7b65: mov rsi, qword ptr [rsp + 0x78]
0x1806d7b6a: add rsp, 0x60
0x1806d7b6e: pop rdi
0x1806d7b6f: ret
0x1806d7b70: cmp qword ptr [rbx], 0
0x1806d7b74: je 0x1806d7b87
0x1806d7b76: xor ecx, ecx
0x1806d7b78: mov r8, qword ptr [rbx]
0x1806d7b7b: mov rdx, qword ptr [rip + 0x85cfb4e]
0x1806d7b82: call 0x180005310
0x1806d7b87: jmp 0x1806d7baf
0x1806d7b89: mov r8, qword ptr [rsp + 0x30]
0x1806d7b8e: cmp qword ptr [r8], 0
0x1806d7b92: je 0x1806d7ba5
0x1806d7b94: xor ecx, ecx
0x1806d7b96: mov r8, qword ptr [r8]
0x1806d7b99: mov rdx, qword ptr [rip + 0x85cfb30]
0x1806d7ba0: call 0x180005310
0x1806d7ba5: mov rcx, qword ptr [rsp + 0x28]
0x1806d7baa: test rcx, rcx
0x1806d7bad: jne 0x1806d7bf0
0x1806d7baf: xor al, al
0x1806d7bb1: mov rbx, qword ptr [rsp + 0x70]
0x1806d7bb6: mov rsi, qword ptr [rsp + 0x78]
0x1806d7bbb: add rsp, 0x60
0x1806d7bbf: pop rdi
0x1806d7bc0: ret
0x1806d7bc1: xor r9d, r9d
0x1806d7bc4: mov r8, rsi
0x1806d7bc7: mov rdx, rbx
0x1806d7bca: call 0x183407e50
0x1806d7bcf: mov rbx, qword ptr [rsp + 0x70]
0x1806d7bd4: mov rsi, qword ptr [rsp + 0x78]
0x1806d7bd9: add rsp, 0x60
0x1806d7bdd: pop rdi
0x1806d7bde: ret
0x1806d7bdf: call 0x1804a6670
0x1806d7be4: nop
0x1806d7be5: call 0x1804a6670
0x1806d7bea: call 0x1804a6670
0x1806d7bef: nop
0x1806d7bf0: call 0x18048d310
0x1806d7bf5: int3
0x1806d7bf6: call 0x1804a6670
0x1806d7bfb: int3
