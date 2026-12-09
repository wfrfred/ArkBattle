; Torappu.Battle.Projectile.Init metadata=73383 VA=0x18096d7f0 token=0x6011ea8
0x18096d7f0: 48895c2420 mov qword ptr [rsp + 0x20], rbx
0x18096d7f5: 55 push rbp
0x18096d7f6: 57 push rdi
0x18096d7f7: 4154 push r12
0x18096d7f9: 4881ec80000000 sub rsp, 0x80
0x18096d800: 803d051c780800 cmp byte ptr [rip + 0x8781c05], 0
0x18096d807: 4d8be1 mov r12, r9
0x18096d80a: 498be8 mov rbp, r8
0x18096d80d: 488bda mov rbx, rdx
0x18096d810: 488bf9 mov rdi, rcx
0x18096d813: 0f85af000000 jne 0x18096d8c8
0x18096d819: 488d0d18063d08 lea rcx, [rip + 0x83d0618]
0x18096d820: e89b8cb3ff call 0x1804a64c0
0x18096d825: 488d0d145b4408 lea rcx, [rip + 0x8445b14]
0x18096d82c: e88f8cb3ff call 0x1804a64c0
0x18096d831: 488d0df82b3d08 lea rcx, [rip + 0x83d2bf8]
0x18096d838: e8838cb3ff call 0x1804a64c0
0x18096d83d: 488d0d5cd62e08 lea rcx, [rip + 0x82ed65c]
0x18096d844: e8778cb3ff call 0x1804a64c0
0x18096d849: 488d0df06e2e08 lea rcx, [rip + 0x82e6ef0]
0x18096d850: e86b8cb3ff call 0x1804a64c0
0x18096d855: 488d0d34712e08 lea rcx, [rip + 0x82e7134]
0x18096d85c: e85f8cb3ff call 0x1804a64c0
0x18096d861: 488d0d78d82e08 lea rcx, [rip + 0x82ed878]
0x18096d868: e8538cb3ff call 0x1804a64c0
0x18096d86d: 488d0d440d2f08 lea rcx, [rip + 0x82f0d44]
0x18096d874: e8478cb3ff call 0x1804a64c0
0x18096d879: 488d0dc8ce3b08 lea rcx, [rip + 0x83bcec8]
0x18096d880: e83b8cb3ff call 0x1804a64c0
0x18096d885: 488d0d9cdc3b08 lea rcx, [rip + 0x83bdc9c]
0x18096d88c: e82f8cb3ff call 0x1804a64c0
0x18096d891: 488d0d20343208 lea rcx, [rip + 0x8323420]
0x18096d898: e8238cb3ff call 0x1804a64c0
0x18096d89d: 488d0d947d3908 lea rcx, [rip + 0x8397d94]
0x18096d8a4: e8178cb3ff call 0x1804a64c0
0x18096d8a9: 488d0d083c4108 lea rcx, [rip + 0x8413c08]
0x18096d8b0: e80b8cb3ff call 0x1804a64c0
0x18096d8b5: 488d0d1c6e3f08 lea rcx, [rip + 0x83f6e1c]
0x18096d8bc: e8ff8bb3ff call 0x1804a64c0
0x18096d8c1: c605441b780801 mov byte ptr [rip + 0x8781b44], 1
0x18096d8c8: 488b05697d3908 mov rax, qword ptr [rip + 0x8397d69]
0x18096d8cf: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096d8d6: 488b8960010000 mov rcx, qword ptr [rcx + 0x160]
0x18096d8dd: 4885c9 test rcx, rcx
0x18096d8e0: 0f857d060000 jne 0x18096df63
; Continuation of Torappu.Battle.Projectile.Init #73383; VA=0x18096d8e6
0x18096d8e6: 4c89ac24a0000000 mov qword ptr [rsp + 0xa0], r13
0x18096d8ee: 4c89b424a8000000 mov qword ptr [rsp + 0xa8], r14
0x18096d8f6: 4c89bc24b0000000 mov qword ptr [rsp + 0xb0], r15
0x18096d8fe: 4533c0 xor r8d, r8d
0x18096d901: 488bd3 mov rdx, rbx
0x18096d904: 488bcf mov rcx, rdi
0x18096d907: e8045c0000 call 0x180973510 ; Torappu.Battle.Projectile.set_key
0x18096d90c: 4c8bac24d0000000 mov r13, qword ptr [rsp + 0xd0]
0x18096d914: 4533c0 xor r8d, r8d
0x18096d917: 498bd5 mov rdx, r13
0x18096d91a: 488bcf mov rcx, rdi
0x18096d91d: e8de5c0000 call 0x180973600 ; Torappu.Battle.Projectile.set_originalKey
0x18096d922: 4c8bb424c0000000 mov r14, qword ptr [rsp + 0xc0]
0x18096d92a: 4d85f6 test r14, r14
0x18096d92d: 0f848d060000 je 0x18096dfc0
0x18096d933: 33d2 xor edx, edx
0x18096d935: 498bce mov rcx, r14
0x18096d938: e89306caff call 0x18060dfd0 ; Torappu.Battle.Ability.get_owner
0x18096d93d: 4c8b05e4db3b08 mov r8, qword ptr [rip + 0x83bdbe4]
0x18096d944: 488d4c2460 lea rcx, [rsp + 0x60]
0x18096d949: 488bd0 mov rdx, rax
0x18096d94c: e83f0fea03 call 0x18480e890
0x18096d951: 0f10442460 movups xmm0, xmmword ptr [rsp + 0x60]
0x18096d956: 488d8f00010000 lea rcx, [rdi + 0x100]
0x18096d95d: 33d2 xor edx, edx
0x18096d95f: 0f118700010000 movups xmmword ptr [rdi + 0x100], xmm0
0x18096d966: e83586b3ff call 0x1804a5fa0
0x18096d96b: 33d2 xor edx, edx
0x18096d96d: 498bce mov rcx, r14
0x18096d970: e85b06caff call 0x18060dfd0 ; Torappu.Battle.Ability.get_owner
0x18096d975: 4885c0 test rax, rax
0x18096d978: 0f8442060000 je 0x18096dfc0
0x18096d97e: 33d2 xor edx, edx
0x18096d980: 488bc8 mov rcx, rax
0x18096d983: e828ceddff call 0x18074a7b0 ; Torappu.Battle.Entity.get_mapLayer
0x18096d988: 4533c0 xor r8d, r8d
0x18096d98b: 8bd0 mov edx, eax
0x18096d98d: 488bcf mov rcx, rdi
0x18096d990: e8eb5c0000 call 0x180973680 ; Torappu.Battle.Projectile.set_sourceMapLayer
0x18096d995: 488b1544d72e08 mov rdx, qword ptr [rip + 0x82ed744]
0x18096d99c: 488d8f00010000 lea rcx, [rdi + 0x100]
0x18096d9a3: e8b8cdb104 call 0x18548a760
0x18096d9a8: 84c0 test al, al
0x18096d9aa: 742d je 0x18096d9d9
0x18096d9ac: 488b15edd42e08 mov rdx, qword ptr [rip + 0x82ed4ed]
0x18096d9b3: 488d8f00010000 lea rcx, [rdi + 0x100]
0x18096d9ba: e861cbb104 call 0x18548a520
0x18096d9bf: 4885c0 test rax, rax
0x18096d9c2: 0f84f8050000 je 0x18096dfc0
0x18096d9c8: 33d2 xor edx, edx
0x18096d9ca: 488bc8 mov rcx, rax
0x18096d9cd: e85e2c1e00 call 0x180b50630 ; Torappu.Battle.VisualObject.get_mapPosition
0x18096d9d2: 4889442460 mov qword ptr [rsp + 0x60], rax
0x18096d9d7: eb3c jmp 0x18096da15
0x18096d9d9: 803d55f4770800 cmp byte ptr [rip + 0x877f455], 0
0x18096d9e0: 7513 jne 0x18096d9f5
0x18096d9e2: 488d0df7cd3a08 lea rcx, [rip + 0x83acdf7]
0x18096d9e9: e8d28ab3ff call 0x1804a64c0
0x18096d9ee: c60540f4770801 mov byte ptr [rip + 0x877f440], 1
0x18096d9f5: 488b05e4cd3a08 mov rax, qword ptr [rip + 0x83acde4]
0x18096d9fc: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096da03: f30f104904 movss xmm1, dword ptr [rcx + 4]
0x18096da08: f30f1001 movss xmm0, dword ptr [rcx]
0x18096da0c: 0f14c1 unpcklps xmm0, xmm1
0x18096da0f: f20f11442460 movsd qword ptr [rsp + 0x60], xmm0
0x18096da15: f30f10442460 movss xmm0, dword ptr [rsp + 0x60]
0x18096da1b: 488d4c2460 lea rcx, [rsp + 0x60]
0x18096da20: f30f104c2464 movss xmm1, dword ptr [rsp + 0x64]
0x18096da26: 498bd6 mov rdx, r14
0x18096da29: f30f118710010000 movss dword ptr [rdi + 0x110], xmm0
0x18096da31: f30f118f14010000 movss dword ptr [rdi + 0x114], xmm1
0x18096da39: 4c8b0508cd3b08 mov r8, qword ptr [rip + 0x83bcd08]
0x18096da40: e84b0eea03 call 0x18480e890
0x18096da45: 0f10442460 movups xmm0, xmmword ptr [rsp + 0x60]
0x18096da4a: 488d8f40010000 lea rcx, [rdi + 0x140]
0x18096da51: 33d2 xor edx, edx
0x18096da53: 0f118740010000 movups xmmword ptr [rdi + 0x140], xmm0
0x18096da5a: e84185b3ff call 0x1804a5fa0
0x18096da5f: 488b152a6f2e08 mov rdx, qword ptr [rip + 0x82e6f2a]
0x18096da66: 488d8f40010000 lea rcx, [rdi + 0x140]
0x18096da6d: e8eeccb104 call 0x18548a760
0x18096da72: 84c0 test al, al
0x18096da74: 7502 jne 0x18096da78
0x18096da76: eb26 jmp 0x18096da9e
0x18096da78: 488b15c16c2e08 mov rdx, qword ptr [rip + 0x82e6cc1]
0x18096da7f: 488d8f40010000 lea rcx, [rdi + 0x140]
0x18096da86: e895cab104 call 0x18548a520
0x18096da8b: 4885c0 test rax, rax
0x18096da8e: 0f842c050000 je 0x18096dfc0
0x18096da94: 33d2 xor edx, edx
0x18096da96: 488bc8 mov rcx, rax
0x18096da99: e862fcc9ff call 0x18060d700 ; Torappu.Battle.Ability.get_damageMissFlag
0x18096da9e: 4533c0 xor r8d, r8d
0x18096daa1: 0fb6d0 movzx edx, al
0x18096daa4: 488bcf mov rcx, rdi
0x18096daa7: e884590000 call 0x180973430 ; Torappu.Battle.Projectile.set_damageMissFlag
0x18096daac: 488b9424d8000000 mov rdx, qword ptr [rsp + 0xd8]
0x18096dab4: 488d8fe0000000 lea rcx, [rdi + 0xe0]
0x18096dabb: 8b8424c8000000 mov eax, dword ptr [rsp + 0xc8]
0x18096dac2: 488997e0000000 mov qword ptr [rdi + 0xe0], rdx
0x18096dac9: 8987d8000000 mov dword ptr [rdi + 0xd8], eax
0x18096dacf: e8cc84b3ff call 0x1804a5fa0
0x18096dad4: 488b4f68 mov rcx, qword ptr [rdi + 0x68]
0x18096dad8: 4885c9 test rcx, rcx
0x18096dadb: 0f84df040000 je 0x18096dfc0
0x18096dae1: 4533c9 xor r9d, r9d
0x18096dae4: 4c8bc7 mov r8, rdi
0x18096dae7: 498bd6 mov rdx, r14
0x18096daea: e81147ffff call 0x180962200 ; Torappu.Battle.Projectile/ActionController.Init
0x18096daef: 4885ed test rbp, rbp
0x18096daf2: 0f84c8040000 je 0x18096dfc0
0x18096daf8: 33d2 xor edx, edx
0x18096dafa: 488bcd mov rcx, rbp
0x18096dafd: e8fe7efdff call 0x180945a00
0x18096db02: 4889442460 mov qword ptr [rsp + 0x60], rax
0x18096db07: 33d2 xor edx, edx
0x18096db09: f30f10442460 movss xmm0, dword ptr [rsp + 0x60]
0x18096db0f: 488bcf mov rcx, rdi
0x18096db12: f30f104c2464 movss xmm1, dword ptr [rsp + 0x64]
0x18096db18: f30f118718010000 movss dword ptr [rdi + 0x118], xmm0
0x18096db20: f30f118f1c010000 movss dword ptr [rdi + 0x11c], xmm1
0x18096db28: e893540000 call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x18096db2d: 4885c0 test rax, rax
0x18096db30: 0f848a040000 je 0x18096dfc0
0x18096db36: 448b781c mov r15d, dword ptr [rax + 0x1c]
0x18096db3a: 33d2 xor edx, edx
0x18096db3c: 488bcf mov rcx, rdi
0x18096db3f: e87c540000 call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x18096db44: 4885c0 test rax, rax
0x18096db47: 0f8473040000 je 0x18096dfc0
0x18096db4d: 8b5820 mov ebx, dword ptr [rax + 0x20]
0x18096db50: 33d2 xor edx, edx
0x18096db52: 488bcd mov rcx, rbp
; Continuation of Torappu.Battle.Projectile.Init #73383; VA=0x18096db55
0x18096db55: 0f29742470 movaps xmmword ptr [rsp + 0x70], xmm6
0x18096db5a: e8a17efdff call 0x180945a00
0x18096db5f: 33d2 xor edx, edx
0x18096db61: 488bcd mov rcx, rbp
0x18096db64: 66480f6ef0 movq xmm6, rax
0x18096db69: e81242ffff call 0x180961d80
0x18096db6e: 66490f7ef1 movq r9, xmm6
0x18096db73: 48c744242800000000 mov qword ptr [rsp + 0x28], 0
0x18096db7c: 448bc3 mov r8d, ebx
0x18096db7f: f30f11442420 movss dword ptr [rsp + 0x20], xmm0
0x18096db85: 418bd7 mov edx, r15d
0x18096db88: 488bcf mov rcx, rdi
0x18096db8b: e84086d4ff call 0x1806b61d0 ; Torappu.Battle.BObject.Init
0x18096db90: 4c8b8c24e0000000 mov r9, qword ptr [rsp + 0xe0]
0x18096db98: 4c8bc5 mov r8, rbp
0x18096db9b: 498bd4 mov rdx, r12
0x18096db9e: 48c744242000000000 mov qword ptr [rsp + 0x20], 0
0x18096dba7: 488bcf mov rcx, rdi
0x18096dbaa: e871380000 call 0x180971420 ; Torappu.Battle.Projectile._InitInline
0x18096dbaf: 488b0d02394108 mov rcx, qword ptr [rip + 0x8413902]
0x18096dbb6: e8e541d004 call 0x185671da0
0x18096dbbb: 4c8be0 mov r12, rax
0x18096dbbe: 33d2 xor edx, edx
0x18096dbc0: 488b87f0000000 mov rax, qword ptr [rdi + 0xf0]
0x18096dbc7: 488bcf mov rcx, rdi
0x18096dbca: 4889442460 mov qword ptr [rsp + 0x60], rax
0x18096dbcf: e8ec530000 call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x18096dbd4: 488b0ddd303208 mov rcx, qword ptr [rip + 0x83230dd]
0x18096dbdb: 488bd8 mov rbx, rax
0x18096dbde: 0f28742470 movaps xmm6, xmmword ptr [rsp + 0x70]
0x18096dbe3: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096dbea: 7505 jne 0x18096dbf1
; Continuation of Torappu.Battle.Projectile.Init #73383; VA=0x18096dbec
0x18096dbec: e80f8bb3ff call 0x1804a6700
0x18096dbf1: 4533c0 xor r8d, r8d
0x18096dbf4: 33d2 xor edx, edx
0x18096dbf6: 488bcb mov rcx, rbx
0x18096dbf9: e8329d5606 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x18096dbfe: 84c0 test al, al
0x18096dc00: 7422 je 0x18096dc24
0x18096dc02: 33d2 xor edx, edx
0x18096dc04: 488bcf mov rcx, rdi
0x18096dc07: e8b4530000 call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x18096dc0c: 4885c0 test rax, rax
0x18096dc0f: 0f84ab030000 je 0x18096dfc0
0x18096dc15: 33d2 xor edx, edx
0x18096dc17: 488bc8 mov rcx, rax
0x18096dc1a: e821abddff call 0x180748740 ; Torappu.Battle.Entity.get_id
0x18096dc1f: 4c8bf8 mov r15, rax
0x18096dc22: eb11 jmp 0x18096dc35
0x18096dc24: 488b05ad6a3f08 mov rax, qword ptr [rip + 0x83f6aad]
0x18096dc2b: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096dc32: 4c8b39 mov r15, qword ptr [rcx]
0x18096dc35: 33d2 xor edx, edx
0x18096dc37: 488bcf mov rcx, rdi
0x18096dc3a: e881530000 call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x18096dc3f: 488b0d72303208 mov rcx, qword ptr [rip + 0x8323072]
0x18096dc46: 488bd8 mov rbx, rax
0x18096dc49: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096dc50: 7505 jne 0x18096dc57
0x18096dc52: e8a98ab3ff call 0x1804a6700
0x18096dc57: 488b15da013d08 mov rdx, qword ptr [rip + 0x83d01da]
0x18096dc5e: bd01000000 mov ebp, 1
0x18096dc63: 4885db test rbx, rbx
0x18096dc66: 7504 jne 0x18096dc6c
0x18096dc68: 33c9 xor ecx, ecx
0x18096dc6a: eb49 jmp 0x18096dcb5
0x18096dc6c: 803dfde17b0800 cmp byte ptr [rip + 0x87be1fd], 0
0x18096dc73: 4c8b03 mov r8, qword ptr [rbx]
0x18096dc76: 760e jbe 0x18096dc86
0x18096dc78: 498bc8 mov rcx, r8
0x18096dc7b: e8202dafff call 0x1804609a0
0x18096dc80: 33c9 xor ecx, ecx
0x18096dc82: 84c0 test al, al
0x18096dc84: eb2b jmp 0x18096dcb1
0x18096dc86: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x18096dc8d: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x18096dc94: 7215 jb 0x18096dcab
0x18096dc96: 0fb6c8 movzx ecx, al
0x18096dc99: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x18096dca0: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x18096dca5: 7504 jne 0x18096dcab
0x18096dca7: 8bc5 mov eax, ebp
0x18096dca9: eb02 jmp 0x18096dcad
0x18096dcab: 33c0 xor eax, eax
0x18096dcad: 33c9 xor ecx, ecx
0x18096dcaf: 85c0 test eax, eax
0x18096dcb1: 480f45cb cmovne rcx, rbx
0x18096dcb5: 4533c0 xor r8d, r8d
0x18096dcb8: 33d2 xor edx, edx
0x18096dcba: e8719c5606 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x18096dcbf: 84c0 test al, al
0x18096dcc1: 0f8444010000 je 0x18096de0b
0x18096dcc7: 803d1a17780800 cmp byte ptr [rip + 0x878171a], 0
0x18096dcce: 751f jne 0x18096dcef
0x18096dcd0: 488d0dc9d12e08 lea rcx, [rip + 0x82ed1c9]
0x18096dcd7: e8e487b3ff call 0x1804a64c0
0x18096dcdc: 488d0d55793908 lea rcx, [rip + 0x8397955]
0x18096dce3: e8d887b3ff call 0x1804a64c0
0x18096dce8: 40882df9167808 mov byte ptr [rip + 0x87816f9], bpl
0x18096dcef: 488b0542793908 mov rax, qword ptr [rip + 0x8397942]
0x18096dcf6: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096dcfd: 488b4940 mov rcx, qword ptr [rcx + 0x40]
0x18096dd01: 4885c9 test rcx, rcx
0x18096dd04: 7515 jne 0x18096dd1b
0x18096dd06: 488b1593d12e08 mov rdx, qword ptr [rip + 0x82ed193]
0x18096dd0d: 488d8f00010000 lea rcx, [rdi + 0x100]
0x18096dd14: e807c8b104 call 0x18548a520
0x18096dd19: eb0b jmp 0x18096dd26
0x18096dd1b: 4533c0 xor r8d, r8d
0x18096dd1e: 488bd7 mov rdx, rdi
0x18096dd21: e8da1ea702 call 0x1833dfc00 ; XLua.DelegateBridge.__Gen_Delegate_Imp2748
0x18096dd26: 488b150b013d08 mov rdx, qword ptr [rip + 0x83d010b]
0x18096dd2d: 488bd8 mov rbx, rax
0x18096dd30: 4885c0 test rax, rax
0x18096dd33: 0f8487020000 je 0x18096dfc0
0x18096dd39: 440fb60d2fe17b08 movzx r9d, byte ptr [rip + 0x87be12f]
0x18096dd41: 4c8b00 mov r8, qword ptr [rax]
0x18096dd44: 4584c9 test r9b, r9b
0x18096dd47: 741d je 0x18096dd66
0x18096dd49: 498bc8 mov rcx, r8
0x18096dd4c: e84f2cafff call 0x1804609a0
0x18096dd51: 488b15e0003d08 mov rdx, qword ptr [rip + 0x83d00e0]
0x18096dd58: 33c9 xor ecx, ecx
0x18096dd5a: 440fb60d0ee17b08 movzx r9d, byte ptr [rip + 0x87be10e]
0x18096dd62: 84c0 test al, al
0x18096dd64: eb2b jmp 0x18096dd91
0x18096dd66: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x18096dd6d: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x18096dd74: 7215 jb 0x18096dd8b
0x18096dd76: 0fb6c8 movzx ecx, al
0x18096dd79: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x18096dd80: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x18096dd85: 7504 jne 0x18096dd8b
0x18096dd87: 8bc5 mov eax, ebp
0x18096dd89: eb02 jmp 0x18096dd8d
0x18096dd8b: 33c0 xor eax, eax
0x18096dd8d: 33c9 xor ecx, ecx
0x18096dd8f: 85c0 test eax, eax
0x18096dd91: 480f45cb cmovne rcx, rbx
0x18096dd95: 4885c9 test rcx, rcx
0x18096dd98: 0f8422020000 je 0x18096dfc0
0x18096dd9e: 4c8b03 mov r8, qword ptr [rbx]
0x18096dda1: 4584c9 test r9b, r9b
0x18096dda4: 740e je 0x18096ddb4
0x18096dda6: 498bc8 mov rcx, r8
0x18096dda9: e8f22bafff call 0x1804609a0
0x18096ddae: 33c9 xor ecx, ecx
0x18096ddb0: 84c0 test al, al
0x18096ddb2: eb27 jmp 0x18096dddb
0x18096ddb4: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x18096ddbb: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x18096ddc2: 7211 jb 0x18096ddd5
0x18096ddc4: 0fb6c8 movzx ecx, al
0x18096ddc7: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x18096ddce: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x18096ddd3: 7402 je 0x18096ddd7
0x18096ddd5: 33ed xor ebp, ebp
0x18096ddd7: 33c9 xor ecx, ecx
0x18096ddd9: 85ed test ebp, ebp
0x18096dddb: 480f45cb cmovne rcx, rbx
0x18096dddf: 33d2 xor edx, edx
0x18096dde1: e85af21d00 call 0x180b4d040 ; Torappu.Battle.Unit.get_currentModeIndex
0x18096dde6: 488b0d53554408 mov rcx, qword ptr [rip + 0x8445553]
0x18096dded: 8bd8 mov ebx, eax
0x18096ddef: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096ddf6: 7505 jne 0x18096ddfd
0x18096ddf8: e80389b3ff call 0x1804a6700
0x18096ddfd: 33d2 xor edx, edx
0x18096ddff: 8bcb mov ecx, ebx
0x18096de01: e8aa4b1106 call 0x186a829b0 ; Torappu.HGString.Int2Str
0x18096de06: 488bd8 mov rbx, rax
0x18096de09: eb11 jmp 0x18096de1c
0x18096de0b: 488b05c6683f08 mov rax, qword ptr [rip + 0x83f68c6]
0x18096de12: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096de19: 488b19 mov rbx, qword ptr [rcx]
0x18096de1c: 488b0d952e3208 mov rcx, qword ptr [rip + 0x8322e95]
0x18096de23: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096de2a: 7505 jne 0x18096de31
0x18096de2c: e8cf88b3ff call 0x1804a6700
0x18096de31: 4533c0 xor r8d, r8d
0x18096de34: 33d2 xor edx, edx
0x18096de36: 498bce mov rcx, r14
0x18096de39: e8f29a5606 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x18096de3e: 84c0 test al, al
0x18096de40: 740c je 0x18096de4e
0x18096de42: 33d2 xor edx, edx
0x18096de44: 498bce mov rcx, r14
0x18096de47: e894f9c9ff call 0x18060d7e0 ; Torappu.Battle.Ability.get_extraDataId
0x18096de4c: eb11 jmp 0x18096de5f
0x18096de4e: 488b0583683f08 mov rax, qword ptr [rip + 0x83f6883]
0x18096de55: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096de5c: 488b01 mov rax, qword ptr [rcx]
0x18096de5f: 4d85e4 test r12, r12
0x18096de62: 0f8458010000 je 0x18096dfc0
0x18096de68: 488b542460 mov rdx, qword ptr [rsp + 0x60]
0x18096de6d: 4d8bcf mov r9, r15
0x18096de70: 48c744243800000000 mov qword ptr [rsp + 0x38], 0
0x18096de79: 41b802000000 mov r8d, 2
0x18096de7f: 4889442430 mov qword ptr [rsp + 0x30], rax
0x18096de84: 498bcc mov rcx, r12
0x18096de87: 4c896c2428 mov qword ptr [rsp + 0x28], r13
0x18096de8c: 48895c2420 mov qword ptr [rsp + 0x20], rbx
0x18096de91: e82a602000 call 0x180b73ec0 ; Torappu.Battle.ExtraBattleLogDB.FetchLoggerIds
0x18096de96: 80bf8c00000000 cmp byte ptr [rdi + 0x8c], 0
0x18096de9d: 0f8494000000 je 0x18096df37
0x18096dea3: 488b1536d22e08 mov rdx, qword ptr [rip + 0x82ed236]
0x18096deaa: 488d8f00010000 lea rcx, [rdi + 0x100]
0x18096deb1: e8aac8b104 call 0x18548a760
0x18096deb6: 84c0 test al, al
0x18096deb8: 747d je 0x18096df37
0x18096deba: 33d2 xor edx, edx
0x18096debc: 488bcf mov rcx, rdi
0x18096debf: e8fc500000 call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x18096dec4: 488bd8 mov rbx, rax
0x18096dec7: 4885c0 test rax, rax
0x18096deca: 0f84f0000000 je 0x18096dfc0
0x18096ded0: 803d99df7b0800 cmp byte ptr [rip + 0x87bdf99], 0
0x18096ded7: 7608 jbe 0x18096dee1
0x18096ded9: 488b08 mov rcx, qword ptr [rax]
0x18096dedc: e8df33afff call 0x1804612c0
0x18096dee1: 488b13 mov rdx, qword ptr [rbx]
0x18096dee4: 488bcb mov rcx, rbx
0x18096dee7: 4c8b82a0040000 mov r8, qword ptr [rdx + 0x4a0]
0x18096deee: 488b92a8040000 mov rdx, qword ptr [rdx + 0x4a8]
0x18096def5: 41ffd0 call r8
0x18096def8: 4c8b05b9062f08 mov r8, qword ptr [rip + 0x82f06b9]
0x18096deff: 488d4c2460 lea rcx, [rsp + 0x60]
0x18096df04: 488bd7 mov rdx, rdi
0x18096df07: 488bd8 mov rbx, rax
0x18096df0a: e8c1c9b104 call 0x18548a8d0
0x18096df0f: 4885db test rbx, rbx
0x18096df12: 0f84a8000000 je 0x18096dfc0
0x18096df18: 0f28442460 movaps xmm0, xmmword ptr [rsp + 0x60]
0x18096df1d: 488d542460 lea rdx, [rsp + 0x60]
0x18096df22: 4c8b0507253d08 mov r8, qword ptr [rip + 0x83d2507]
0x18096df29: 488bcb mov rcx, rbx
0x18096df2c: 660f7f442460 movdqa xmmword ptr [rsp + 0x60], xmm0
0x18096df32: e829aabcff call 0x180538960
0x18096df37: 4c8bbc24b0000000 mov r15, qword ptr [rsp + 0xb0]
0x18096df3f: 4c8bac24a0000000 mov r13, qword ptr [rsp + 0xa0]
0x18096df47: 4c8bb424a8000000 mov r14, qword ptr [rsp + 0xa8]
; Continuation of Torappu.Battle.Projectile.Init #73383; VA=0x18096df4f
0x18096df4f: 488b9c24b8000000 mov rbx, qword ptr [rsp + 0xb8]
0x18096df57: 4881c480000000 add rsp, 0x80
0x18096df5e: 415c pop r12
0x18096df60: 5f pop rdi
0x18096df61: 5d pop rbp
0x18096df62: c3 ret
0x18096df63: 488b8424e0000000 mov rax, qword ptr [rsp + 0xe0]
0x18096df6b: 4c8bcd mov r9, rbp
0x18096df6e: 48c744245000000000 mov qword ptr [rsp + 0x50], 0
0x18096df77: 4c8bc3 mov r8, rbx
0x18096df7a: 4889442448 mov qword ptr [rsp + 0x48], rax
0x18096df7f: 488bd7 mov rdx, rdi
0x18096df82: 488b8424d8000000 mov rax, qword ptr [rsp + 0xd8]
0x18096df8a: 4889442440 mov qword ptr [rsp + 0x40], rax
0x18096df8f: 488b8424d0000000 mov rax, qword ptr [rsp + 0xd0]
0x18096df97: 4889442438 mov qword ptr [rsp + 0x38], rax
0x18096df9c: 8b8424c8000000 mov eax, dword ptr [rsp + 0xc8]
0x18096dfa3: 89442430 mov dword ptr [rsp + 0x30], eax
0x18096dfa7: 488b8424c0000000 mov rax, qword ptr [rsp + 0xc0]
0x18096dfaf: 4889442428 mov qword ptr [rsp + 0x28], rax
0x18096dfb4: 4c89642420 mov qword ptr [rsp + 0x20], r12
0x18096dfb9: e8628caf02 call 0x183466c20 ; XLua.DelegateBridge.__Gen_Delegate_Imp3612
0x18096dfbe: eb8f jmp 0x18096df4f
; Continuation of Torappu.Battle.Projectile.Init #73383; VA=0x18096dfc0
0x18096dfc0: e8ab86b3ff call 0x1804a6670
0x18096dfc5: cc int3
; Continuation of Torappu.Battle.Projectile.Init #73383; VA=0x18096dfc6
0x18096dfc6: cc int3
0x18096dfc7: cc int3
0x18096dfc8: cc int3
0x18096dfc9: cc int3
0x18096dfca: cc int3
0x18096dfcb: cc int3
0x18096dfcc: cc int3
0x18096dfcd: cc int3
0x18096dfce: cc int3
0x18096dfcf: cc int3
