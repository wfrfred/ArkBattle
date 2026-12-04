0x1806cd9f7: mov qword ptr [rsp + 0x30], rbx
0x1806cd9fc: mov qword ptr [rsp + 0x38], rsi
0x1806cda01: mov qword ptr [rsp + 0x40], rdi
0x1806cda06: cmp byte ptr [rbp + 0x1f5], cl
0x1806cda0c: je 0x1806cdb3f
0x1806cda12: xor edx, edx
0x1806cda14: mov rcx, rbp
0x1806cda17: call 0x1806cba70 ; Torappu.Battle.Buff._GetAbnormalResistanceForThisBuff
0x1806cda1c: mov rcx, qword ptr [rip + 0x86608dd]
0x1806cda23: mov rsi, rax
0x1806cda26: cmp dword ptr [rcx + 0xe0], 0
0x1806cda2d: jne 0x1806cda34
0x1806cda2f: call 0x1804a6700
0x1806cda34: movss xmm0, dword ptr [rip + 0x6aea3d0]
0x1806cda3c: xor edx, edx
0x1806cda3e: call 0x186a5c130 ; Torappu.FP.op_Implicit
0x1806cda43: xor edx, edx
0x1806cda45: mov rcx, rbp
0x1806cda48: mov rdi, rax
0x1806cda4b: call 0x1806d0430 ; Torappu.Battle.Buff.get_owner
0x1806cda50: test rax, rax
0x1806cda53: je 0x1806cdc13
0x1806cda59: xor edx, edx
0x1806cda5b: mov rcx, rax
0x1806cda5e: call 0x18074b710 ; Torappu.Battle.Entity.get_oneMinusStatusResistance
0x1806cda63: mov rbx, rax
0x1806cda66: xor r8d, r8d
0x1806cda69: mov rax, qword ptr [rip + 0x8660890]
0x1806cda70: mov rdx, rsi
0x1806cda73: mov rcx, qword ptr [rax + 0xb8]
0x1806cda7a: mov rcx, qword ptr [rcx + 0x20]
0x1806cda7e: call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub
0x1806cda83: xor r8d, r8d
0x1806cda86: mov rdx, rax
0x1806cda89: mov rcx, rbx
0x1806cda8c: call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806cda91: mov rcx, qword ptr [rip + 0x86b0a18]
0x1806cda98: mov rbx, rax
0x1806cda9b: cmp dword ptr [rcx + 0xe0], 0
0x1806cdaa2: jne 0x1806cdaa9
0x1806cdaa4: call 0x1804a6700
0x1806cdaa9: xor r8d, r8d
0x1806cdaac: mov rdx, rbx
0x1806cdaaf: mov rcx, rdi
0x1806cdab2: call 0x186a5ddb0 ; Torappu.TSMath.Max
0x1806cdab7: xor edx, edx
0x1806cdab9: xor ecx, ecx
0x1806cdabb: mov rdi, rax
0x1806cdabe: call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806cdac3: mov rcx, qword ptr [rip + 0x86d49ae]
0x1806cdaca: mov rbx, rax
0x1806cdacd: cmp dword ptr [rcx + 0xe0], 0
0x1806cdad4: jne 0x1806cdadb
0x1806cdad6: call 0x1804a6700
0x1806cdadb: xor r8d, r8d
0x1806cdade: mov rdx, rbx
0x1806cdae1: mov rcx, rdi
0x1806cdae4: call 0x186a42950 ; Torappu.MathUtil.Equals
0x1806cdae9: mov rbx, qword ptr [r14]
0x1806cdaec: test al, al
0x1806cdaee: je 0x1806cdb19
0x1806cdaf0: mov rdi, qword ptr [rip + 0x86d4981]
0x1806cdaf7: cmp dword ptr [rdi + 0xe0], 0
0x1806cdafe: jne 0x1806cdb0f
0x1806cdb00: mov rcx, rdi
0x1806cdb03: call 0x1804a6700
0x1806cdb08: mov rdi, qword ptr [rip + 0x86d4969]
0x1806cdb0f: mov rdi, qword ptr [rdi + 0xb8]
0x1806cdb16: mov rdi, qword ptr [rdi]
0x1806cdb19: mov rcx, qword ptr [rip + 0x86607e0]
0x1806cdb20: cmp dword ptr [rcx + 0xe0], 0
0x1806cdb27: jne 0x1806cdb2e
0x1806cdb29: call 0x1804a6700
0x1806cdb2e: xor r8d, r8d
0x1806cdb31: mov rdx, rdi
0x1806cdb34: mov rcx, rbx
0x1806cdb37: call 0x186a5bd90 ; Torappu.FP.op_Division
0x1806cdb3c: mov qword ptr [r14], rax
0x1806cdb3f: cmp byte ptr [rbp + 0x202], 0
0x1806cdb46: je 0x1806cdb91
0x1806cdb48: mov rbx, qword ptr [r14]
0x1806cdb4b: xor edx, edx
0x1806cdb4d: mov rcx, rbp
0x1806cdb50: call 0x1806d0430 ; Torappu.Battle.Buff.get_owner
0x1806cdb55: test rax, rax
0x1806cdb58: je 0x1806cdc13
0x1806cdb5e: xor edx, edx
0x1806cdb60: mov rcx, rax
0x1806cdb63: call 0x180746ca0 ; Torappu.Battle.Entity.get_epBreakRecoverSpeed
0x1806cdb68: mov rcx, qword ptr [rip + 0x8660791]
0x1806cdb6f: mov rdi, rax
0x1806cdb72: cmp dword ptr [rcx + 0xe0], 0
0x1806cdb79: jne 0x1806cdb80
0x1806cdb7b: call 0x1804a6700
0x1806cdb80: xor r8d, r8d
0x1806cdb83: mov rdx, rdi
0x1806cdb86: mov rcx, rbx
0x1806cdb89: call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806cdb8e: mov qword ptr [r14], rax
0x1806cdb91: cmp byte ptr [rbp + 0x1f6], 0
0x1806cdb98: je 0x1806cdbdf
0x1806cdb9a: mov rbx, qword ptr [r14]
0x1806cdb9d: xor edx, edx
0x1806cdb9f: mov rcx, rbp
0x1806cdba2: call 0x1806d0430 ; Torappu.Battle.Buff.get_owner
0x1806cdba7: test rax, rax
0x1806cdbaa: je 0x1806cdc13
0x1806cdbac: xor edx, edx
0x1806cdbae: mov rcx, rax
0x1806cdbb1: call 0x18074bb40 ; Torappu.Battle.Entity.get_slowDown
0x1806cdbb6: mov rcx, qword ptr [rip + 0x8660743]
0x1806cdbbd: mov rdi, rax
0x1806cdbc0: cmp dword ptr [rcx + 0xe0], 0
0x1806cdbc7: jne 0x1806cdbce
0x1806cdbc9: call 0x1804a6700
0x1806cdbce: xor r8d, r8d
0x1806cdbd1: mov rdx, rdi
0x1806cdbd4: mov rcx, rbx
0x1806cdbd7: call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806cdbdc: mov qword ptr [r14], rax
0x1806cdbdf: mov rsi, qword ptr [rsp + 0x38]
0x1806cdbe4: mov rbx, qword ptr [rsp + 0x30]
0x1806cdbe9: mov rdi, qword ptr [rsp + 0x40]
