; Torappu.Battle.Projectile/Behaviour.TouchReached metadata=73480 VA=0x180969b20 token=0x6011f09
0x180969b20: 4053 push rbx
0x180969b22: 4883ec20 sub rsp, 0x20
0x180969b26: 803d3b59780800 cmp byte ptr [rip + 0x878593b], 0
0x180969b2d: 488bd9 mov rbx, rcx
0x180969b30: 7513 jne 0x180969b45
0x180969b32: 488d0dafaa3308 lea rcx, [rip + 0x833aaaf]
0x180969b39: e882c9b3ff call 0x1804a64c0
0x180969b3e: c6052359780801 mov byte ptr [rip + 0x8785923], 1
0x180969b45: 488b159caa3308 mov rdx, qword ptr [rip + 0x833aa9c]
0x180969b4c: 488b82b8000000 mov rax, qword ptr [rdx + 0xb8]
0x180969b53: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180969b5a: 4885c9 test rcx, rcx
0x180969b5d: 7556 jne 0x180969bb5
0x180969b5f: 380dec587808 cmp byte ptr [rip + 0x87858ec], cl
0x180969b65: 751a jne 0x180969b81
0x180969b67: 488d0d7aaa3308 lea rcx, [rip + 0x833aa7a]
0x180969b6e: e84dc9b3ff call 0x1804a64c0
0x180969b73: 488b156eaa3308 mov rdx, qword ptr [rip + 0x833aa6e]
0x180969b7a: c605d058780801 mov byte ptr [rip + 0x87858d0], 1
0x180969b81: 488b82b8000000 mov rax, qword ptr [rdx + 0xb8]
0x180969b88: 488b08 mov rcx, qword ptr [rax]
0x180969b8b: 4885c9 test rcx, rcx
0x180969b8e: 7506 jne 0x180969b96
0x180969b90: 488b4318 mov rax, qword ptr [rbx + 0x18]
0x180969b94: eb0b jmp 0x180969ba1
0x180969b96: 4533c0 xor r8d, r8d
0x180969b99: 488bd3 mov rdx, rbx
0x180969b9c: e8cf48aa02 call 0x18340e470 ; XLua.DelegateBridge.__Gen_Delegate_Imp3040
0x180969ba1: 4885c0 test rax, rax
0x180969ba4: 741f je 0x180969bc5
0x180969ba6: 33d2 xor edx, edx
0x180969ba8: 488bc8 mov rcx, rax
0x180969bab: 4883c420 add rsp, 0x20
0x180969baf: 5b pop rbx
0x180969bb0: e93b250000 jmp 0x18096c0f0 ; Torappu.Battle.Projectile.DealProjectileReached
0x180969bb5: 4533c0 xor r8d, r8d
0x180969bb8: 488bd3 mov rdx, rbx
0x180969bbb: 4883c420 add rsp, 0x20
0x180969bbf: 5b pop rbx
0x180969bc0: e9abd9a702 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
0x180969bc5: e8a6cab3ff call 0x1804a6670
0x180969bca: cc int3
; Continuation of Torappu.Battle.Projectile/Behaviour.TouchReached #73480; VA=0x180969bcb
0x180969bcb: cc int3
0x180969bcc: cc int3
0x180969bcd: cc int3
0x180969bce: cc int3
0x180969bcf: cc int3
