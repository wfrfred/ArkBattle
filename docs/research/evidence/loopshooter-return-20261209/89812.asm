; Torappu.Battle.Projectiles.BouncedAdvancedMovement.EndBounce metadata=89812 VA=0x180e351d0 token=0x6015ed5
0x180e351d0: 4053 push rbx
0x180e351d2: 4883ec20 sub rsp, 0x20
0x180e351d6: 803d11d42b0800 cmp byte ptr [rip + 0x82bd411], 0
0x180e351dd: 488bd9 mov rbx, rcx
0x180e351e0: 7513 jne 0x180e351f5
0x180e351e2: 488d0defe9e607 lea rcx, [rip + 0x7e6e9ef]
0x180e351e9: e8d21267ff call 0x1804a64c0
0x180e351ee: c605f9d32b0801 mov byte ptr [rip + 0x82bd3f9], 1
0x180e351f5: 488b05dce9e607 mov rax, qword ptr [rip + 0x7e6e9dc]
0x180e351fc: 488b90b8000000 mov rdx, qword ptr [rax + 0xb8]
0x180e35203: 488b4a38 mov rcx, qword ptr [rdx + 0x38]
0x180e35207: 4885c9 test rcx, rcx
0x180e3520a: 752c jne 0x180e35238
0x180e3520c: 33d2 xor edx, edx
0x180e3520e: c6436c01 mov byte ptr [rbx + 0x6c], 1
0x180e35212: 488bcb mov rcx, rbx
0x180e35215: e83650b3ff call 0x18096a250 ; Torappu.Battle.Projectile/Behaviour.get_projectile
0x180e3521a: 4885c0 test rax, rax
0x180e3521d: 7429 je 0x180e35248
0x180e3521f: 33d2 xor edx, edx
0x180e35221: 488bc8 mov rcx, rax
0x180e35224: e867afb3ff call 0x180970190 ; Torappu.Battle.Projectile.SetHasReached
0x180e35229: 33d2 xor edx, edx
0x180e3522b: 488bcb mov rcx, rbx
0x180e3522e: 4883c420 add rsp, 0x20
0x180e35232: 5b pop rbx
0x180e35233: e99849b3ff jmp 0x180969bd0 ; Torappu.Battle.Projectile/Behaviour.TryClearMainEffectWhenReachedIfNot
0x180e35238: 4533c0 xor r8d, r8d
0x180e3523b: 488bd3 mov rdx, rbx
0x180e3523e: 4883c420 add rsp, 0x20
0x180e35242: 5b pop rbx
0x180e35243: e928235b02 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
0x180e35248: e8231467ff call 0x1804a6670
0x180e3524d: cc int3
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.EndBounce #89812; VA=0x180e3524e
0x180e3524e: cc int3
0x180e3524f: cc int3
