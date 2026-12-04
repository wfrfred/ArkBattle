0x1806cbae3: mov qword ptr [rsp + 0x30], rbx
0x1806cbae8: xor edx, edx
0x1806cbaea: mov rcx, rbp
0x1806cbaed: call 0x1806cf720 ; Torappu.Battle.Buff.get_abnormalFlagMask
0x1806cbaf2: test rax, rax
0x1806cbaf5: je 0x1806cbc3d
0x1806cbafb: xor edx, edx
0x1806cbafd: mov rcx, rbp
0x1806cbb00: call 0x1806d0430 ; Torappu.Battle.Buff.get_owner
0x1806cbb05: mov rcx, qword ptr [rip + 0x85c51ac]
0x1806cbb0c: mov rbx, rax
0x1806cbb0f: cmp dword ptr [rcx + 0xe0], 0
0x1806cbb16: jne 0x1806cbb1d
0x1806cbb18: call 0x1804a6700
0x1806cbb1d: xor r8d, r8d
0x1806cbb20: xor edx, edx
0x1806cbb22: mov rcx, rbx
0x1806cbb25: call 0x186ed7790
0x1806cbb2a: test al, al
0x1806cbb2c: jne 0x1806cbc3d
0x1806cbb32: mov qword ptr [rsp + 0x38], rsi
0x1806cbb37: mov rcx, qword ptr [rip + 0x86627c2]
0x1806cbb3e: cmp dword ptr [rcx + 0xe0], 0
0x1806cbb45: jne 0x1806cbb4c
0x1806cbb47: call 0x1804a6700
0x1806cbb4c: xor edx, edx
0x1806cbb4e: xor ecx, ecx
0x1806cbb50: call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806cbb55: mov rbx, rax
0x1806cbb58: mov qword ptr [rsp + 0x40], rdi
0x1806cbb5d: xor esi, esi
0x1806cbb5f: nop
0x1806cbb60: cmp byte ptr [rip + 0x8a221c8], 0
0x1806cbb67: jne 0x1806cbb7c
0x1806cbb69: lea rcx, [rip + 0x85dd560]
0x1806cbb70: call 0x1804a64c0
0x1806cbb75: mov byte ptr [rip + 0x8a221b3], 1
0x1806cbb7c: mov rcx, qword ptr [rip + 0x85dd54d]
0x1806cbb83: cmp dword ptr [rcx + 0xe0], 0
0x1806cbb8a: jne 0x1806cbb91
0x1806cbb8c: call 0x1804a6700
0x1806cbb91: mov rax, qword ptr [rip + 0x85dd538]
0x1806cbb98: mov rcx, qword ptr [rax + 0xb8]
0x1806cbb9f: mov rcx, qword ptr [rcx + 0xb8]
0x1806cbba6: test rcx, rcx
0x1806cbba9: jne 0x1806cbbb4
0x1806cbbab: mov rax, qword ptr [rbp + 0x228]
0x1806cbbb2: jmp 0x1806cbbbf
0x1806cbbb4: xor r8d, r8d
0x1806cbbb7: mov rdx, rbp
0x1806cbbba: call 0x183380360
0x1806cbbbf: mov ecx, esi
0x1806cbbc1: mov edx, 1
0x1806cbbc6: shl rdx, cl
0x1806cbbc9: test rax, rdx
0x1806cbbcc: jle 0x1806cbc1a
0x1806cbbce: xor edx, edx
0x1806cbbd0: mov rcx, rbp
0x1806cbbd3: call 0x1806d0430 ; Torappu.Battle.Buff.get_owner
0x1806cbbd8: test rax, rax
0x1806cbbdb: je 0x1806cbc75
0x1806cbbe1: xor r8d, r8d
0x1806cbbe4: mov edx, esi
0x1806cbbe6: mov rcx, rax
0x1806cbbe9: call 0x1807370f0 ; Torappu.Battle.Entity.GetAbnormalResistance
0x1806cbbee: mov rcx, qword ptr [rip + 0x866270b]
0x1806cbbf5: mov rdi, rax
0x1806cbbf8: cmp dword ptr [rcx + 0xe0], 0
0x1806cbbff: jne 0x1806cbc06
0x1806cbc01: call 0x1804a6700
0x1806cbc06: xor r8d, r8d
0x1806cbc09: mov rdx, rbx
0x1806cbc0c: mov rcx, rdi
0x1806cbc0f: call 0x186234c30 ; Torappu.FP.op_GreaterThan
0x1806cbc14: test al, al
0x1806cbc16: cmovne rbx, rdi
0x1806cbc1a: inc esi
0x1806cbc1c: cmp esi, 0x2e
0x1806cbc1f: jl 0x1806cbb60
0x1806cbc25: mov rdi, qword ptr [rsp + 0x40]
0x1806cbc2a: mov rax, rbx
0x1806cbc2d: mov rbx, qword ptr [rsp + 0x30]
0x1806cbc32: mov rsi, qword ptr [rsp + 0x38]
0x1806cbc37: add rsp, 0x20
0x1806cbc3b: pop rbp
0x1806cbc3c: ret
