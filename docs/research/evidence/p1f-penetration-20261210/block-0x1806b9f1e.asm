0x1806b9f1e: 4889ac24b0000000             mov qword ptr [rsp + 0xb0], rbp
0x1806b9f26: 488bac24d0000000             mov rbp, qword ptr [rsp + 0xd0]
0x1806b9f2e: 4584f6                       test r14b, r14b
0x1806b9f31: 7440                         je 0x1806b9f73
0x1806b9f33: 488b0d7e6d5d08               mov rcx, qword ptr [rip + 0x85d6d7e]
0x1806b9f3a: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b9f41: 7505                         jne 0x1806b9f48
0x1806b9f43: e8b8c7deff                   call 0x1804a6700
0x1806b9f48: 4533c0                       xor r8d, r8d
0x1806b9f4b: 33d2                         xor edx, edx
0x1806b9f4d: 488bcf                       mov rcx, rdi
0x1806b9f50: e8dbd98106                   call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x1806b9f55: 84c0                         test al, al
0x1806b9f57: 741a                         je 0x1806b9f73
0x1806b9f59: 4885ff                       test rdi, rdi
0x1806b9f5c: 0f8452010000                 je 0x1806ba0b4
0x1806b9f62: 4533c9                       xor r9d, r9d
0x1806b9f65: 4c8bc5                       mov r8, rbp
0x1806b9f68: 488bd6                       mov rdx, rsi
0x1806b9f6b: 488bcf                       mov rcx, rdi
0x1806b9f6e: e8dd1d0800                   call 0x18073bd50 ; Torappu.Battle.Entity.OnCalculateDamage
0x1806b9f73: 84db                         test bl, bl
0x1806b9f75: 743d                         je 0x1806b9fb4
0x1806b9f77: 488b0d3a6d5d08               mov rcx, qword ptr [rip + 0x85d6d3a]
0x1806b9f7e: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b9f85: 7505                         jne 0x1806b9f8c
0x1806b9f87: e874c7deff                   call 0x1804a6700
0x1806b9f8c: 4533c0                       xor r8d, r8d
0x1806b9f8f: 33d2                         xor edx, edx
0x1806b9f91: 488bce                       mov rcx, rsi
0x1806b9f94: e897d98106                   call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x1806b9f99: 84c0                         test al, al
0x1806b9f9b: 7417                         je 0x1806b9fb4
0x1806b9f9d: 4885f6                       test rsi, rsi
0x1806b9fa0: 0f840e010000                 je 0x1806ba0b4
0x1806b9fa6: 4533c0                       xor r8d, r8d
0x1806b9fa9: 488bd5                       mov rdx, rbp
0x1806b9fac: 488bce                       mov rcx, rsi
0x1806b9faf: e80c140800                   call 0x18073b3c0 ; Torappu.Battle.Entity.OnBeingCalculateDamage
0x1806b9fb4: 488b0d9d1b5c08               mov rcx, qword ptr [rip + 0x85c1b9d]
0x1806b9fbb: 0f104500                     movups xmm0, xmmword ptr [rbp]
0x1806b9fbf: 0f104d10                     movups xmm1, xmmword ptr [rbp + 0x10]
0x1806b9fc3: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b9fca: f20f105520                   movsd xmm2, qword ptr [rbp + 0x20]
0x1806b9fcf: 0f11442448                   movups xmmword ptr [rsp + 0x48], xmm0
0x1806b9fd4: 0f114c2458                   movups xmmword ptr [rsp + 0x58], xmm1
0x1806b9fd9: f20f11542440                 movsd qword ptr [rsp + 0x40], xmm2
0x1806b9fdf: 7515                         jne 0x1806b9ff6
0x1806b9fe1: e81ac7deff                   call 0x1804a6700
0x1806b9fe6: 0f10442448                   movups xmm0, xmmword ptr [rsp + 0x48]
0x1806b9feb: 0f104c2458                   movups xmm1, xmmword ptr [rsp + 0x58]
0x1806b9ff0: f20f10542440                 movsd xmm2, qword ptr [rsp + 0x40]
0x1806b9ff6: 4533c9                       xor r9d, r9d
0x1806b9ff9: 0f29442470                   movaps xmmword ptr [rsp + 0x70], xmm0
0x1806b9ffe: 4c8d442470                   lea r8, [rsp + 0x70]
0x1806ba003: 0f298c2480000000             movaps xmmword ptr [rsp + 0x80], xmm1
0x1806ba00b: 488bd7                       mov rdx, rdi
0x1806ba00e: f20f11942490000000           movsd qword ptr [rsp + 0x90], xmm2
0x1806ba017: 488bce                       mov rcx, rsi
0x1806ba01a: e811fbffff                   call 0x1806b9b30 ; Torappu.Battle.BattleFormula.CalculateDamageNoEvent
0x1806ba01f: 488bd8                       mov rbx, rax
0x1806ba022: 4584f6                       test r14b, r14b
0x1806ba025: 743c                         je 0x1806ba063
0x1806ba027: 488b0d8a6c5d08               mov rcx, qword ptr [rip + 0x85d6c8a]
0x1806ba02e: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806ba035: 7505                         jne 0x1806ba03c
0x1806ba037: e8c4c6deff                   call 0x1804a6700
0x1806ba03c: 4533c0                       xor r8d, r8d
0x1806ba03f: 33d2                         xor edx, edx
0x1806ba041: 488bcf                       mov rcx, rdi
0x1806ba044: e8e7d88106                   call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x1806ba049: 84c0                         test al, al
0x1806ba04b: 7416                         je 0x1806ba063
0x1806ba04d: 4885ff                       test rdi, rdi
0x1806ba050: 7462                         je 0x1806ba0b4
0x1806ba052: 4533c9                       xor r9d, r9d
0x1806ba055: 4c8bc5                       mov r8, rbp
0x1806ba058: 488bd6                       mov rdx, rsi
0x1806ba05b: 488bcf                       mov rcx, rdi
0x1806ba05e: e8edfd0700                   call 0x180739e50 ; Torappu.Battle.Entity.OnAfterCalculateDamage
0x1806ba063: 488bac24b0000000             mov rbp, qword ptr [rsp + 0xb0]
0x1806ba06b: 488bc3                       mov rax, rbx
