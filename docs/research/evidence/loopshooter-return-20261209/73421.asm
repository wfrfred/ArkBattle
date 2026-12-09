; Torappu.Battle.Projectile.DealProjectileReached metadata=73421 VA=0x18096c0f0 token=0x6011ece
0x18096c0f0: 4053 push rbx
0x18096c0f2: 4883ec40 sub rsp, 0x40
0x18096c0f6: 803d3333780800 cmp byte ptr [rip + 0x8783333], 0
0x18096c0fd: 488bd9 mov rbx, rcx
0x18096c100: 752b jne 0x18096c12d
0x18096c102: 488d0dbf793008 lea rcx, [rip + 0x83079bf]
0x18096c109: e8b2a3b3ff call 0x1804a64c0
0x18096c10e: 488d0d23953908 lea rcx, [rip + 0x8399523]
0x18096c115: e8a6a3b3ff call 0x1804a64c0
0x18096c11a: 488d0d1faa4208 lea rcx, [rip + 0x842aa1f]
0x18096c121: e89aa3b3ff call 0x1804a64c0
0x18096c126: c6050333780801 mov byte ptr [rip + 0x8783303], 1
0x18096c12d: 488b0504953908 mov rax, qword ptr [rip + 0x8399504]
0x18096c134: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096c13b: 488b8980020000 mov rcx, qword ptr [rcx + 0x280]
0x18096c142: 4885c9 test rcx, rcx
0x18096c145: 0f8529020000 jne 0x18096c374
; Continuation of Torappu.Battle.Projectile.DealProjectileReached #73421; VA=0x18096c14b
0x18096c14b: 48897c2458 mov qword ptr [rsp + 0x58], rdi
0x18096c150: 4889742450 mov qword ptr [rsp + 0x50], rsi
0x18096c155: 4c89742468 mov qword ptr [rsp + 0x68], r14
0x18096c15a: 488b7b68 mov rdi, qword ptr [rbx + 0x68]
0x18096c15e: 4885ff test rdi, rdi
0x18096c161: 0f841d020000 je 0x18096c384
0x18096c167: 4533c9 xor r9d, r9d
0x18096c16a: 4533c0 xor r8d, r8d
0x18096c16d: ba01000000 mov edx, 1
0x18096c172: 488bcf mov rcx, rdi
0x18096c175: e8f67bffff call 0x180963d70 ; Torappu.Battle.Projectile/ActionController._RunActions
0x18096c17a: 488b4f58 mov rcx, qword ptr [rdi + 0x58]
0x18096c17e: 4885c9 test rcx, rcx
0x18096c181: 0f84fd010000 je 0x18096c384
0x18096c187: 33d2 xor edx, edx
0x18096c189: e862710000 call 0x1809732f0 ; Torappu.Battle.Projectile.get_traceTarget
0x18096c18e: 4533c0 xor r8d, r8d
0x18096c191: 488bd0 mov rdx, rax
0x18096c194: 488bcf mov rcx, rdi
0x18096c197: e8c474ffff call 0x180963660 ; Torappu.Battle.Projectile/ActionController._AttachExtraBuffWhenReached
0x18096c19c: 488b8350010000 mov rax, qword ptr [rbx + 0x150]
0x18096c1a3: 33c9 xor ecx, ecx
0x18096c1a5: 33f6 xor esi, esi
0x18096c1a7: 4885c0 test rax, rax
0x18096c1aa: 0f84d4010000 je 0x18096c384
0x18096c1b0: 41be20000000 mov r14d, 0x20
0x18096c1b6: 3b4818 cmp ecx, dword ptr [rax + 0x18]
0x18096c1b9: 7d67 jge 0x18096c222
0x18096c1bb: 488b8350010000 mov rax, qword ptr [rbx + 0x150]
0x18096c1c2: 4885c0 test rax, rax
0x18096c1c5: 0f84b9010000 je 0x18096c384
0x18096c1cb: 3b7018 cmp esi, dword ptr [rax + 0x18]
0x18096c1ce: 0f83b6010000 jae 0x18096c38a
0x18096c1d4: 498b3c06 mov rdi, qword ptr [r14 + rax]
0x18096c1d8: 4885ff test rdi, rdi
0x18096c1db: 0f84a3010000 je 0x18096c384
0x18096c1e1: 803d88fc7b0800 cmp byte ptr [rip + 0x87bfc88], 0
0x18096c1e8: 7608 jbe 0x18096c1f2
0x18096c1ea: 488b0f mov rcx, qword ptr [rdi]
0x18096c1ed: e8ce50afff call 0x1804612c0
0x18096c1f2: 488b17 mov rdx, qword ptr [rdi]
0x18096c1f5: 488bcf mov rcx, rdi
0x18096c1f8: 488b82d0010000 mov rax, qword ptr [rdx + 0x1d0]
0x18096c1ff: 488b92d8010000 mov rdx, qword ptr [rdx + 0x1d8]
0x18096c206: ffd0 call rax
0x18096c208: 488b8350010000 mov rax, qword ptr [rbx + 0x150]
0x18096c20f: ffc6 inc esi
0x18096c211: 4983c608 add r14, 8
0x18096c215: 8bce mov ecx, esi
0x18096c217: 4885c0 test rax, rax
0x18096c21a: 0f8464010000 je 0x18096c384
0x18096c220: eb94 jmp 0x18096c1b6
0x18096c222: 803d47fc7b0800 cmp byte ptr [rip + 0x87bfc47], 0
0x18096c229: 7608 jbe 0x18096c233
0x18096c22b: 488b0b mov rcx, qword ptr [rbx]
0x18096c22e: e88d50afff call 0x1804612c0
0x18096c233: 488b13 mov rdx, qword ptr [rbx]
0x18096c236: 488bcb mov rcx, rbx
0x18096c239: 488b8200040000 mov rax, qword ptr [rdx + 0x400]
0x18096c240: 488b9208040000 mov rdx, qword ptr [rdx + 0x408]
0x18096c247: ffd0 call rax
0x18096c249: 84c0 test al, al
0x18096c24b: 752a jne 0x18096c277
0x18096c24d: 38051dfc7b08 cmp byte ptr [rip + 0x87bfc1d], al
0x18096c253: 7608 jbe 0x18096c25d
0x18096c255: 488b0b mov rcx, qword ptr [rbx]
0x18096c258: e86350afff call 0x1804612c0
0x18096c25d: 488b13 mov rdx, qword ptr [rbx]
0x18096c260: 488bcb mov rcx, rbx
0x18096c263: 488b8210040000 mov rax, qword ptr [rdx + 0x410]
0x18096c26a: 488b9218040000 mov rdx, qword ptr [rdx + 0x418]
0x18096c271: ffd0 call rax
0x18096c273: 84c0 test al, al
0x18096c275: 740a je 0x18096c281
0x18096c277: 33d2 xor edx, edx
0x18096c279: 488bcb mov rcx, rbx
0x18096c27c: e83f4d0000 call 0x180970fc0 ; Torappu.Battle.Projectile._DealHitTraceTarget
0x18096c281: 83bbd800000002 cmp dword ptr [rbx + 0xd8], 2
0x18096c288: 0f84d1000000 je 0x18096c35f
0x18096c28e: 33d2 xor edx, edx
0x18096c290: 488bcb mov rcx, rbx
0x18096c293: e898610000 call 0x180972430 ; Torappu.Battle.Projectile.get_audioSignalKey
0x18096c298: 4533c0 xor r8d, r8d
0x18096c29b: 488d4c2430 lea rcx, [rsp + 0x30]
0x18096c2a0: 488bd3 mov rdx, rbx
0x18096c2a3: 488bf8 mov rdi, rax
0x18096c2a6: e895441e00 call 0x180b50740 ; Torappu.Battle.VisualObject.get_worldPosition
0x18096c2ab: 803d3631780800 cmp byte ptr [rip + 0x8783136], 0
0x18096c2b2: f20f1000 movsd xmm0, qword ptr [rax]
0x18096c2b6: 8b7008 mov esi, dword ptr [rax + 8]
0x18096c2b9: f20f11442460 movsd qword ptr [rsp + 0x60], xmm0
0x18096c2bf: 751f jne 0x18096c2e0
0x18096c2c1: 488d0dd8eb2e08 lea rcx, [rip + 0x82eebd8]
0x18096c2c8: e8f3a1b3ff call 0x1804a64c0
0x18096c2cd: 488d0d64933908 lea rcx, [rip + 0x8399364]
0x18096c2d4: e8e7a1b3ff call 0x1804a64c0
0x18096c2d9: c6050831780801 mov byte ptr [rip + 0x8783108], 1
0x18096c2e0: 488b0551933908 mov rax, qword ptr [rip + 0x8399351]
0x18096c2e7: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096c2ee: 488b4940 mov rcx, qword ptr [rcx + 0x40]
0x18096c2f2: 4885c9 test rcx, rcx
0x18096c2f5: 7515 jne 0x18096c30c
0x18096c2f7: 488b15a2eb2e08 mov rdx, qword ptr [rip + 0x82eeba2]
0x18096c2fe: 488d8b00010000 lea rcx, [rbx + 0x100]
0x18096c305: e816e2b104 call 0x18548a520
0x18096c30a: eb0b jmp 0x18096c317
0x18096c30c: 4533c0 xor r8d, r8d
0x18096c30f: 488bd3 mov rdx, rbx
0x18096c312: e8e938a702 call 0x1833dfc00 ; XLua.DelegateBridge.__Gen_Delegate_Imp2748
0x18096c317: 488b0daa773008 mov rcx, qword ptr [rip + 0x83077aa]
0x18096c31e: 488bd8 mov rbx, rax
0x18096c321: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096c328: 7505 jne 0x18096c32f
0x18096c32a: e8d1a3b3ff call 0x1804a6700
0x18096c32f: f20f10442460 movsd xmm0, qword ptr [rsp + 0x60]
0x18096c335: 4c8d442430 lea r8, [rsp + 0x30]
0x18096c33a: 488b0dffa74208 mov rcx, qword ptr [rip + 0x842a7ff]
0x18096c341: 4c8bcb mov r9, rbx
0x18096c344: 488bd7 mov rdx, rdi
0x18096c347: f20f11442430 movsd qword ptr [rsp + 0x30], xmm0
0x18096c34d: 89742438 mov dword ptr [rsp + 0x38], esi
0x18096c351: 48c744242000000000 mov qword ptr [rsp + 0x20], 0
0x18096c35a: e87181cfff call 0x1806644d0 ; Torappu.Battle.BattleController.PlayAudioAtPos
0x18096c35f: 488b742450 mov rsi, qword ptr [rsp + 0x50]
0x18096c364: 4c8b742468 mov r14, qword ptr [rsp + 0x68]
0x18096c369: 488b7c2458 mov rdi, qword ptr [rsp + 0x58]
; Continuation of Torappu.Battle.Projectile.DealProjectileReached #73421; VA=0x18096c36e
0x18096c36e: 4883c440 add rsp, 0x40
0x18096c372: 5b pop rbx
0x18096c373: c3 ret
0x18096c374: 4533c0 xor r8d, r8d
0x18096c377: 488bd3 mov rdx, rbx
0x18096c37a: 4883c440 add rsp, 0x40
0x18096c37e: 5b pop rbx
0x18096c37f: e9ecb1a702 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
; Continuation of Torappu.Battle.Projectile.DealProjectileReached #73421; VA=0x18096c384
0x18096c384: e8e7a2b3ff call 0x1804a6670
0x18096c389: cc int3
0x18096c38a: e8d1a2b3ff call 0x1804a6660
0x18096c38f: cc int3
