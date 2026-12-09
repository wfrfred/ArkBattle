; Torappu.Battle.Projectile.OnProjectileStop metadata=73416 VA=0x18096edd0 token=0x6011ec9
0x18096edd0: 4053 push rbx
0x18096edd2: 4883ec60 sub rsp, 0x60
0x18096edd6: 803d4e06780800 cmp byte ptr [rip + 0x878064e], 0
0x18096eddd: 488bd9 mov rbx, rcx
0x18096ede0: 752b jne 0x18096ee0d
0x18096ede2: 488d0ddf4c3008 lea rcx, [rip + 0x8304cdf]
0x18096ede9: e8d276b3ff call 0x1804a64c0
0x18096edee: 488d0d43683908 lea rcx, [rip + 0x8396843]
0x18096edf5: e8c676b3ff call 0x1804a64c0
0x18096edfa: 488d0d8f7f4208 lea rcx, [rip + 0x8427f8f]
0x18096ee01: e8ba76b3ff call 0x1804a64c0
0x18096ee06: c6051e06780801 mov byte ptr [rip + 0x878061e], 1
0x18096ee0d: 488b0524683908 mov rax, qword ptr [rip + 0x8396824]
0x18096ee14: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096ee1b: 488b8958020000 mov rcx, qword ptr [rcx + 0x258]
0x18096ee22: 4885c9 test rcx, rcx
0x18096ee25: 0f85a8020000 jne 0x18096f0d3
0x18096ee2b: 388bad000000 cmp byte ptr [rbx + 0xad], cl
0x18096ee31: 7569 jne 0x18096ee9c
0x18096ee33: 380d37d07b08 cmp byte ptr [rip + 0x87bd037], cl
0x18096ee39: 7608 jbe 0x18096ee43
0x18096ee3b: 488b0b mov rcx, qword ptr [rbx]
0x18096ee3e: e87d24afff call 0x1804612c0
0x18096ee43: 488b13 mov rdx, qword ptr [rbx]
0x18096ee46: 488bcb mov rcx, rbx
0x18096ee49: 488b8200040000 mov rax, qword ptr [rdx + 0x400]
0x18096ee50: 488b9208040000 mov rdx, qword ptr [rdx + 0x408]
0x18096ee57: ffd0 call rax
0x18096ee59: 84c0 test al, al
0x18096ee5b: 740a je 0x18096ee67
0x18096ee5d: 33d2 xor edx, edx
0x18096ee5f: 488bcb mov rcx, rbx
0x18096ee62: e859210000 call 0x180970fc0 ; Torappu.Battle.Projectile._DealHitTraceTarget
0x18096ee67: 803d02d07b0800 cmp byte ptr [rip + 0x87bd002], 0
0x18096ee6e: 7608 jbe 0x18096ee78
0x18096ee70: 488b0b mov rcx, qword ptr [rbx]
0x18096ee73: e84824afff call 0x1804612c0
0x18096ee78: 488b13 mov rdx, qword ptr [rbx]
0x18096ee7b: 488bcb mov rcx, rbx
0x18096ee7e: 488b8220040000 mov rax, qword ptr [rdx + 0x420]
0x18096ee85: 488b9228040000 mov rdx, qword ptr [rdx + 0x428]
0x18096ee8c: ffd0 call rax
0x18096ee8e: 84c0 test al, al
0x18096ee90: 740a je 0x18096ee9c
0x18096ee92: 33d2 xor edx, edx
0x18096ee94: 488bcb mov rcx, rbx
0x18096ee97: e814feffff call 0x18096ecb0 ; Torappu.Battle.Projectile.OnProjectileReached
0x18096ee9c: 488b4b68 mov rcx, qword ptr [rbx + 0x68]
; Continuation of Torappu.Battle.Projectile.OnProjectileStop #73416; VA=0x18096eea0
0x18096eea0: 4889742470 mov qword ptr [rsp + 0x70], rsi
0x18096eea5: 48897c2478 mov qword ptr [rsp + 0x78], rdi
0x18096eeaa: 4c89b42488000000 mov qword ptr [rsp + 0x88], r14
0x18096eeb2: 4885c9 test rcx, rcx
0x18096eeb5: 0f8428020000 je 0x18096f0e3
0x18096eebb: 33d2 xor edx, edx
0x18096eebd: e8de37ffff call 0x1809626a0 ; Torappu.Battle.Projectile/ActionController.OnProjectileStop
0x18096eec2: 488b8350010000 mov rax, qword ptr [rbx + 0x150]
0x18096eec9: 33c9 xor ecx, ecx
0x18096eecb: 33f6 xor esi, esi
0x18096eecd: 4885c0 test rax, rax
0x18096eed0: 0f840d020000 je 0x18096f0e3
0x18096eed6: 41be20000000 mov r14d, 0x20
0x18096eedc: 0f1f4000 nop dword ptr [rax]
0x18096eee0: 3b4818 cmp ecx, dword ptr [rax + 0x18]
0x18096eee3: 7d67 jge 0x18096ef4c
0x18096eee5: 488b8350010000 mov rax, qword ptr [rbx + 0x150]
0x18096eeec: 4885c0 test rax, rax
0x18096eeef: 0f84ee010000 je 0x18096f0e3
0x18096eef5: 3b7018 cmp esi, dword ptr [rax + 0x18]
0x18096eef8: 0f83eb010000 jae 0x18096f0e9
0x18096eefe: 498b3c06 mov rdi, qword ptr [r14 + rax]
0x18096ef02: 4885ff test rdi, rdi
0x18096ef05: 0f84d8010000 je 0x18096f0e3
0x18096ef0b: 803d5ecf7b0800 cmp byte ptr [rip + 0x87bcf5e], 0
0x18096ef12: 7608 jbe 0x18096ef1c
0x18096ef14: 488b0f mov rcx, qword ptr [rdi]
0x18096ef17: e8a423afff call 0x1804612c0
0x18096ef1c: 488b17 mov rdx, qword ptr [rdi]
0x18096ef1f: 488bcf mov rcx, rdi
0x18096ef22: 488b82b0010000 mov rax, qword ptr [rdx + 0x1b0]
0x18096ef29: 488b92b8010000 mov rdx, qword ptr [rdx + 0x1b8]
0x18096ef30: ffd0 call rax
0x18096ef32: 488b8350010000 mov rax, qword ptr [rbx + 0x150]
0x18096ef39: ffc6 inc esi
0x18096ef3b: 4983c608 add r14, 8
0x18096ef3f: 8bce mov ecx, esi
0x18096ef41: 4885c0 test rax, rax
0x18096ef44: 0f8499010000 je 0x18096f0e3
0x18096ef4a: eb94 jmp 0x18096eee0
0x18096ef4c: 488bb3d0000000 mov rsi, qword ptr [rbx + 0xd0]
0x18096ef53: 4885f6 test rsi, rsi
0x18096ef56: 7475 je 0x18096efcd
0x18096ef58: 803d2405780800 cmp byte ptr [rip + 0x8780524], 0
0x18096ef5f: 751f jne 0x18096ef80
0x18096ef61: 488d0db0d63a08 lea rcx, [rip + 0x83ad6b0]
0x18096ef68: e85375b3ff call 0x1804a64c0
0x18096ef6d: 488d0df4d83a08 lea rcx, [rip + 0x83ad8f4]
0x18096ef74: e84775b3ff call 0x1804a64c0
0x18096ef79: c6050305780801 mov byte ptr [rip + 0x8780503], 1
0x18096ef80: 48837e1000 cmp qword ptr [rsi + 0x10], 0
0x18096ef85: 7446 je 0x18096efcd
0x18096ef87: 488b4610 mov rax, qword ptr [rsi + 0x10]
0x18096ef8b: 8b7818 mov edi, dword ptr [rax + 0x18]
0x18096ef8e: 83ef01 sub edi, 1
0x18096ef91: 783a js 0x18096efcd
0x18096ef93: 488b5610 mov rdx, qword ptr [rsi + 0x10]
0x18096ef97: 4885d2 test rdx, rdx
0x18096ef9a: 0f8443010000 je 0x18096f0e3
0x18096efa0: 4c8b0dc1d83a08 mov r9, qword ptr [rip + 0x83ad8c1]
0x18096efa7: 488d4c2440 lea rcx, [rsp + 0x40]
0x18096efac: 448bc7 mov r8d, edi
0x18096efaf: e88cbf4504 call 0x184dcaf40
0x18096efb4: 807c245800 cmp byte ptr [rsp + 0x58], 0
0x18096efb9: 740d je 0x18096efc8
0x18096efbb: 4533c0 xor r8d, r8d
0x18096efbe: 8bd7 mov edx, edi
0x18096efc0: 488bce mov rcx, rsi
0x18096efc3: e8d8bdffff call 0x18096ada0 ; Torappu.Battle.Projectile/ExtraFollowEffectManager.FinishAt
0x18096efc8: 83ef01 sub edi, 1
0x18096efcb: 79c6 jns 0x18096ef93
0x18096efcd: 33d2 xor edx, edx
0x18096efcf: 488bcb mov rcx, rbx
0x18096efd2: e849caffff call 0x18096ba20 ; Torappu.Battle.Projectile.ClearMainEffectIfNot
0x18096efd7: 83bbd800000002 cmp dword ptr [rbx + 0xd8], 2
0x18096efde: 0f84d7000000 je 0x18096f0bb
0x18096efe4: 33d2 xor edx, edx
0x18096efe6: 488bcb mov rcx, rbx
0x18096efe9: e842340000 call 0x180972430 ; Torappu.Battle.Projectile.get_audioSignalKey
0x18096efee: 4533c0 xor r8d, r8d
0x18096eff1: 488d4c2430 lea rcx, [rsp + 0x30]
0x18096eff6: 488bd3 mov rdx, rbx
0x18096eff9: 488bf8 mov rdi, rax
0x18096effc: e83f171e00 call 0x180b50740 ; Torappu.Battle.VisualObject.get_worldPosition
0x18096f001: 803de003780800 cmp byte ptr [rip + 0x87803e0], 0
0x18096f008: f20f1000 movsd xmm0, qword ptr [rax]
0x18096f00c: 8b7008 mov esi, dword ptr [rax + 8]
0x18096f00f: f20f11842480000000 movsd qword ptr [rsp + 0x80], xmm0
0x18096f018: 751f jne 0x18096f039
0x18096f01a: 488d0d7fbe2e08 lea rcx, [rip + 0x82ebe7f]
0x18096f021: e89a74b3ff call 0x1804a64c0
0x18096f026: 488d0d0b663908 lea rcx, [rip + 0x839660b]
0x18096f02d: e88e74b3ff call 0x1804a64c0
0x18096f032: c605af03780801 mov byte ptr [rip + 0x87803af], 1
0x18096f039: 488b05f8653908 mov rax, qword ptr [rip + 0x83965f8]
0x18096f040: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096f047: 488b4940 mov rcx, qword ptr [rcx + 0x40]
0x18096f04b: 4885c9 test rcx, rcx
0x18096f04e: 7515 jne 0x18096f065
0x18096f050: 488b1549be2e08 mov rdx, qword ptr [rip + 0x82ebe49]
0x18096f057: 488d8b00010000 lea rcx, [rbx + 0x100]
0x18096f05e: e8bdb4b104 call 0x18548a520
0x18096f063: eb0b jmp 0x18096f070
0x18096f065: 4533c0 xor r8d, r8d
0x18096f068: 488bd3 mov rdx, rbx
0x18096f06b: e8900ba702 call 0x1833dfc00 ; XLua.DelegateBridge.__Gen_Delegate_Imp2748
0x18096f070: 488b0d514a3008 mov rcx, qword ptr [rip + 0x8304a51]
0x18096f077: 488bd8 mov rbx, rax
0x18096f07a: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096f081: 7505 jne 0x18096f088
0x18096f083: e87876b3ff call 0x1804a6700
0x18096f088: f20f10842480000000 movsd xmm0, qword ptr [rsp + 0x80]
0x18096f091: 4c8d442430 lea r8, [rsp + 0x30]
0x18096f096: 488b0df37c4208 mov rcx, qword ptr [rip + 0x8427cf3]
0x18096f09d: 4c8bcb mov r9, rbx
0x18096f0a0: 488bd7 mov rdx, rdi
0x18096f0a3: f20f11442430 movsd qword ptr [rsp + 0x30], xmm0
0x18096f0a9: 89742438 mov dword ptr [rsp + 0x38], esi
0x18096f0ad: 48c744242000000000 mov qword ptr [rsp + 0x20], 0
0x18096f0b6: e81554cfff call 0x1806644d0 ; Torappu.Battle.BattleController.PlayAudioAtPos
0x18096f0bb: 488b7c2478 mov rdi, qword ptr [rsp + 0x78]
0x18096f0c0: 488b742470 mov rsi, qword ptr [rsp + 0x70]
0x18096f0c5: 4c8bb42488000000 mov r14, qword ptr [rsp + 0x88]
; Continuation of Torappu.Battle.Projectile.OnProjectileStop #73416; VA=0x18096f0cd
0x18096f0cd: 4883c460 add rsp, 0x60
0x18096f0d1: 5b pop rbx
0x18096f0d2: c3 ret
0x18096f0d3: 4533c0 xor r8d, r8d
0x18096f0d6: 488bd3 mov rdx, rbx
0x18096f0d9: 4883c460 add rsp, 0x60
0x18096f0dd: 5b pop rbx
0x18096f0de: e98d84a702 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
; Continuation of Torappu.Battle.Projectile.OnProjectileStop #73416; VA=0x18096f0e3
0x18096f0e3: e88875b3ff call 0x1804a6670
0x18096f0e8: cc int3
0x18096f0e9: e87275b3ff call 0x1804a6660
0x18096f0ee: cc int3
; Continuation of Torappu.Battle.Projectile.OnProjectileStop #73416; VA=0x18096f0ef
0x18096f0ef: cc int3
