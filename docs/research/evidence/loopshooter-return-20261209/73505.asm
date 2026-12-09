; Torappu.Battle.Projectile/ActionController._RunActions metadata=73505 VA=0x180963d70 token=0x6011f22
0x180963d70: 48895c2418 mov qword ptr [rsp + 0x18], rbx
0x180963d75: 89542410 mov dword ptr [rsp + 0x10], edx
0x180963d79: 48894c2408 mov qword ptr [rsp + 8], rcx
0x180963d7e: 56 push rsi
0x180963d7f: 57 push rdi
0x180963d80: 4156 push r14
0x180963d82: 4881ec50010000 sub rsp, 0x150
0x180963d89: 4d8bf0 mov r14, r8
0x180963d8c: 4863fa movsxd rdi, edx
0x180963d8f: 488bd9 mov rbx, rcx
0x180963d92: 803dddb6780800 cmp byte ptr [rip + 0x878b6dd], 0
0x180963d99: 7513 jne 0x180963dae
0x180963d9b: 488d0d16cf3208 lea rcx, [rip + 0x832cf16]
0x180963da2: e81927b4ff call 0x1804a64c0
0x180963da7: c605c8b6780801 mov byte ptr [rip + 0x878b6c8], 1
0x180963dae: 488b7358 mov rsi, qword ptr [rbx + 0x58]
0x180963db2: 4885f6 test rsi, rsi
0x180963db5: 0f8419020000 je 0x180963fd4
0x180963dbb: 803d3ab6780800 cmp byte ptr [rip + 0x878b63a], 0
0x180963dc2: 751f jne 0x180963de3
0x180963dc4: 488d0d6d183a08 lea rcx, [rip + 0x83a186d]
0x180963dcb: e8f026b4ff call 0x1804a64c0
0x180963dd0: 488d0db1a44208 lea rcx, [rip + 0x842a4b1]
0x180963dd7: e8e426b4ff call 0x1804a64c0
0x180963ddc: c60519b6780801 mov byte ptr [rip + 0x878b619], 1
0x180963de3: 488b054e183a08 mov rax, qword ptr [rip + 0x83a184e]
0x180963dea: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180963df1: 488b89e0000000 mov rcx, qword ptr [rcx + 0xe0]
0x180963df8: 4885c9 test rcx, rcx
0x180963dfb: 7521 jne 0x180963e1e
0x180963dfd: 488b0d84a44208 mov rcx, qword ptr [rip + 0x842a484]
0x180963e04: e8a7f7d004 call 0x1856735b0
0x180963e09: 4885c0 test rax, rax
0x180963e0c: 0f84c2010000 je 0x180963fd4
0x180963e12: 33d2 xor edx, edx
0x180963e14: 488bc8 mov rcx, rax
0x180963e17: e85447d1ff call 0x180678570 ; Torappu.Battle.BattleController.get_context
0x180963e1c: eb0b jmp 0x180963e29
0x180963e1e: 4533c0 xor r8d, r8d
0x180963e21: 488bd6 mov rdx, rsi
0x180963e24: e847c0a702 call 0x1833dfe70 ; XLua.DelegateBridge.__Gen_Delegate_Imp2749
0x180963e29: 4885c0 test rax, rax
0x180963e2c: 0f84a2010000 je 0x180963fd4
0x180963e32: 33d2 xor edx, edx
0x180963e34: 488bc8 mov rcx, rax
0x180963e37: e84451daff call 0x180708f80 ; Torappu.Battle.Context.BeginChangeGard
0x180963e3c: 4889442430 mov qword ptr [rsp + 0x30], rax
0x180963e41: 33f6 xor esi, esi
0x180963e43: 4889742438 mov qword ptr [rsp + 0x38], rsi
0x180963e48: 488d442430 lea rax, [rsp + 0x30]
0x180963e4d: 4889442440 mov qword ptr [rsp + 0x40], rax
0x180963e52: 4533c0 xor r8d, r8d
0x180963e55: 488b5358 mov rdx, qword ptr [rbx + 0x58]
0x180963e59: 488d4c2430 lea rcx, [rsp + 0x30]
0x180963e5e: e88d2bdaff call 0x1807069f0 ; Torappu.Battle.Context/ChangeGuard.set_projectile
0x180963e63: 488b4b58 mov rcx, qword ptr [rbx + 0x58]
0x180963e67: 4885c9 test rcx, rcx
0x180963e6a: 0f8484010000 je 0x180963ff4
0x180963e70: 33d2 xor edx, edx
0x180963e72: e849f10000 call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x180963e77: 4533c0 xor r8d, r8d
0x180963e7a: 488bd0 mov rdx, rax
0x180963e7d: 488d4c2430 lea rcx, [rsp + 0x30]
0x180963e82: e8f92bdaff call 0x180706a80 ; Torappu.Battle.Context/ChangeGuard.set_source
0x180963e87: 488b0d2ace3208 mov rcx, qword ptr [rip + 0x832ce2a]
0x180963e8e: 39b1e0000000 cmp dword ptr [rcx + 0xe0], esi
0x180963e94: 7505 jne 0x180963e9b
0x180963e96: e86528b4ff call 0x1804a6700
0x180963e9b: 4533c0 xor r8d, r8d
0x180963e9e: 33d2 xor edx, edx
0x180963ea0: 498bce mov rcx, r14
0x180963ea3: e8e8385706 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x180963ea8: 84c0 test al, al
0x180963eaa: 7417 je 0x180963ec3
0x180963eac: 488b4b58 mov rcx, qword ptr [rbx + 0x58]
0x180963eb0: 4885c9 test rcx, rcx
0x180963eb3: 0f8427010000 je 0x180963fe0
0x180963eb9: 33d2 xor edx, edx
0x180963ebb: e830f40000 call 0x1809732f0 ; Torappu.Battle.Projectile.get_traceTarget
0x180963ec0: 4c8bf0 mov r14, rax
0x180963ec3: 4533c0 xor r8d, r8d
0x180963ec6: 498bd6 mov rdx, r14
0x180963ec9: 488d4c2430 lea rcx, [rsp + 0x30]
0x180963ece: e83d2cdaff call 0x180706b10 ; Torappu.Battle.Context/ChangeGuard.set_target
0x180963ed3: 488b4b58 mov rcx, qword ptr [rbx + 0x58]
0x180963ed7: 4885c9 test rcx, rcx
0x180963eda: 0f840f010000 je 0x180963fef
0x180963ee0: 33d2 xor edx, edx
0x180963ee2: e809f40000 call 0x1809732f0 ; Torappu.Battle.Projectile.get_traceTarget
0x180963ee7: 4533c0 xor r8d, r8d
0x180963eea: 488bd0 mov rdx, rax
0x180963eed: 488d4c2430 lea rcx, [rsp + 0x30]
0x180963ef2: e84929daff call 0x180706840 ; Torappu.Battle.Context/ChangeGuard.set_mainTarget
0x180963ef7: 488b4b58 mov rcx, qword ptr [rbx + 0x58]
0x180963efb: 4885c9 test rcx, rcx
0x180963efe: 0f84e6000000 je 0x180963fea
0x180963f04: 33d2 xor edx, edx
0x180963f06: e805e40000 call 0x180972310 ; Torappu.Battle.Projectile.get_ability
0x180963f0b: 4533c0 xor r8d, r8d
0x180963f0e: 488bd0 mov rdx, rax
0x180963f11: 488d4c2430 lea rcx, [rsp + 0x30]
0x180963f16: e8c526daff call 0x1807065e0 ; Torappu.Battle.Context/ChangeGuard.set_ability
0x180963f1b: 488b4328 mov rax, qword ptr [rbx + 0x28]
0x180963f1f: 4885c0 test rax, rax
0x180963f22: 0f84bd000000 je 0x180963fe5
0x180963f28: 3b7818 cmp edi, dword ptr [rax + 0x18]
0x180963f2b: 0f83a9000000 jae 0x180963fda
0x180963f31: 4889742420 mov qword ptr [rsp + 0x20], rsi
0x180963f36: 4c8b4b50 mov r9, qword ptr [rbx + 0x50]
0x180963f3a: 41b804000000 mov r8d, 4
0x180963f40: 488b54f820 mov rdx, qword ptr [rax + rdi*8 + 0x20]
0x180963f45: 488d4c2450 lea rcx, [rsp + 0x50]
0x180963f4a: e871569300 call 0x1812995c0 ; Torappu.Battle.Action.ActionUtil.RunActions
0x180963f4f: 90 nop
0x180963f50: 33d2 xor edx, edx
0x180963f52: 488d4c2430 lea rcx, [rsp + 0x30]
0x180963f57: e8d420daff call 0x180706030 ; Torappu.Battle.Context/ChangeGuard.Dispose
0x180963f5c: eb29 jmp 0x180963f87
0x180963f5e: 33d2 xor edx, edx
0x180963f60: 488d4c2430 lea rcx, [rsp + 0x30]
0x180963f65: e8c620daff call 0x180706030 ; Torappu.Battle.Context/ChangeGuard.Dispose
0x180963f6a: 488b4c2438 mov rcx, qword ptr [rsp + 0x38]
0x180963f6f: 4885c9 test rcx, rcx
0x180963f72: 0f8582000000 jne 0x180963ffa
0x180963f78: 8bbc2478010000 mov edi, dword ptr [rsp + 0x178]
0x180963f7f: 488b9c2470010000 mov rbx, qword ptr [rsp + 0x170]
0x180963f87: 488b4b58 mov rcx, qword ptr [rbx + 0x58]
0x180963f8b: 4885c9 test rcx, rcx
0x180963f8e: 7444 je 0x180963fd4
0x180963f90: 488b8998000000 mov rcx, qword ptr [rcx + 0x98]
0x180963f97: 4885c9 test rcx, rcx
0x180963f9a: 7438 je 0x180963fd4
0x180963f9c: 3b7918 cmp edi, dword ptr [rcx + 0x18]
0x180963f9f: 735f jae 0x180964000
0x180963fa1: 4863c7 movsxd rax, edi
0x180963fa4: 488b4cc120 mov rcx, qword ptr [rcx + rax*8 + 0x20]
0x180963fa9: 4885c9 test rcx, rcx
0x180963fac: 7412 je 0x180963fc0
0x180963fae: 488b4118 mov rax, qword ptr [rcx + 0x18]
0x180963fb2: 4c8b4128 mov r8, qword ptr [rcx + 0x28]
0x180963fb6: 488b5358 mov rdx, qword ptr [rbx + 0x58]
0x180963fba: 488b4940 mov rcx, qword ptr [rcx + 0x40]
0x180963fbe: ffd0 call rax
0x180963fc0: 488b9c2480010000 mov rbx, qword ptr [rsp + 0x180]
0x180963fc8: 4881c450010000 add rsp, 0x150
0x180963fcf: 415e pop r14
0x180963fd1: 5f pop rdi
0x180963fd2: 5e pop rsi
0x180963fd3: c3 ret
0x180963fd4: e89726b4ff call 0x1804a6670
0x180963fd9: 90 nop
0x180963fda: e88126b4ff call 0x1804a6660
0x180963fdf: 90 nop
0x180963fe0: e88b26b4ff call 0x1804a6670
0x180963fe5: e88626b4ff call 0x1804a6670
0x180963fea: e88126b4ff call 0x1804a6670
0x180963fef: e87c26b4ff call 0x1804a6670
0x180963ff4: e87726b4ff call 0x1804a6670
0x180963ff9: 90 nop
0x180963ffa: e81193b2ff call 0x18048d310
0x180963fff: cc int3
0x180964000: e85b26b4ff call 0x1804a6660
0x180964005: cc int3
; Continuation of Torappu.Battle.Projectile/ActionController._RunActions #73505; VA=0x180964006
0x180964006: cc int3
0x180964007: cc int3
0x180964008: cc int3
0x180964009: cc int3
0x18096400a: cc int3
0x18096400b: cc int3
0x18096400c: cc int3
0x18096400d: cc int3
0x18096400e: cc int3
0x18096400f: cc int3
