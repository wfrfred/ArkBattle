; Torappu.Battle.Projectiles.BouncedAdvancedMovement.DealReached metadata=89810 VA=0x180e34e00 token=0x6015ed3
0x180e34e00: 4053 push rbx
0x180e34e02: 4883ec40 sub rsp, 0x40
0x180e34e06: 803ddfd72b0800 cmp byte ptr [rip + 0x82bd7df], 0
0x180e34e0d: 488bd9 mov rbx, rcx
0x180e34e10: 751f jne 0x180e34e31
0x180e34e12: 488d0dbfede607 lea rcx, [rip + 0x7e6edbf]
0x180e34e19: e8a21667ff call 0x1804a64c0
0x180e34e1e: 488d0d93bee507 lea rcx, [rip + 0x7e5be93]
0x180e34e25: e8961667ff call 0x1804a64c0
0x180e34e2a: c605bbd72b0801 mov byte ptr [rip + 0x82bd7bb], 1
0x180e34e31: 488b05a0ede607 mov rax, qword ptr [rip + 0x7e6eda0]
0x180e34e38: 488b90b8000000 mov rdx, qword ptr [rax + 0xb8]
0x180e34e3f: 488b4a28 mov rcx, qword ptr [rdx + 0x28]
0x180e34e43: 4885c9 test rcx, rcx
0x180e34e46: 0f8502010000 jne 0x180e34f4e
0x180e34e4c: 380d1e702f08 cmp byte ptr [rip + 0x82f701e], cl
0x180e34e52: 7608 jbe 0x180e34e5c
0x180e34e54: 488b0b mov rcx, qword ptr [rbx]
0x180e34e57: e864c462ff call 0x1804612c0
0x180e34e5c: 488b13 mov rdx, qword ptr [rbx]
0x180e34e5f: 488bcb mov rcx, rbx
0x180e34e62: 488b8250020000 mov rax, qword ptr [rdx + 0x250]
0x180e34e69: 488b9258020000 mov rdx, qword ptr [rdx + 0x258]
0x180e34e70: ffd0 call rax
0x180e34e72: 84c0 test al, al
0x180e34e74: 0f85e4000000 jne 0x180e34f5e
0x180e34e7a: 33d2 xor edx, edx
0x180e34e7c: 488bcb mov rcx, rbx
0x180e34e7f: e81c60feff call 0x180e1aea0 ; Torappu.Battle.Projectiles.AdvancedMovement.get_isComeBack
0x180e34e84: 33d2 xor edx, edx
0x180e34e86: 488bcb mov rcx, rbx
0x180e34e89: 84c0 test al, al
0x180e34e8b: 0f85a6000000 jne 0x180e34f37
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.DealReached #89810; VA=0x180e34e91
0x180e34e91: 48897c2450 mov qword ptr [rsp + 0x50], rdi
0x180e34e96: e85555b3ff call 0x18096a3f0 ; Torappu.Battle.Projectile/Behaviour.get_traceTarget
0x180e34e9b: 488b0d16bee507 mov rcx, qword ptr [rip + 0x7e5be16]
0x180e34ea2: 488bf8 mov rdi, rax
0x180e34ea5: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e34eac: 7505 jne 0x180e34eb3
0x180e34eae: e84d1867ff call 0x1804a6700
0x180e34eb3: 4533c0 xor r8d, r8d
0x180e34eb6: 33d2 xor edx, edx
0x180e34eb8: 488bcf mov rcx, rdi
0x180e34ebb: e8702a0a06 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180e34ec0: 488b7c2450 mov rdi, qword ptr [rsp + 0x50]
0x180e34ec5: 84c0 test al, al
0x180e34ec7: 7505 jne 0x180e34ece
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.DealReached #89810; VA=0x180e34ec9
0x180e34ec9: 384347 cmp byte ptr [rbx + 0x47], al
0x180e34ecc: 744d je 0x180e34f1b
0x180e34ece: 803d9b6f2f0800 cmp byte ptr [rip + 0x82f6f9b], 0
0x180e34ed5: 7608 jbe 0x180e34edf
0x180e34ed7: 488b0b mov rcx, qword ptr [rbx]
0x180e34eda: e8e1c362ff call 0x1804612c0
0x180e34edf: 4c8b03 mov r8, qword ptr [rbx]
0x180e34ee2: 488d4c2430 lea rcx, [rsp + 0x30]
0x180e34ee7: 488bd3 mov rdx, rbx
0x180e34eea: 498b80c0020000 mov rax, qword ptr [r8 + 0x2c0]
0x180e34ef1: 4d8b80c8020000 mov r8, qword ptr [r8 + 0x2c8]
0x180e34ef8: ffd0 call rax
0x180e34efa: 4533c0 xor r8d, r8d
0x180e34efd: 488d542420 lea rdx, [rsp + 0x20]
0x180e34f02: 488bcb mov rcx, rbx
0x180e34f05: f20f1000 movsd xmm0, qword ptr [rax]
0x180e34f09: 8b4008 mov eax, dword ptr [rax + 8]
0x180e34f0c: f20f11442420 movsd qword ptr [rsp + 0x20], xmm0
0x180e34f12: 89442428 mov dword ptr [rsp + 0x28], eax
0x180e34f16: e87541b1ff call 0x180949090 ; Torappu.Battle.BasicMovement.set_position
0x180e34f1b: 4533c0 xor r8d, r8d
0x180e34f1e: b201 mov dl, 1
0x180e34f20: 488bcb mov rcx, rbx
0x180e34f23: e8880f0000 call 0x180e35eb0 ; Torappu.Battle.Projectiles.BouncedAdvancedMovement._SyncGraphicProjectile
0x180e34f28: 33d2 xor edx, edx
0x180e34f2a: 488bcb mov rcx, rbx
0x180e34f2d: 4883c440 add rsp, 0x40
0x180e34f31: 5b pop rbx
0x180e34f32: e9e94bb3ff jmp 0x180969b20 ; Torappu.Battle.Projectile/Behaviour.TouchReached
0x180e34f37: e8740db1ff call 0x180945cb0 ; Torappu.Battle.BasicMovement.DealReached
0x180e34f3c: 4533c0 xor r8d, r8d
0x180e34f3f: b201 mov dl, 1
0x180e34f41: 488bcb mov rcx, rbx
0x180e34f44: 4883c440 add rsp, 0x40
0x180e34f48: 5b pop rbx
0x180e34f49: e9620f0000 jmp 0x180e35eb0 ; Torappu.Battle.Projectiles.BouncedAdvancedMovement._SyncGraphicProjectile
0x180e34f4e: 4533c0 xor r8d, r8d
0x180e34f51: 488bd3 mov rdx, rbx
0x180e34f54: 4883c440 add rsp, 0x40
0x180e34f58: 5b pop rbx
0x180e34f59: e912265b02 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
0x180e34f5e: 4883c440 add rsp, 0x40
0x180e34f62: 5b pop rbx
0x180e34f63: c3 ret
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.DealReached #89810; VA=0x180e34f64
0x180e34f64: cc int3
0x180e34f65: cc int3
0x180e34f66: cc int3
0x180e34f67: cc int3
0x180e34f68: cc int3
0x180e34f69: cc int3
0x180e34f6a: cc int3
0x180e34f6b: cc int3
0x180e34f6c: cc int3
0x180e34f6d: cc int3
0x180e34f6e: cc int3
0x180e34f6f: cc int3
