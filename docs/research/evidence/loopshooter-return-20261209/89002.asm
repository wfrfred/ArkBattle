; Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce metadata=89002 VA=0x180dee0b0 token=0x6015bab
0x180dee0b0: 4053 push rbx
0x180dee0b2: 4883ec50 sub rsp, 0x50
0x180dee0b6: 803d0143300800 cmp byte ptr [rip + 0x8304301], 0
0x180dee0bd: 488bd9 mov rbx, rcx
0x180dee0c0: 7513 jne 0x180dee0d5
0x180dee0c2: 488d0d7756eb07 lea rcx, [rip + 0x7eb5677]
0x180dee0c9: e8f2836bff call 0x1804a64c0
0x180dee0ce: c605e942300801 mov byte ptr [rip + 0x83042e9], 1
0x180dee0d5: 488b056456eb07 mov rax, qword ptr [rip + 0x7eb5664]
0x180dee0dc: 488b90b8000000 mov rdx, qword ptr [rax + 0xb8]
0x180dee0e3: 488b4a48 mov rcx, qword ptr [rdx + 0x48]
0x180dee0e7: 4885c9 test rcx, rcx
0x180dee0ea: 0f859c010000 jne 0x180dee28c
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce #89002; VA=0x180dee0f0
0x180dee0f0: 48897c2460 mov qword ptr [rsp + 0x60], rdi
0x180dee0f5: 488b8b18010000 mov rcx, qword ptr [rbx + 0x118]
0x180dee0fc: 4885c9 test rcx, rcx
0x180dee0ff: 0f8497010000 je 0x180dee29c
0x180dee105: 33d2 xor edx, edx
0x180dee107: e8c4700400 call 0x180e351d0 ; Torappu.Battle.Projectiles.BouncedAdvancedMovement.EndBounce
0x180dee10c: 488bbb18010000 mov rdi, qword ptr [rbx + 0x118]
0x180dee113: 4885ff test rdi, rdi
0x180dee116: 0f8480010000 je 0x180dee29c
0x180dee11c: 803d4ddd330800 cmp byte ptr [rip + 0x833dd4d], 0
0x180dee123: 7608 jbe 0x180dee12d
0x180dee125: 488b0f mov rcx, qword ptr [rdi]
0x180dee128: e8933167ff call 0x1804612c0
0x180dee12d: 488b17 mov rdx, qword ptr [rdi]
0x180dee130: 488bcf mov rcx, rdi
0x180dee133: 488b8220030000 mov rax, qword ptr [rdx + 0x320]
0x180dee13a: 488b9228030000 mov rdx, qword ptr [rdx + 0x328]
0x180dee141: ffd0 call rax
0x180dee143: 84c0 test al, al
0x180dee145: 0f8524010000 jne 0x180dee26f
0x180dee14b: 38056e423008 cmp byte ptr [rip + 0x830426e], al
0x180dee151: 7543 jne 0x180dee196
0x180dee153: 488d0de6f5eb07 lea rcx, [rip + 0x7ebf5e6]
0x180dee15a: e861836bff call 0x1804a64c0
0x180dee15f: 488d0d1ad4e607 lea rcx, [rip + 0x7e6d41a]
0x180dee166: e855836bff call 0x1804a64c0
0x180dee16b: 488d0d5eaaf007 lea rcx, [rip + 0x7f0aa5e]
0x180dee172: e849836bff call 0x1804a64c0
0x180dee177: 488d0dc255eb07 lea rcx, [rip + 0x7eb55c2]
0x180dee17e: e83d836bff call 0x1804a64c0
0x180dee183: 488d0dee42fb07 lea rcx, [rip + 0x7fb42ee]
0x180dee18a: e831836bff call 0x1804a64c0
0x180dee18f: c6052942300801 mov byte ptr [rip + 0x8304229], 1
0x180dee196: 488b05a355eb07 mov rax, qword ptr [rip + 0x7eb55a3]
0x180dee19d: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180dee1a4: 488b4950 mov rcx, qword ptr [rcx + 0x50]
0x180dee1a8: 4885c9 test rcx, rcx
0x180dee1ab: 0f85a9000000 jne 0x180dee25a
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce #89002; VA=0x180dee1b1
0x180dee1b1: 0f29742440 movaps xmmword ptr [rsp + 0x40], xmm6
0x180dee1b6: 488b0dbb42fb07 mov rcx, qword ptr [rip + 0x7fb42bb]
0x180dee1bd: f30f10b328010000 movss xmm6, dword ptr [rbx + 0x128]
0x180dee1c5: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180dee1cc: 7505 jne 0x180dee1d3
0x180dee1ce: e82d856bff call 0x1804a6700
0x180dee1d3: 4533c0 xor r8d, r8d
0x180dee1d6: 0f57c9 xorps xmm1, xmm1
0x180dee1d9: 0f28c6 movaps xmm0, xmm6
0x180dee1dc: e8cf4cc505 call 0x186a42eb0 ; Torappu.MathUtil.GT
0x180dee1e1: 0f28742440 movaps xmm6, xmmword ptr [rsp + 0x40]
0x180dee1e6: 84c0 test al, al
0x180dee1e8: 7514 jne 0x180dee1fe
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce #89002; VA=0x180dee1ea
0x180dee1ea: 33d2 xor edx, edx
0x180dee1ec: 488bcb mov rcx, rbx
0x180dee1ef: 488b7c2460 mov rdi, qword ptr [rsp + 0x60]
0x180dee1f4: 4883c450 add rsp, 0x50
0x180dee1f8: 5b pop rbx
0x180dee1f9: e972b8b7ff jmp 0x180969a70 ; Torappu.Battle.Projectile/Behaviour.Stop
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce #89002; VA=0x180dee1fe
0x180dee1fe: 488b0d3bf5eb07 mov rcx, qword ptr [rip + 0x7ebf53b]
0x180dee205: e8969368ff call 0x1804775a0
0x180dee20a: 488bf8 mov rdi, rax
0x180dee20d: 4885c0 test rax, rax
0x180dee210: 0f8486000000 je 0x180dee29c
0x180dee216: 4c8b05b3a9f007 mov r8, qword ptr [rip + 0x7f0a9b3]
0x180dee21d: 4533c9 xor r9d, r9d
0x180dee220: 488bd3 mov rdx, rbx
0x180dee223: 488bc8 mov rcx, rax
0x180dee226: e8a52a74ff call 0x180530cd0 ; HedgehogTeam.EasyTouch.EasyTouch/EasyTouchIsReadyHandler..ctor, Torappu.Scripts.UI.ConstructLand.ConstructDetailedView/OnRepairAllClicked..ctor, Torappu.UI.EasyInstancePool/Message
0x180dee22b: 488b0d4ed3e607 mov rcx, qword ptr [rip + 0x7e6d34e]
0x180dee232: 4c8bc7 mov r8, rdi
0x180dee235: f30f109b28010000 movss xmm3, dword ptr [rbx + 0x128]
0x180dee23d: 488bd3 mov rdx, rbx
0x180dee240: 48894c2420 mov qword ptr [rsp + 0x20], rcx
0x180dee245: 488d4c2430 lea rcx, [rsp + 0x30]
0x180dee24a: e851ad9403 call 0x184738fa0
0x180dee24f: 488b7c2460 mov rdi, qword ptr [rsp + 0x60]
0x180dee254: 4883c450 add rsp, 0x50
0x180dee258: 5b pop rbx
0x180dee259: c3 ret
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce #89002; VA=0x180dee25a
0x180dee25a: 4533c0 xor r8d, r8d
0x180dee25d: 488bd3 mov rdx, rbx
0x180dee260: 488b7c2460 mov rdi, qword ptr [rsp + 0x60]
0x180dee265: 4883c450 add rsp, 0x50
0x180dee269: 5b pop rbx
0x180dee26a: e901935f02 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce #89002; VA=0x180dee26f
0x180dee26f: 488b8b18010000 mov rcx, qword ptr [rbx + 0x118]
0x180dee276: 4885c9 test rcx, rcx
0x180dee279: 7421 je 0x180dee29c
0x180dee27b: 33d2 xor edx, edx
0x180dee27d: 488b7c2460 mov rdi, qword ptr [rsp + 0x60]
0x180dee282: 4883c450 add rsp, 0x50
0x180dee286: 5b pop rbx
0x180dee287: e9946d0400 jmp 0x180e35020 ; Torappu.Battle.Projectiles.BouncedAdvancedMovement.DoComeBack
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce #89002; VA=0x180dee28c
0x180dee28c: 4533c0 xor r8d, r8d
0x180dee28f: 488bd3 mov rdx, rbx
0x180dee292: 4883c450 add rsp, 0x50
0x180dee296: 5b pop rbx
0x180dee297: e9d4925f02 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce #89002; VA=0x180dee29c
0x180dee29c: e8cf836bff call 0x1804a6670
0x180dee2a1: cc int3
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour._DoEndBounce #89002; VA=0x180dee2a2
0x180dee2a2: cc int3
0x180dee2a3: cc int3
0x180dee2a4: cc int3
0x180dee2a5: cc int3
0x180dee2a6: cc int3
0x180dee2a7: cc int3
0x180dee2a8: cc int3
0x180dee2a9: cc int3
0x180dee2aa: cc int3
0x180dee2ab: cc int3
0x180dee2ac: cc int3
0x180dee2ad: cc int3
0x180dee2ae: cc int3
0x180dee2af: cc int3
