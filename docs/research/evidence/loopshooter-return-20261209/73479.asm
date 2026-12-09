; Torappu.Battle.Projectile/Behaviour.Reached metadata=73479 VA=0x1809699c0 token=0x6011f08
0x1809699c0: 4053 push rbx
0x1809699c2: 4883ec20 sub rsp, 0x20
0x1809699c6: 803d9a5a780800 cmp byte ptr [rip + 0x8785a9a], 0
0x1809699cd: 488bd9 mov rbx, rcx
0x1809699d0: 7513 jne 0x1809699e5
0x1809699d2: 488d0d0fac3308 lea rcx, [rip + 0x833ac0f]
0x1809699d9: e8e2cab3ff call 0x1804a64c0
0x1809699de: c605825a780801 mov byte ptr [rip + 0x8785a82], 1
0x1809699e5: 488b15fcab3308 mov rdx, qword ptr [rip + 0x833abfc]
0x1809699ec: 488b82b8000000 mov rax, qword ptr [rdx + 0xb8]
0x1809699f3: 488b88b0000000 mov rcx, qword ptr [rax + 0xb0]
0x1809699fa: 4885c9 test rcx, rcx
0x1809699fd: 7556 jne 0x180969a55
0x1809699ff: 380d4c5a7808 cmp byte ptr [rip + 0x8785a4c], cl
0x180969a05: 751a jne 0x180969a21
0x180969a07: 488d0ddaab3308 lea rcx, [rip + 0x833abda]
0x180969a0e: e8adcab3ff call 0x1804a64c0
0x180969a13: 488b15ceab3308 mov rdx, qword ptr [rip + 0x833abce]
0x180969a1a: c605305a780801 mov byte ptr [rip + 0x8785a30], 1
0x180969a21: 488b82b8000000 mov rax, qword ptr [rdx + 0xb8]
0x180969a28: 488b08 mov rcx, qword ptr [rax]
0x180969a2b: 4885c9 test rcx, rcx
0x180969a2e: 7506 jne 0x180969a36
0x180969a30: 488b4318 mov rax, qword ptr [rbx + 0x18]
0x180969a34: eb0b jmp 0x180969a41
0x180969a36: 4533c0 xor r8d, r8d
0x180969a39: 488bd3 mov rdx, rbx
0x180969a3c: e82f4aaa02 call 0x18340e470 ; XLua.DelegateBridge.__Gen_Delegate_Imp3040
0x180969a41: 4885c0 test rax, rax
0x180969a44: 741f je 0x180969a65
0x180969a46: 33d2 xor edx, edx
0x180969a48: 488bc8 mov rcx, rax
0x180969a4b: 4883c420 add rsp, 0x20
0x180969a4f: 5b pop rbx
0x180969a50: e95b520000 jmp 0x18096ecb0 ; Torappu.Battle.Projectile.OnProjectileReached
0x180969a55: 4533c0 xor r8d, r8d
0x180969a58: 488bd3 mov rdx, rbx
0x180969a5b: 4883c420 add rsp, 0x20
0x180969a5f: 5b pop rbx
0x180969a60: e90bdba702 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
0x180969a65: e806ccb3ff call 0x1804a6670
0x180969a6a: cc int3
; Continuation of Torappu.Battle.Projectile/Behaviour.Reached #73479; VA=0x180969a6b
0x180969a6b: cc int3
0x180969a6c: cc int3
0x180969a6d: cc int3
0x180969a6e: cc int3
0x180969a6f: cc int3
