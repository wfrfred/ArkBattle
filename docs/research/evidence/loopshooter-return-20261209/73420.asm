; Torappu.Battle.Projectile.OnProjectileReached metadata=73420 VA=0x18096ecb0 token=0x6011ecd
0x18096ecb0: 4053 push rbx
0x18096ecb2: 4883ec20 sub rsp, 0x20
0x18096ecb6: 803d7207780800 cmp byte ptr [rip + 0x8780772], 0
0x18096ecbd: 488bd9 mov rbx, rcx
0x18096ecc0: 752b jne 0x18096eced
0x18096ecc2: 488d0dc7d24408 lea rcx, [rip + 0x844d2c7]
0x18096ecc9: e8f277b3ff call 0x1804a64c0
0x18096ecce: 488d0de31f3208 lea rcx, [rip + 0x8321fe3]
0x18096ecd5: e8e677b3ff call 0x1804a64c0
0x18096ecda: 488d0d57693908 lea rcx, [rip + 0x8396957]
0x18096ece1: e8da77b3ff call 0x1804a64c0
0x18096ece6: c6054207780801 mov byte ptr [rip + 0x8780742], 1
0x18096eced: 488b0544693908 mov rax, qword ptr [rip + 0x8396944]
0x18096ecf4: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096ecfb: 488b8978020000 mov rcx, qword ptr [rcx + 0x278]
0x18096ed02: 4885c9 test rcx, rcx
0x18096ed05: 0f85a3000000 jne 0x18096edae
0x18096ed0b: 388b80000000 cmp byte ptr [rbx + 0x80], cl
0x18096ed11: 7472 je 0x18096ed85
0x18096ed13: 33d2 xor edx, edx
; Continuation of Torappu.Battle.Projectile.OnProjectileReached #73420; VA=0x18096ed15
0x18096ed15: 48897c2430 mov qword ptr [rsp + 0x30], rdi
0x18096ed1a: 488bcb mov rcx, rbx
0x18096ed1d: e89e420000 call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x18096ed22: 488b0d8f1f3208 mov rcx, qword ptr [rip + 0x8321f8f]
0x18096ed29: 488bf8 mov rdi, rax
0x18096ed2c: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096ed33: 7505 jne 0x18096ed3a
0x18096ed35: e8c679b3ff call 0x1804a6700
0x18096ed3a: 4533c0 xor r8d, r8d
0x18096ed3d: 33d2 xor edx, edx
0x18096ed3f: 488bcf mov rcx, rdi
0x18096ed42: e8e98b5606 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x18096ed47: 488b7c2430 mov rdi, qword ptr [rsp + 0x30]
0x18096ed4c: 84c0 test al, al
0x18096ed4e: 7435 je 0x18096ed85
; Continuation of Torappu.Battle.Projectile.OnProjectileReached #73420; VA=0x18096ed50
0x18096ed50: 33d2 xor edx, edx
0x18096ed52: 488bcb mov rcx, rbx
0x18096ed55: e866420000 call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x18096ed5a: 4885c0 test rax, rax
0x18096ed5d: 7465 je 0x18096edc4
0x18096ed5f: 33d2 xor edx, edx
0x18096ed61: 488bc8 mov rcx, rax
0x18096ed64: e8c786ddff call 0x180747430 ; Torappu.Battle.Entity.get_eventPool
0x18096ed69: 4885c0 test rax, rax
0x18096ed6c: 7456 je 0x18096edc4
0x18096ed6e: 4c8b0d1bd24408 mov r9, qword ptr [rip + 0x844d21b]
0x18096ed75: 4c8bc3 mov r8, rbx
0x18096ed78: ba29000000 mov edx, 0x29
0x18096ed7d: 488bc8 mov rcx, rax
0x18096ed80: e88b2a2504 call 0x184bc1810
0x18096ed85: 80bbae00000000 cmp byte ptr [rbx + 0xae], 0
0x18096ed8c: 7530 jne 0x18096edbe
0x18096ed8e: 33d2 xor edx, edx
0x18096ed90: c683ae00000001 mov byte ptr [rbx + 0xae], 1
0x18096ed97: 488bcb mov rcx, rbx
0x18096ed9a: e851d3ffff call 0x18096c0f0 ; Torappu.Battle.Projectile.DealProjectileReached
0x18096ed9f: 33d2 xor edx, edx
0x18096eda1: 488bcb mov rcx, rbx
0x18096eda4: 4883c420 add rsp, 0x20
0x18096eda8: 5b pop rbx
0x18096eda9: e932300000 jmp 0x180971de0 ; Torappu.Battle.Projectile._TryClearMainEffectWhenReachedIfNot
0x18096edae: 4533c0 xor r8d, r8d
0x18096edb1: 488bd3 mov rdx, rbx
0x18096edb4: 4883c420 add rsp, 0x20
0x18096edb8: 5b pop rbx
0x18096edb9: e9b287a702 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
0x18096edbe: 4883c420 add rsp, 0x20
0x18096edc2: 5b pop rbx
0x18096edc3: c3 ret
0x18096edc4: e8a778b3ff call 0x1804a6670
0x18096edc9: cc int3
; Continuation of Torappu.Battle.Projectile.OnProjectileReached #73420; VA=0x18096edca
0x18096edca: cc int3
0x18096edcb: cc int3
0x18096edcc: cc int3
0x18096edcd: cc int3
0x18096edce: cc int3
0x18096edcf: cc int3
