0x1806d5ab0: mov qword ptr [rsp + 8], rbx
0x1806d5ab5: mov qword ptr [rsp + 0x10], rsi
0x1806d5aba: mov qword ptr [rsp + 0x18], rdi
0x1806d5abf: push r14
0x1806d5ac1: sub rsp, 0x70
0x1806d5ac5: mov rsi, r8
0x1806d5ac8: mov r14, rdx
0x1806d5acb: mov rbx, rcx
0x1806d5ace: cmp byte ptr [rip + 0x8a1836e], 0
0x1806d5ad5: jne 0x1806d5b32
0x1806d5ad7: lea rcx, [rip + 0x858b4b2]
0x1806d5ade: call 0x1804a64c0
0x1806d5ae3: lea rcx, [rip + 0x86e670e]
0x1806d5aea: call 0x1804a64c0
0x1806d5aef: lea rcx, [rip + 0x86c1482]
0x1806d5af6: call 0x1804a64c0
0x1806d5afb: lea rcx, [rip + 0x85d1bce]
0x1806d5b02: call 0x1804a64c0
0x1806d5b07: lea rcx, [rip + 0x86803b2]
0x1806d5b0e: call 0x1804a64c0
0x1806d5b13: lea rcx, [rip + 0x85d6e66]
0x1806d5b1a: call 0x1804a64c0
0x1806d5b1f: lea rcx, [rip + 0x858132a]
0x1806d5b26: call 0x1804a64c0
0x1806d5b2b: mov byte ptr [rip + 0x8a18311], 1
0x1806d5b32: xorps xmm0, xmm0
0x1806d5b35: movups xmmword ptr [rsp + 0x50], xmm0
0x1806d5b3a: mov rax, qword ptr [rip + 0x858b44f]
0x1806d5b41: mov rcx, qword ptr [rax + 0xb8]
0x1806d5b48: mov rcx, qword ptr [rcx + 0x100]
0x1806d5b4f: test rcx, rcx
0x1806d5b52: jne 0x1806d5ca5
0x1806d5b58: mov rcx, qword ptr [rbx + 0x18]
0x1806d5b5c: test rcx, rcx
0x1806d5b5f: je 0x1806d5ce5
0x1806d5b65: mov rdx, qword ptr [rip + 0x86c140c]
0x1806d5b6c: call 0x185d8a470
0x1806d5b71: mov qword ptr [rsp + 0x30], rax
0x1806d5b76: mov qword ptr [rsp + 0x40], 0
0x1806d5b7f: lea rbx, [rsp + 0x30]
0x1806d5b84: mov qword ptr [rsp + 0x48], rbx
0x1806d5b89: nop dword ptr [rax]
0x1806d5b90: mov r8, qword ptr [rsp + 0x30]
0x1806d5b95: test r8, r8
0x1806d5b98: je 0x1806d5cd9
0x1806d5b9e: xor ecx, ecx
0x1806d5ba0: mov rdx, qword ptr [rip + 0x85d6dd9]
0x1806d5ba7: call 0x180005310
0x1806d5bac: test al, al
0x1806d5bae: je 0x1806d5c62
0x1806d5bb4: mov r9, qword ptr [rsp + 0x30]
0x1806d5bb9: test r9, r9
0x1806d5bbc: je 0x1806d5cd3
0x1806d5bc2: xor edx, edx
0x1806d5bc4: mov r8, qword ptr [rip + 0x86802f5]
0x1806d5bcb: lea rcx, [rsp + 0x60]
0x1806d5bd0: call 0x180010240
0x1806d5bd5: movups xmm0, xmmword ptr [rax]
0x1806d5bd8: movups xmmword ptr [rsp + 0x50], xmm0
0x1806d5bdd: mov rdx, qword ptr [rip + 0x858126c]
0x1806d5be4: lea rcx, [rsp + 0x50]
0x1806d5be9: call 0x18548a520
0x1806d5bee: mov rdi, rax
0x1806d5bf1: test rax, rax
0x1806d5bf4: je 0x1806d5b90
0x1806d5bf6: xor edx, edx
0x1806d5bf8: mov rcx, rax
0x1806d5bfb: call 0x1806d0100 ; Torappu.Battle.Buff.get_key
0x1806d5c00: mov r8, qword ptr [rip + 0x86e65f1]
0x1806d5c07: mov rdx, rax
0x1806d5c0a: mov rcx, r14
0x1806d5c0d: call 0x184759200
0x1806d5c12: test al, al
0x1806d5c14: je 0x1806d5b90
0x1806d5c1a: cmp rdi, rsi
0x1806d5c1d: je 0x1806d5b90
0x1806d5c23: xor edx, edx
0x1806d5c25: mov rcx, rdi
0x1806d5c28: call 0x1806cfeb0 ; Torappu.Battle.Buff.get_isFinishedOrDisabled
0x1806d5c2d: test al, al
0x1806d5c2f: jne 0x1806d5b90
0x1806d5c35: xor edx, edx
0x1806d5c37: mov rcx, rdi
0x1806d5c3a: call 0x1806d0be0 ; Torappu.Battle.Buff.get_triggerable
0x1806d5c3f: test al, al
0x1806d5c41: je 0x1806d5b90
0x1806d5c47: cmp qword ptr [rbx], 0
0x1806d5c4b: je 0x1806d5c5e
0x1806d5c4d: xor ecx, ecx
0x1806d5c4f: mov r8, qword ptr [rbx]
0x1806d5c52: mov rdx, qword ptr [rip + 0x85d1a77]
0x1806d5c59: call 0x180005310
0x1806d5c5e: mov al, 1
0x1806d5c60: jmp 0x1806d5cbc
0x1806d5c62: cmp qword ptr [rbx], 0
0x1806d5c66: je 0x1806d5c79
0x1806d5c68: xor ecx, ecx
0x1806d5c6a: mov r8, qword ptr [rbx]
0x1806d5c6d: mov rdx, qword ptr [rip + 0x85d1a5c]
0x1806d5c74: call 0x180005310
0x1806d5c79: jmp 0x1806d5ca1
0x1806d5c7b: mov r8, qword ptr [rsp + 0x48]
0x1806d5c80: cmp qword ptr [r8], 0
0x1806d5c84: je 0x1806d5c97
0x1806d5c86: xor ecx, ecx
0x1806d5c88: mov r8, qword ptr [r8]
0x1806d5c8b: mov rdx, qword ptr [rip + 0x85d1a3e]
0x1806d5c92: call 0x180005310
0x1806d5c97: mov rcx, qword ptr [rsp + 0x40]
0x1806d5c9c: test rcx, rcx
0x1806d5c9f: jne 0x1806d5cdf
0x1806d5ca1: xor al, al
0x1806d5ca3: jmp 0x1806d5cbc
0x1806d5ca5: mov qword ptr [rsp + 0x20], 0
0x1806d5cae: mov r9, rsi
0x1806d5cb1: mov r8, r14
0x1806d5cb4: mov rdx, rbx
0x1806d5cb7: call 0x1833d2e50
0x1806d5cbc: lea r11, [rsp + 0x70]
0x1806d5cc1: mov rbx, qword ptr [r11 + 0x10]
0x1806d5cc5: mov rsi, qword ptr [r11 + 0x18]
0x1806d5cc9: mov rdi, qword ptr [r11 + 0x20]
0x1806d5ccd: mov rsp, r11
0x1806d5cd0: pop r14
0x1806d5cd2: ret
0x1806d5cd3: call 0x1804a6670
0x1806d5cd8: nop
0x1806d5cd9: call 0x1804a6670
0x1806d5cde: nop
0x1806d5cdf: call 0x18048d310
0x1806d5ce4: int3
0x1806d5ce5: call 0x1804a6670
0x1806d5cea: int3
