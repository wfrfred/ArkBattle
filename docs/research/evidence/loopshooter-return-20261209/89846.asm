; Torappu.Battle.Projectiles.BrigidS2ParacurveMovement._DoCheckReachedUpdateState metadata=89846 VA=0x180e378b0 token=0x6015ef7
0x180e378b0: 48895c2410 mov qword ptr [rsp + 0x10], rbx
0x180e378b5: 57 push rdi
0x180e378b6: 4883ec50 sub rsp, 0x50
0x180e378ba: 803d44ad2b0800 cmp byte ptr [rip + 0x82bad44], 0
0x180e378c1: 488bda mov rbx, rdx
0x180e378c4: 488bf9 mov rdi, rcx
0x180e378c7: 7537 jne 0x180e37900
0x180e378c9: 488d0d78e5e607 lea rcx, [rip + 0x7e6e578]
0x180e378d0: e8ebeb66ff call 0x1804a64c0
0x180e378d5: 488d0d246aef07 lea rcx, [rip + 0x7ef6a24]
0x180e378dc: e8dfeb66ff call 0x1804a64c0
0x180e378e1: 488d0d90abf607 lea rcx, [rip + 0x7f6ab90]
0x180e378e8: e8d3eb66ff call 0x1804a64c0
0x180e378ed: 488d0dc493e507 lea rcx, [rip + 0x7e593c4]
0x180e378f4: e8c7eb66ff call 0x1804a64c0
0x180e378f9: c60505ad2b0801 mov byte ptr [rip + 0x82bad05], 1
0x180e37900: 488b0541e5e607 mov rax, qword ptr [rip + 0x7e6e541]
0x180e37907: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180e3790e: 488b4928 mov rcx, qword ptr [rcx + 0x28]
0x180e37912: 4885c9 test rcx, rcx
0x180e37915: 0f85b4030000 jne 0x180e37ccf
; Continuation of Torappu.Battle.Projectiles.BrigidS2ParacurveMovement._DoCheckReachedUpdateState #89846; VA=0x180e3791b
0x180e3791b: 4889742460 mov qword ptr [rsp + 0x60], rsi
0x180e37920: 0f29742440 movaps xmmword ptr [rsp + 0x40], xmm6
0x180e37925: 33d2 xor edx, edx
0x180e37927: 488bcf mov rcx, rdi
0x180e3792a: e8e1e2b0ff call 0x180945c10 ; Torappu.Battle.BasicMovement.CheckReached
0x180e3792f: 84c0 test al, al
0x180e37931: 0f8410010000 je 0x180e37a47
0x180e37937: 80bfb800000000 cmp byte ptr [rdi + 0xb8], 0
0x180e3793e: 0f84f9000000 je 0x180e37a3d
0x180e37944: 33d2 xor edx, edx
0x180e37946: 488bcf mov rcx, rdi
0x180e37949: e8f2620906 call 0x186ecdc40 ; UnityEngine.Component.get_gameObject
0x180e3794e: 4885c0 test rax, rax
0x180e37951: 0f8490030000 je 0x180e37ce7
0x180e37957: 33d2 xor edx, edx
0x180e37959: 488bc8 mov rcx, rax
0x180e3795c: e8df8e0906 call 0x186ed0840 ; UnityEngine.GameObject.get_activeSelf
0x180e37961: 84c0 test al, al
0x180e37963: 0f84d4000000 je 0x180e37a3d
0x180e37969: 488b0d08abf607 mov rcx, qword ptr [rip + 0x7f6ab08]
0x180e37970: f30f10b7ec000000 movss xmm6, dword ptr [rdi + 0xec]
0x180e37978: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e3797f: 7505 jne 0x180e37986
0x180e37981: e87aed66ff call 0x1804a6700
0x180e37986: 4533c0 xor r8d, r8d
0x180e37989: 0f57c9 xorps xmm1, xmm1
0x180e3798c: 0f28c6 movaps xmm0, xmm6
0x180e3798f: e81cb5c005 call 0x186a42eb0 ; Torappu.MathUtil.GT
0x180e37994: 84c0 test al, al
0x180e37996: 0f84a1000000 je 0x180e37a3d
0x180e3799c: 80bf6a01000000 cmp byte ptr [rdi + 0x16a], 0
0x180e379a3: 0f8594000000 jne 0x180e37a3d
0x180e379a9: 80bf6901000000 cmp byte ptr [rdi + 0x169], 0
0x180e379b0: 0f859e000000 jne 0x180e37a54
0x180e379b6: 33d2 xor edx, edx
0x180e379b8: 488bcf mov rcx, rdi
0x180e379bb: e8302ab3ff call 0x18096a3f0 ; Torappu.Battle.Projectile/Behaviour.get_traceTarget
0x180e379c0: 488d8f70010000 lea rcx, [rdi + 0x170]
0x180e379c7: 48898770010000 mov qword ptr [rdi + 0x170], rax
0x180e379ce: 488bd0 mov rdx, rax
0x180e379d1: e8cae566ff call 0x1804a5fa0
0x180e379d6: 33d2 xor edx, edx
0x180e379d8: 488bcf mov rcx, rdi
0x180e379db: e87028b3ff call 0x18096a250 ; Torappu.Battle.Projectile/Behaviour.get_projectile
0x180e379e0: 488b0d1969ef07 mov rcx, qword ptr [rip + 0x7ef6919]
0x180e379e7: 488bf0 mov rsi, rax
0x180e379ea: f30f10b7ec000000 movss xmm6, dword ptr [rdi + 0xec]
0x180e379f2: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e379f9: 7505 jne 0x180e37a00
0x180e379fb: e800ed66ff call 0x1804a6700
0x180e37a00: 33d2 xor edx, edx
0x180e37a02: 0f28c6 movaps xmm0, xmm6
0x180e37a05: e82647c205 call 0x186a5c130 ; Torappu.FP.op_Implicit
0x180e37a0a: 4885f6 test rsi, rsi
0x180e37a0d: 0f84d4020000 je 0x180e37ce7
0x180e37a13: 4533c9 xor r9d, r9d
0x180e37a16: 41b001 mov r8b, 1
0x180e37a19: 488bd0 mov rdx, rax
0x180e37a1c: 488bce mov rcx, rsi
0x180e37a1f: e86c49b3ff call 0x18096c390 ; Torappu.Battle.Projectile.EnsureLifeTime
0x180e37a24: 80bf6801000000 cmp byte ptr [rdi + 0x168], 0
0x180e37a2b: 7507 jne 0x180e37a34
0x180e37a2d: c6876901000001 mov byte ptr [rdi + 0x169], 1
0x180e37a34: c6876801000001 mov byte ptr [rdi + 0x168], 1
0x180e37a3b: eb0a jmp 0x180e37a47
0x180e37a3d: 33d2 xor edx, edx
0x180e37a3f: 488bcf mov rcx, rdi
0x180e37a42: e82920b3ff call 0x180969a70 ; Torappu.Battle.Projectile/Behaviour.Stop
0x180e37a47: 80bf6901000000 cmp byte ptr [rdi + 0x169], 0
0x180e37a4e: 0f8466020000 je 0x180e37cba
0x180e37a54: 488b0da568ef07 mov rcx, qword ptr [rip + 0x7ef68a5]
0x180e37a5b: f30f10b76c010000 movss xmm6, dword ptr [rdi + 0x16c]
0x180e37a63: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e37a6a: 7505 jne 0x180e37a71
0x180e37a6c: e88fec66ff call 0x1804a6700
0x180e37a71: 33d2 xor edx, edx
0x180e37a73: 488bcb mov rcx, rbx
0x180e37a76: e8c545c205 call 0x186a5c040 ; Torappu.FP.op_Explicit
0x180e37a7b: f30f58c6 addss xmm0, xmm6
0x180e37a7f: 0f2f87ec000000 comiss xmm0, dword ptr [rdi + 0xec]
0x180e37a86: f30f11876c010000 movss dword ptr [rdi + 0x16c], xmm0
0x180e37a8e: 723a jb 0x180e37aca
0x180e37a90: 80bf6a01000000 cmp byte ptr [rdi + 0x16a], 0
0x180e37a97: 7531 jne 0x180e37aca
0x180e37a99: 80bfc800000000 cmp byte ptr [rdi + 0xc8], 0
0x180e37aa0: 741e je 0x180e37ac0
0x180e37aa2: 80bfdd00000000 cmp byte ptr [rdi + 0xdd], 0
0x180e37aa9: 7515 jne 0x180e37ac0
0x180e37aab: 33d2 xor edx, edx
0x180e37aad: 66c787690100000001 mov word ptr [rdi + 0x169], 0x100
0x180e37ab6: 488bcf mov rcx, rdi
0x180e37ab9: e8328b0100 call 0x180e505f0 ; Torappu.Battle.Projectiles.ParacurveMovement.Comeback
0x180e37abe: eb0a jmp 0x180e37aca
0x180e37ac0: 33d2 xor edx, edx
0x180e37ac2: 488bcf mov rcx, rdi
0x180e37ac5: e8a61fb3ff call 0x180969a70 ; Torappu.Battle.Projectile/Behaviour.Stop
0x180e37aca: 803d33ab2b0800 cmp byte ptr [rip + 0x82bab33], 0
0x180e37ad1: 751f jne 0x180e37af2
0x180e37ad3: 488d0d6ee3e607 lea rcx, [rip + 0x7e6e36e]
0x180e37ada: e8e1e966ff call 0x1804a64c0
0x180e37adf: 488d0dd291e507 lea rcx, [rip + 0x7e591d2]
0x180e37ae6: e8d5e966ff call 0x1804a64c0
0x180e37aeb: c60512ab2b0801 mov byte ptr [rip + 0x82bab12], 1
0x180e37af2: 488b054fe3e607 mov rax, qword ptr [rip + 0x7e6e34f]
0x180e37af9: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180e37b00: 488b4920 mov rcx, qword ptr [rcx + 0x20]
0x180e37b04: 4885c9 test rcx, rcx
0x180e37b07: 0f85e1000000 jne 0x180e37bee
0x180e37b0d: 488b0da491e507 mov rcx, qword ptr [rip + 0x7e591a4]
0x180e37b14: 488b9f70010000 mov rbx, qword ptr [rdi + 0x170]
0x180e37b1b: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e37b22: 7505 jne 0x180e37b29
0x180e37b24: e8d7eb66ff call 0x1804a6700
0x180e37b29: 4533c0 xor r8d, r8d
0x180e37b2c: 33d2 xor edx, edx
0x180e37b2e: 488bcb mov rcx, rbx
0x180e37b31: e85afc0906 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x180e37b36: 84c0 test al, al
0x180e37b38: 7550 jne 0x180e37b8a
0x180e37b3a: 488b9f70010000 mov rbx, qword ptr [rdi + 0x170]
0x180e37b41: 4885db test rbx, rbx
0x180e37b44: 0f849d010000 je 0x180e37ce7
0x180e37b4a: 380520432f08 cmp byte ptr [rip + 0x82f4320], al
0x180e37b50: 7608 jbe 0x180e37b5a
0x180e37b52: 488b0b mov rcx, qword ptr [rbx]
0x180e37b55: e8669762ff call 0x1804612c0
0x180e37b5a: 488b13 mov rdx, qword ptr [rbx]
0x180e37b5d: 488bcb mov rcx, rbx
0x180e37b60: 488b82c0030000 mov rax, qword ptr [rdx + 0x3c0]
0x180e37b67: 488b92c8030000 mov rdx, qword ptr [rdx + 0x3c8]
0x180e37b6e: ffd0 call rax
0x180e37b70: 84c0 test al, al
0x180e37b72: 7416 je 0x180e37b8a
0x180e37b74: 488b8770010000 mov rax, qword ptr [rdi + 0x170]
0x180e37b7b: 4885c0 test rax, rax
0x180e37b7e: 0f8463010000 je 0x180e37ce7
0x180e37b84: 0fb65826 movzx ebx, byte ptr [rax + 0x26]
0x180e37b88: eb05 jmp 0x180e37b8f
0x180e37b8a: bb01000000 mov ebx, 1
0x180e37b8f: 488b0d2291e507 mov rcx, qword ptr [rip + 0x7e59122]
0x180e37b96: 488bb770010000 mov rsi, qword ptr [rdi + 0x170]
0x180e37b9d: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e37ba4: 7505 jne 0x180e37bab
0x180e37ba6: e855eb66ff call 0x1804a6700
0x180e37bab: 4533c0 xor r8d, r8d
0x180e37bae: 33d2 xor edx, edx
0x180e37bb0: 488bce mov rcx, rsi
0x180e37bb3: e8d8fb0906 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x180e37bb8: 84c0 test al, al
0x180e37bba: 740c je 0x180e37bc8
0x180e37bbc: b801000000 mov eax, 1
0x180e37bc1: 0bc3 or eax, ebx
0x180e37bc3: 0f95c0 setne al
0x180e37bc6: eb31 jmp 0x180e37bf9
0x180e37bc8: 488b9770010000 mov rdx, qword ptr [rdi + 0x170]
0x180e37bcf: 488d8ff8000000 lea rcx, [rdi + 0xf8]
0x180e37bd6: 4533c9 xor r9d, r9d
0x180e37bd9: 4533c0 xor r8d, r8d
0x180e37bdc: e80fffc5ff call 0x180a97af0 ; Torappu.Battle.TargetOptions.VerifyTarget
0x180e37be1: 0fb6c0 movzx eax, al
0x180e37be4: 83f001 xor eax, 1
0x180e37be7: 0bc3 or eax, ebx
0x180e37be9: 0f95c0 setne al
0x180e37bec: eb0b jmp 0x180e37bf9
0x180e37bee: 4533c0 xor r8d, r8d
0x180e37bf1: 488bd7 mov rdx, rdi
0x180e37bf4: e8873b5502 call 0x18338b780 ; XLua.DelegateBridge.__Gen_Delegate_Imp21
0x180e37bf9: 84c0 test al, al
0x180e37bfb: 7425 je 0x180e37c22
0x180e37bfd: 80bfc800000000 cmp byte ptr [rdi + 0xc8], 0
0x180e37c04: 741c je 0x180e37c22
0x180e37c06: 80bfdd00000000 cmp byte ptr [rdi + 0xdd], 0
0x180e37c0d: 7513 jne 0x180e37c22
0x180e37c0f: 33d2 xor edx, edx
0x180e37c11: 66c787690100000001 mov word ptr [rdi + 0x169], 0x100
0x180e37c1a: 488bcf mov rcx, rdi
0x180e37c1d: e8ce890100 call 0x180e505f0 ; Torappu.Battle.Projectiles.ParacurveMovement.Comeback
0x180e37c22: 488b0d8f90e507 mov rcx, qword ptr [rip + 0x7e5908f]
0x180e37c29: 488b9f70010000 mov rbx, qword ptr [rdi + 0x170]
0x180e37c30: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e37c37: 7505 jne 0x180e37c3e
0x180e37c39: e8c2ea66ff call 0x1804a6700
0x180e37c3e: 4533c0 xor r8d, r8d
0x180e37c41: 33d2 xor edx, edx
0x180e37c43: 488bcb mov rcx, rbx
0x180e37c46: e8e5fc0906 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180e37c4b: 84c0 test al, al
0x180e37c4d: 746b je 0x180e37cba
0x180e37c4f: 488b9770010000 mov rdx, qword ptr [rdi + 0x170]
0x180e37c56: 4885d2 test rdx, rdx
0x180e37c59: 0f8488000000 je 0x180e37ce7
0x180e37c5f: b95d000000 mov ecx, 0x5d
0x180e37c64: 41b801000000 mov r8d, 1
0x180e37c6a: e851d71cff call 0x1800053c0
0x180e37c6f: 33d2 xor edx, edx
0x180e37c71: 488bcf mov rcx, rdi
0x180e37c74: 488bf0 mov rsi, rax
0x180e37c77: e874600906 call 0x186ecdcf0 ; UnityEngine.Component.get_transform
0x180e37c7c: 488bd8 mov rbx, rax
0x180e37c7f: 4885f6 test rsi, rsi
0x180e37c82: 7463 je 0x180e37ce7
0x180e37c84: 4533c0 xor r8d, r8d
0x180e37c87: 488d4c2430 lea rcx, [rsp + 0x30]
0x180e37c8c: 488bd6 mov rdx, rsi
0x180e37c8f: e8ccf1b1ff call 0x180956e60 ; Torappu.Building.BP.BlueprintMode/<>c__DisplayClass38_0.<_TweenBPCamPosTo>b__0, Torappu.Battle.MountPoint.get_worldPosition, DG.Tweening.ShortcutExtensions/<>c__DisplayClass32_0.<D
0x180e37c94: 4885db test rbx, rbx
0x180e37c97: 744e je 0x180e37ce7
0x180e37c99: f20f1000 movsd xmm0, qword ptr [rax]
0x180e37c9d: 488d542420 lea rdx, [rsp + 0x20]
0x180e37ca2: 8b4008 mov eax, dword ptr [rax + 8]
0x180e37ca5: 4533c0 xor r8d, r8d
0x180e37ca8: 488bcb mov rcx, rbx
0x180e37cab: f20f11442420 movsd qword ptr [rsp + 0x20], xmm0
0x180e37cb1: 89442428 mov dword ptr [rsp + 0x28], eax
0x180e37cb5: e8361d0b06 call 0x186ee99f0 ; UnityEngine.Transform.set_position
0x180e37cba: 488b742460 mov rsi, qword ptr [rsp + 0x60]
0x180e37cbf: 0f28742440 movaps xmm6, xmmword ptr [rsp + 0x40]
; Continuation of Torappu.Battle.Projectiles.BrigidS2ParacurveMovement._DoCheckReachedUpdateState #89846; VA=0x180e37cc4
0x180e37cc4: 488b5c2468 mov rbx, qword ptr [rsp + 0x68]
0x180e37cc9: 4883c450 add rsp, 0x50
0x180e37ccd: 5f pop rdi
0x180e37cce: c3 ret
0x180e37ccf: 4533c9 xor r9d, r9d
0x180e37cd2: 4c8bc3 mov r8, rbx
0x180e37cd5: 488bd7 mov rdx, rdi
0x180e37cd8: 488b5c2468 mov rbx, qword ptr [rsp + 0x68]
0x180e37cdd: 4883c450 add rsp, 0x50
0x180e37ce1: 5f pop rdi
0x180e37ce2: e9d92f6e02 jmp 0x18351acc0 ; XLua.DelegateBridge.__Gen_Delegate_Imp474
; Continuation of Torappu.Battle.Projectiles.BrigidS2ParacurveMovement._DoCheckReachedUpdateState #89846; VA=0x180e37ce7
0x180e37ce7: e884e966ff call 0x1804a6670
0x180e37cec: cc int3
; Continuation of Torappu.Battle.Projectiles.BrigidS2ParacurveMovement._DoCheckReachedUpdateState #89846; VA=0x180e37ced
0x180e37ced: cc int3
0x180e37cee: cc int3
0x180e37cef: cc int3
