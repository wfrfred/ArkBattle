; Torappu.Battle.Projectiles.BouncedAdvancedMovement.DoComeBack metadata=89817 VA=0x180e35020 token=0x6015eda
0x180e35020: 4056 push rsi
0x180e35022: 4883ec20 sub rsp, 0x20
0x180e35026: 803dc6d52b0800 cmp byte ptr [rip + 0x82bd5c6], 0
0x180e3502d: 488bf1 mov rsi, rcx
0x180e35030: 752b jne 0x180e3505d
0x180e35032: 488d0d9febe607 lea rcx, [rip + 0x7e6eb9f]
0x180e35039: e8821467ff call 0x1804a64c0
0x180e3503e: 488d0dbb92ef07 lea rcx, [rip + 0x7ef92bb]
0x180e35045: e8761467ff call 0x1804a64c0
0x180e3504a: 488d0d27d4f607 lea rcx, [rip + 0x7f6d427]
0x180e35051: e86a1467ff call 0x1804a64c0
0x180e35056: c60596d52b0801 mov byte ptr [rip + 0x82bd596], 1
0x180e3505d: 488b0574ebe607 mov rax, qword ptr [rip + 0x7e6eb74]
0x180e35064: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180e3506b: 488b4960 mov rcx, qword ptr [rcx + 0x60]
0x180e3506f: 4533c0 xor r8d, r8d
0x180e35072: 4885c9 test rcx, rcx
0x180e35075: 0f853c010000 jne 0x180e351b7
0x180e3507b: f30f108e7c010000 movss xmm1, dword ptr [rsi + 0x17c]
0x180e35083: 488bce mov rcx, rsi
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.DoComeBack #89817; VA=0x180e35086
0x180e35086: 48895c2430 mov qword ptr [rsp + 0x30], rbx
0x180e3508b: 48897c2438 mov qword ptr [rsp + 0x38], rdi
0x180e35090: e8eb64feff call 0x180e1b580 ; Torappu.Battle.Projectiles.AdvancedMovement.set_speed
0x180e35095: 33d2 xor edx, edx
0x180e35097: 488bce mov rcx, rsi
0x180e3509a: e8a18b0906 call 0x186ecdc40 ; UnityEngine.Component.get_gameObject
0x180e3509f: 4885c0 test rax, rax
0x180e350a2: 0f841c010000 je 0x180e351c4
0x180e350a8: 33d2 xor edx, edx
0x180e350aa: 488bc8 mov rcx, rax
0x180e350ad: e88eb70906 call 0x186ed0840 ; UnityEngine.GameObject.get_activeSelf
0x180e350b2: 84c0 test al, al
0x180e350b4: 0f84d9000000 je 0x180e35193
0x180e350ba: 33d2 xor edx, edx
0x180e350bc: 488bce mov rcx, rsi
0x180e350bf: e81c5cfeff call 0x180e1ace0 ; Torappu.Battle.Projectiles.AdvancedMovement.get_delayAfterReached
0x180e350c4: 488b0d3592ef07 mov rcx, qword ptr [rip + 0x7ef9235]
0x180e350cb: 488bf8 mov rdi, rax
0x180e350ce: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e350d5: 7505 jne 0x180e350dc
0x180e350d7: e8241667ff call 0x1804a6700
0x180e350dc: 33d2 xor edx, edx
0x180e350de: 33c9 xor ecx, ecx
0x180e350e0: e83b70c205 call 0x186a5c120 ; Torappu.FP.op_Implicit
0x180e350e5: 488b0d8cd3f607 mov rcx, qword ptr [rip + 0x7f6d38c]
0x180e350ec: 488bd8 mov rbx, rax
0x180e350ef: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e350f6: 7505 jne 0x180e350fd
0x180e350f8: e8031667ff call 0x1804a6700
0x180e350fd: 4533c0 xor r8d, r8d
0x180e35100: 488bd3 mov rdx, rbx
0x180e35103: 488bcf mov rcx, rdi
0x180e35106: e8b5ddc005 call 0x186a42ec0 ; Torappu.MathUtil.GT
0x180e3510b: 84c0 test al, al
0x180e3510d: 0f8480000000 je 0x180e35193
0x180e35113: 33d2 xor edx, edx
0x180e35115: 488bce mov rcx, rsi
0x180e35118: e83351b3ff call 0x18096a250 ; Torappu.Battle.Projectile/Behaviour.get_projectile
0x180e3511d: 33d2 xor edx, edx
0x180e3511f: 488bce mov rcx, rsi
0x180e35122: 488bf8 mov rdi, rax
0x180e35125: e8b65bfeff call 0x180e1ace0 ; Torappu.Battle.Projectiles.AdvancedMovement.get_delayAfterReached
0x180e3512a: 33d2 xor edx, edx
0x180e3512c: 488bce mov rcx, rsi
0x180e3512f: 488bd8 mov rbx, rax
0x180e35132: e8e95afeff call 0x180e1ac20 ; Torappu.Battle.Projectiles.AdvancedMovement.get_clearTraceTargetWhenReached
0x180e35137: 4885ff test rdi, rdi
0x180e3513a: 0f8484000000 je 0x180e351c4
0x180e35140: 4533c9 xor r9d, r9d
0x180e35143: 440fb6c0 movzx r8d, al
0x180e35147: 488bd3 mov rdx, rbx
0x180e3514a: 488bcf mov rcx, rdi
0x180e3514d: e83e72b3ff call 0x18096c390 ; Torappu.Battle.Projectile.EnsureLifeTime
0x180e35152: 33d2 xor edx, edx
0x180e35154: 488bce mov rcx, rsi
0x180e35157: e8f462feff call 0x180e1b450 ; Torappu.Battle.Projectiles.AdvancedMovement.get_updateDelayTimeOnlyOnce
0x180e3515c: 33d2 xor edx, edx
0x180e3515e: 488bce mov rcx, rsi
0x180e35161: 84c0 test al, al
0x180e35163: 743e je 0x180e351a3
0x180e35165: e8e662feff call 0x180e1b450 ; Torappu.Battle.Projectiles.AdvancedMovement.get_updateDelayTimeOnlyOnce
0x180e3516a: 84c0 test al, al
0x180e3516c: 7425 je 0x180e35193
0x180e3516e: 33d2 xor edx, edx
0x180e35170: 488bce mov rcx, rsi
0x180e35173: e8485afeff call 0x180e1abc0 ; Torappu.Battle.Projectiles.AdvancedMovement.get_alreadyUpdateAfterDelay
0x180e35178: 84c0 test al, al
0x180e3517a: 7517 jne 0x180e35193
0x180e3517c: 33d2 xor edx, edx
0x180e3517e: 488bce mov rcx, rsi
0x180e35181: e8aa53feff call 0x180e1a530 ; Torappu.Battle.Projectiles.AdvancedMovement._UpdateAfterReach
0x180e35186: 4533c0 xor r8d, r8d
0x180e35189: b201 mov dl, 1
0x180e3518b: 488bce mov rcx, rsi
0x180e3518e: e87d63feff call 0x180e1b510 ; Torappu.Battle.Projectiles.AdvancedMovement.set_alreadyUpdateAfterDelay
0x180e35193: 488b5c2430 mov rbx, qword ptr [rsp + 0x30]
0x180e35198: 488b7c2438 mov rdi, qword ptr [rsp + 0x38]
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.DoComeBack #89817; VA=0x180e3519d
0x180e3519d: 4883c420 add rsp, 0x20
0x180e351a1: 5e pop rsi
0x180e351a2: c3 ret
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.DoComeBack #89817; VA=0x180e351a3
0x180e351a3: 488b5c2430 mov rbx, qword ptr [rsp + 0x30]
0x180e351a8: 488b7c2438 mov rdi, qword ptr [rsp + 0x38]
0x180e351ad: 4883c420 add rsp, 0x20
0x180e351b1: 5e pop rsi
0x180e351b2: e97953feff jmp 0x180e1a530 ; Torappu.Battle.Projectiles.AdvancedMovement._UpdateAfterReach
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.DoComeBack #89817; VA=0x180e351b7
0x180e351b7: 488bd6 mov rdx, rsi
0x180e351ba: 4883c420 add rsp, 0x20
0x180e351be: 5e pop rsi
0x180e351bf: e9ac235b02 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.DoComeBack #89817; VA=0x180e351c4
0x180e351c4: e8a71467ff call 0x1804a6670
0x180e351c9: cc int3
; Continuation of Torappu.Battle.Projectiles.BouncedAdvancedMovement.DoComeBack #89817; VA=0x180e351ca
0x180e351ca: cc int3
0x180e351cb: cc int3
0x180e351cc: cc int3
0x180e351cd: cc int3
0x180e351ce: cc int3
0x180e351cf: cc int3
