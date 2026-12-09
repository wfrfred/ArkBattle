0x1806b9bb1: 48899c2480000000             mov qword ptr [rsp + 0x80], rbx
0x1806b9bb9: 4889bc2488000000             mov qword ptr [rsp + 0x88], rdi
0x1806b9bc1: 488b1d38476708               mov rbx, qword ptr [rip + 0x8674738]
0x1806b9bc8: 398be0000000                 cmp dword ptr [rbx + 0xe0], ecx
0x1806b9bce: 750f                         jne 0x1806b9bdf
0x1806b9bd0: 488bcb                       mov rcx, rbx
0x1806b9bd3: e828cbdeff                   call 0x1804a6700
0x1806b9bd8: 488b1d21476708               mov rbx, qword ptr [rip + 0x8674721]
0x1806b9bdf: 488bbbb8000000               mov rdi, qword ptr [rbx + 0xb8]
0x1806b9be6: 488b0dcb705d08               mov rcx, qword ptr [rip + 0x85d70cb]
0x1806b9bed: 488b9bb8000000               mov rbx, qword ptr [rbx + 0xb8]
0x1806b9bf4: 488b7f38                     mov rdi, qword ptr [rdi + 0x38]
0x1806b9bf8: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b9bff: 488b5b38                     mov rbx, qword ptr [rbx + 0x38]
0x1806b9c03: 7505                         jne 0x1806b9c0a
0x1806b9c05: e8f6cadeff                   call 0x1804a6700
0x1806b9c0a: 4533c0                       xor r8d, r8d
0x1806b9c0d: 33d2                         xor edx, edx
0x1806b9c0f: 488bce                       mov rcx, rsi
0x1806b9c12: e819dd8106                   call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x1806b9c17: 4533f6                       xor r14d, r14d
0x1806b9c1a: 84c0                         test al, al
0x1806b9c1c: 0f84c4010000                 je 0x1806b9de6
0x1806b9c22: 488b0d2f1f5c08               mov rcx, qword ptr [rip + 0x85c1f2f]
0x1806b9c29: 0f104510                     movups xmm0, xmmword ptr [rbp + 0x10]
0x1806b9c2d: f20f104d20                   movsd xmm1, qword ptr [rbp + 0x20]
0x1806b9c32: 0f11442440                   movups xmmword ptr [rsp + 0x40], xmm0
0x1806b9c37: f20f114c2450                 movsd qword ptr [rsp + 0x50], xmm1
0x1806b9c3d: 4439b1e0000000               cmp dword ptr [rcx + 0xe0], r14d
0x1806b9c44: 7505                         jne 0x1806b9c4b
0x1806b9c46: e8b5cadeff                   call 0x1804a6700
0x1806b9c4b: 4438357b40a308               cmp byte ptr [rip + 0x8a3407b], r14b
0x1806b9c52: 751f                         jne 0x1806b9c73
0x1806b9c54: 488d0dfd1e5c08               lea rcx, [rip + 0x85c1efd]
0x1806b9c5b: e860c8deff                   call 0x1804a64c0
0x1806b9c60: 488d0d99466708               lea rcx, [rip + 0x8674699]
0x1806b9c67: e854c8deff                   call 0x1804a64c0
0x1806b9c6c: c6055a40a30801               mov byte ptr [rip + 0x8a3405a], 1
0x1806b9c73: 488b0dde1e5c08               mov rcx, qword ptr [rip + 0x85c1ede]
0x1806b9c7a: 4439b1e0000000               cmp dword ptr [rcx + 0xe0], r14d
0x1806b9c81: 7505                         jne 0x1806b9c88
0x1806b9c83: e878cadeff                   call 0x1804a6700
0x1806b9c88: 488b05c91e5c08               mov rax, qword ptr [rip + 0x85c1ec9]
0x1806b9c8f: 488b88b8000000               mov rcx, qword ptr [rax + 0xb8]
0x1806b9c96: 488b4970                     mov rcx, qword ptr [rcx + 0x70]
0x1806b9c9a: 4885c9                       test rcx, rcx
0x1806b9c9d: 7557                         jne 0x1806b9cf6
0x1806b9c9f: 8b4500                       mov eax, dword ptr [rbp]
0x1806b9ca2: 83f801                       cmp eax, 1
0x1806b9ca5: 7515                         jne 0x1806b9cbc
0x1806b9ca7: 4885f6                       test rsi, rsi
0x1806b9caa: 0f84e7010000                 je 0x1806b9e97
0x1806b9cb0: 33d2                         xor edx, edx
0x1806b9cb2: 488bce                       mov rcx, rsi
0x1806b9cb5: e876cb0800                   call 0x180746830 ; Torappu.Battle.Entity.get_defPenetrateRatio
0x1806b9cba: eb4e                         jmp 0x1806b9d0a
0x1806b9cbc: 83f802                       cmp eax, 2
0x1806b9cbf: 7515                         jne 0x1806b9cd6
0x1806b9cc1: 4885f6                       test rsi, rsi
0x1806b9cc4: 0f84cd010000                 je 0x1806b9e97
0x1806b9cca: 33d2                         xor edx, edx
0x1806b9ccc: 488bce                       mov rcx, rsi
0x1806b9ccf: e89c090900                   call 0x18074a670 ; Torappu.Battle.Entity.get_magicResistPenetrate
0x1806b9cd4: eb34                         jmp 0x1806b9d0a
0x1806b9cd6: 488b0d23466708               mov rcx, qword ptr [rip + 0x8674623]
0x1806b9cdd: 4439b1e0000000               cmp dword ptr [rcx + 0xe0], r14d
0x1806b9ce4: 7505                         jne 0x1806b9ceb
0x1806b9ce6: e815cadeff                   call 0x1804a6700
0x1806b9ceb: 33d2                         xor edx, edx
0x1806b9ced: 33c9                         xor ecx, ecx
0x1806b9cef: e82c243a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b9cf4: eb14                         jmp 0x1806b9d0a
0x1806b9cf6: 448b4d00                     mov r9d, dword ptr [rbp]
0x1806b9cfa: 4d8bc7                       mov r8, r15
0x1806b9cfd: 488bd6                       mov rdx, rsi
0x1806b9d00: 4c89742420                   mov qword ptr [rsp + 0x20], r14
0x1806b9d05: e826ccbc02                   call 0x183286930 ; XLua.DelegateBridge.__Gen_Delegate_Imp12711
0x1806b9d0a: 443835bd3fa308               cmp byte ptr [rip + 0x8a33fbd], r14b
0x1806b9d11: 488bf8                       mov rdi, rax
0x1806b9d14: 0f104510                     movups xmm0, xmmword ptr [rbp + 0x10]
0x1806b9d18: f20f104d20                   movsd xmm1, qword ptr [rbp + 0x20]
0x1806b9d1d: 0f11442440                   movups xmmword ptr [rsp + 0x40], xmm0
0x1806b9d22: f20f114c2450                 movsd qword ptr [rsp + 0x50], xmm1
0x1806b9d28: 751f                         jne 0x1806b9d49
0x1806b9d2a: 488d0d271e5c08               lea rcx, [rip + 0x85c1e27]
0x1806b9d31: e88ac7deff                   call 0x1804a64c0
0x1806b9d36: 488d0dc3456708               lea rcx, [rip + 0x86745c3]
0x1806b9d3d: e87ec7deff                   call 0x1804a64c0
0x1806b9d42: c605853fa30801               mov byte ptr [rip + 0x8a33f85], 1
0x1806b9d49: 488b05081e5c08               mov rax, qword ptr [rip + 0x85c1e08]
0x1806b9d50: 4439b0e0000000               cmp dword ptr [rax + 0xe0], r14d
0x1806b9d57: 750f                         jne 0x1806b9d68
0x1806b9d59: 488bc8                       mov rcx, rax
0x1806b9d5c: e89fc9deff                   call 0x1804a6700
0x1806b9d61: 488b05f01d5c08               mov rax, qword ptr [rip + 0x85c1df0]
0x1806b9d68: 488b80b8000000               mov rax, qword ptr [rax + 0xb8]
0x1806b9d6f: 488b4878                     mov rcx, qword ptr [rax + 0x78]
0x1806b9d73: 4885c9                       test rcx, rcx
0x1806b9d76: 7557                         jne 0x1806b9dcf
0x1806b9d78: 8b4500                       mov eax, dword ptr [rbp]
0x1806b9d7b: 83f801                       cmp eax, 1
0x1806b9d7e: 7515                         jne 0x1806b9d95
0x1806b9d80: 4885f6                       test rsi, rsi
0x1806b9d83: 0f840e010000                 je 0x1806b9e97
0x1806b9d89: 33d2                         xor edx, edx
0x1806b9d8b: 488bce                       mov rcx, rsi
0x1806b9d8e: e8fdc90800                   call 0x180746790 ; Torappu.Battle.Entity.get_defPenetrateFixed
0x1806b9d93: eb4e                         jmp 0x1806b9de3
0x1806b9d95: 83f802                       cmp eax, 2
0x1806b9d98: 7515                         jne 0x1806b9daf
0x1806b9d9a: 4885f6                       test rsi, rsi
0x1806b9d9d: 0f84f4000000                 je 0x1806b9e97
0x1806b9da3: 33d2                         xor edx, edx
0x1806b9da5: 488bce                       mov rcx, rsi
0x1806b9da8: e823080900                   call 0x18074a5d0 ; Torappu.Battle.Entity.get_magicResistPenetrateFixed
0x1806b9dad: eb34                         jmp 0x1806b9de3
0x1806b9daf: 488b0d4a456708               mov rcx, qword ptr [rip + 0x867454a]
0x1806b9db6: 4439b1e0000000               cmp dword ptr [rcx + 0xe0], r14d
0x1806b9dbd: 7505                         jne 0x1806b9dc4
0x1806b9dbf: e83cc9deff                   call 0x1804a6700
0x1806b9dc4: 33d2                         xor edx, edx
0x1806b9dc6: 33c9                         xor ecx, ecx
0x1806b9dc8: e853233a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b9dcd: eb14                         jmp 0x1806b9de3
0x1806b9dcf: 448b4d00                     mov r9d, dword ptr [rbp]
0x1806b9dd3: 4d8bc7                       mov r8, r15
0x1806b9dd6: 488bd6                       mov rdx, rsi
0x1806b9dd9: 4c89742420                   mov qword ptr [rsp + 0x20], r14
0x1806b9dde: e84dcbbc02                   call 0x183286930 ; XLua.DelegateBridge.__Gen_Delegate_Imp12711
0x1806b9de3: 488bd8                       mov rbx, rax
0x1806b9de6: 488b0d6b1d5c08               mov rcx, qword ptr [rip + 0x85c1d6b]
0x1806b9ded: 4439b1e0000000               cmp dword ptr [rcx + 0xe0], r14d
0x1806b9df4: 7505                         jne 0x1806b9dfb
0x1806b9df6: e805c9deff                   call 0x1804a6700
0x1806b9dfb: 0f104500                     movups xmm0, xmmword ptr [rbp]
0x1806b9dff: 4d8bcf                       mov r9, r15
0x1806b9e02: 4c8bc3                       mov r8, rbx
0x1806b9e05: 0f104d10                     movups xmm1, xmmword ptr [rbp + 0x10]
0x1806b9e09: 488d4c2430                   lea rcx, [rsp + 0x30]
0x1806b9e0e: 488bd7                       mov rdx, rdi
0x1806b9e11: 0f29442430                   movaps xmmword ptr [rsp + 0x30], xmm0
0x1806b9e16: f20f104520                   movsd xmm0, qword ptr [rbp + 0x20]
0x1806b9e1b: f20f11442450                 movsd qword ptr [rsp + 0x50], xmm0
0x1806b9e21: 0f294c2440                   movaps xmmword ptr [rsp + 0x40], xmm1
0x1806b9e26: 4c89742420                   mov qword ptr [rsp + 0x20], r14
0x1806b9e2b: e850f8ffff                   call 0x1806b9680 ; Torappu.Battle.BattleFormula.CalculateDamageInternal
0x1806b9e30: 488b9c2480000000             mov rbx, qword ptr [rsp + 0x80]
0x1806b9e38: 488bbc2488000000             mov rdi, qword ptr [rsp + 0x88]
0x1806b9e40: 4c8bb42490000000             mov r14, qword ptr [rsp + 0x90]
0x1806b9e48: 4883c460                     add rsp, 0x60
0x1806b9e4c: 415f                         pop r15
0x1806b9e4e: 5e                           pop rsi
0x1806b9e4f: 5d                           pop rbp
0x1806b9e50: c3                           ret
