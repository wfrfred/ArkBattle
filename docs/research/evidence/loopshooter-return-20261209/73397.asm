; Torappu.Battle.Projectile.OnTick metadata=73397 VA=0x18096f170 token=0x6011eb6
0x18096f170: 4056 push rsi
0x18096f172: 57 push rdi
0x18096f173: 4883ec38 sub rsp, 0x38
0x18096f177: 803d9c02780800 cmp byte ptr [rip + 0x878029c], 0
0x18096f17e: 488bfa mov rdi, rdx
0x18096f181: 488bf1 mov rsi, rcx
0x18096f184: 7537 jne 0x18096f1bd
0x18096f186: 488d0d73703608 lea rcx, [rip + 0x8367073]
0x18096f18d: e82e73b3ff call 0x1804a64c0
0x18096f192: 488d0d67f13b08 lea rcx, [rip + 0x83bf167]
0x18096f199: e82273b3ff call 0x1804a64c0
0x18096f19e: 488d0d131b3208 lea rcx, [rip + 0x8321b13]
0x18096f1a5: e81673b3ff call 0x1804a64c0
0x18096f1aa: 488d0d87643908 lea rcx, [rip + 0x8396487]
0x18096f1b1: e80a73b3ff call 0x1804a64c0
0x18096f1b6: c6055d02780801 mov byte ptr [rip + 0x878025d], 1
0x18096f1bd: 488b1574643908 mov rdx, qword ptr [rip + 0x8396474]
0x18096f1c4: 488b82b8000000 mov rax, qword ptr [rdx + 0xb8]
0x18096f1cb: 488b88d0010000 mov rcx, qword ptr [rax + 0x1d0]
0x18096f1d2: 4885c9 test rcx, rcx
0x18096f1d5: 0f85ce030000 jne 0x18096f5a9
0x18096f1db: 388eac000000 cmp byte ptr [rsi + 0xac], cl
0x18096f1e1: 0f85c8020000 jne 0x18096f4af
0x18096f1e7: 380d59027808 cmp byte ptr [rip + 0x8780259], cl
0x18096f1ed: 7532 jne 0x18096f221
0x18096f1ef: 488d0d0af13b08 lea rcx, [rip + 0x83bf10a]
0x18096f1f6: e8c572b3ff call 0x1804a64c0
0x18096f1fb: 488d0db61a3208 lea rcx, [rip + 0x8321ab6]
0x18096f202: e8b972b3ff call 0x1804a64c0
0x18096f207: 488d0d2a643908 lea rcx, [rip + 0x839642a]
0x18096f20e: e8ad72b3ff call 0x1804a64c0
0x18096f213: 488b151e643908 mov rdx, qword ptr [rip + 0x839641e]
0x18096f21a: c6052502780801 mov byte ptr [rip + 0x8780225], 1
0x18096f221: 488b82b8000000 mov rax, qword ptr [rdx + 0xb8]
; Continuation of Torappu.Battle.Projectile.OnTick #73397; VA=0x18096f228
0x18096f228: 48895c2450 mov qword ptr [rsp + 0x50], rbx
0x18096f22d: 48896c2458 mov qword ptr [rsp + 0x58], rbp
0x18096f232: 4c89742460 mov qword ptr [rsp + 0x60], r14
0x18096f237: 488b8830030000 mov rcx, qword ptr [rax + 0x330]
0x18096f23e: 4c897c2430 mov qword ptr [rsp + 0x30], r15
0x18096f243: 4885c9 test rcx, rcx
0x18096f246: 0f858f000000 jne 0x18096f2db
0x18096f24c: 488b0d651a3208 mov rcx, qword ptr [rip + 0x8321a65]
0x18096f253: 488b9ef8000000 mov rbx, qword ptr [rsi + 0xf8]
0x18096f25a: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096f261: 7505 jne 0x18096f268
0x18096f263: e89874b3ff call 0x1804a6700
0x18096f268: 4533c0 xor r8d, r8d
0x18096f26b: 33d2 xor edx, edx
0x18096f26d: 488bcb mov rcx, rbx
0x18096f270: e81b855606 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x18096f275: 84c0 test al, al
0x18096f277: 7429 je 0x18096f2a2
0x18096f279: 488b0d80f03b08 mov rcx, qword ptr [rip + 0x83bf080]
0x18096f280: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096f287: 7505 jne 0x18096f28e
0x18096f289: e87274b3ff call 0x1804a6700
0x18096f28e: 488b056bf03b08 mov rax, qword ptr [rip + 0x83bf06b]
0x18096f295: 488b98b8000000 mov rbx, qword ptr [rax + 0xb8]
0x18096f29c: 488b5b20 mov rbx, qword ptr [rbx + 0x20]
0x18096f2a0: eb47 jmp 0x18096f2e9
0x18096f2a2: 488b9ef8000000 mov rbx, qword ptr [rsi + 0xf8]
0x18096f2a9: 4885db test rbx, rbx
0x18096f2ac: 0f840b030000 je 0x18096f5bd
0x18096f2b2: 803db7cb7b0800 cmp byte ptr [rip + 0x87bcbb7], 0
0x18096f2b9: 7608 jbe 0x18096f2c3
0x18096f2bb: 488b0b mov rcx, qword ptr [rbx]
0x18096f2be: e8fd1fafff call 0x1804612c0
0x18096f2c3: 488b13 mov rdx, qword ptr [rbx]
0x18096f2c6: 488bcb mov rcx, rbx
0x18096f2c9: 488b8220020000 mov rax, qword ptr [rdx + 0x220]
0x18096f2d0: 488b9228020000 mov rdx, qword ptr [rdx + 0x228]
0x18096f2d7: ffd0 call rax
0x18096f2d9: eb0b jmp 0x18096f2e6
0x18096f2db: 4533c0 xor r8d, r8d
0x18096f2de: 488bd6 mov rdx, rsi
0x18096f2e1: e84af1a602 call 0x1833de430 ; XLua.DelegateBridge.__Gen_Delegate_Imp2737
0x18096f2e6: 488bd8 mov rbx, rax
0x18096f2e9: 488b0d10f03b08 mov rcx, qword ptr [rip + 0x83bf010]
0x18096f2f0: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096f2f7: 7505 jne 0x18096f2fe
0x18096f2f9: e80274b3ff call 0x1804a6700
0x18096f2fe: 4533c0 xor r8d, r8d
0x18096f301: 488bd7 mov rdx, rdi
0x18096f304: 488bcb mov rcx, rbx
0x18096f307: e8c4ab0e06 call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x18096f30c: 803dd000780800 cmp byte ptr [rip + 0x87800d0], 0
0x18096f313: 488bd8 mov rbx, rax
0x18096f316: 7513 jne 0x18096f32b
0x18096f318: 488d0d19633908 lea rcx, [rip + 0x8396319]
0x18096f31f: e89c71b3ff call 0x1804a64c0
0x18096f324: c605b800780801 mov byte ptr [rip + 0x87800b8], 1
0x18096f32b: 488b0506633908 mov rax, qword ptr [rip + 0x8396306]
0x18096f332: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096f339: 488b4918 mov rcx, qword ptr [rcx + 0x18]
0x18096f33d: 4885c9 test rcx, rcx
0x18096f340: 7509 jne 0x18096f34b
0x18096f342: 488b8670010000 mov rax, qword ptr [rsi + 0x170]
0x18096f349: eb0b jmp 0x18096f356
0x18096f34b: 4533c0 xor r8d, r8d
0x18096f34e: 488bd6 mov rdx, rsi
0x18096f351: e8daf0a602 call 0x1833de430 ; XLua.DelegateBridge.__Gen_Delegate_Imp2737
0x18096f356: 4533c0 xor r8d, r8d
0x18096f359: 488bd3 mov rdx, rbx
0x18096f35c: 488bc8 mov rcx, rax
0x18096f35f: e8ec1ff603 call 0x1848d1350 ; Torappu.FP.op_Addition, Torappu.FP.FastAdd, UnityEngine.Timeline.DiscreteTime.op_Addition
0x18096f364: 4533c0 xor r8d, r8d
0x18096f367: 488bd0 mov rdx, rax
0x18096f36a: 488bce mov rcx, rsi
0x18096f36d: e84e400000 call 0x1809733c0 ; Torappu.Battle.Projectile.set_currentTime
0x18096f372: 803d6a00780800 cmp byte ptr [rip + 0x878006a], 0
0x18096f379: 7513 jne 0x18096f38e
0x18096f37b: 488d0db6623908 lea rcx, [rip + 0x83962b6]
0x18096f382: e83971b3ff call 0x1804a64c0
0x18096f387: c6055500780801 mov byte ptr [rip + 0x8780055], 1
0x18096f38e: 488b05a3623908 mov rax, qword ptr [rip + 0x83962a3]
0x18096f395: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18096f39c: 488b4918 mov rcx, qword ptr [rcx + 0x18]
0x18096f3a0: 4885c9 test rcx, rcx
0x18096f3a3: 7509 jne 0x18096f3ae
0x18096f3a5: 488b8670010000 mov rax, qword ptr [rsi + 0x170]
0x18096f3ac: eb0b jmp 0x18096f3b9
0x18096f3ae: 4533c0 xor r8d, r8d
0x18096f3b1: 488bd6 mov rdx, rsi
0x18096f3b4: e877f0a602 call 0x1833de430 ; XLua.DelegateBridge.__Gen_Delegate_Imp2737
0x18096f3b9: 488b96a0000000 mov rdx, qword ptr [rsi + 0xa0]
0x18096f3c0: 4533c0 xor r8d, r8d
0x18096f3c3: 488bc8 mov rcx, rax
0x18096f3c6: e855588c05 call 0x186234c20 ; Torappu.FP.op_GreaterThanOrEqual, System.TimeSpan.op_GreaterThanOrEqual, UnityEngine.Timeline.DiscreteTime.op_GreaterThanOrEqual
0x18096f3cb: 84c0 test al, al
0x18096f3cd: 744b je 0x18096f41a
0x18096f3cf: 488b0de2183208 mov rcx, qword ptr [rip + 0x83218e2]
0x18096f3d6: 488b9ef8000000 mov rbx, qword ptr [rsi + 0xf8]
0x18096f3dd: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096f3e4: 7505 jne 0x18096f3eb
0x18096f3e6: e81573b3ff call 0x1804a6700
0x18096f3eb: 4533c0 xor r8d, r8d
0x18096f3ee: 33d2 xor edx, edx
0x18096f3f0: 488bcb mov rcx, rbx
0x18096f3f3: e898835606 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x18096f3f8: 84c0 test al, al
0x18096f3fa: 756a jne 0x18096f466
0x18096f3fc: 488b96f8000000 mov rdx, qword ptr [rsi + 0xf8]
0x18096f403: 4885d2 test rdx, rdx
0x18096f406: 0f84b1010000 je 0x18096f5bd
0x18096f40c: b911000000 mov ecx, 0x11
0x18096f411: e8fa6169ff call 0x180005610
0x18096f416: 84c0 test al, al
0x18096f418: 744c je 0x18096f466
0x18096f41a: 803d4fca7b0800 cmp byte ptr [rip + 0x87bca4f], 0
0x18096f421: 7608 jbe 0x18096f42b
0x18096f423: 488b0e mov rcx, qword ptr [rsi]
0x18096f426: e8951eafff call 0x1804612c0
0x18096f42b: 488b16 mov rdx, qword ptr [rsi]
0x18096f42e: 488bce mov rcx, rsi
0x18096f431: 488b82f0030000 mov rax, qword ptr [rdx + 0x3f0]
0x18096f438: 488b92f8030000 mov rdx, qword ptr [rdx + 0x3f8]
0x18096f43f: ffd0 call rax
0x18096f441: 84c0 test al, al
0x18096f443: 7471 je 0x18096f4b6
0x18096f445: 0f108600010000 movups xmm0, xmmword ptr [rsi + 0x100]
0x18096f44c: 488b15ad6d3608 mov rdx, qword ptr [rip + 0x8366dad]
0x18096f453: 488d4c2420 lea rcx, [rsp + 0x20]
0x18096f458: 0f29442420 movaps xmmword ptr [rsp + 0x20], xmm0
0x18096f45d: e8eeb1dd03 call 0x18474a650
0x18096f462: 84c0 test al, al
0x18096f464: 7550 jne 0x18096f4b6
0x18096f466: 803d03ca7b0800 cmp byte ptr [rip + 0x87bca03], 0
0x18096f46d: 7608 jbe 0x18096f477
0x18096f46f: 488b0e mov rcx, qword ptr [rsi]
0x18096f472: e8491eafff call 0x1804612c0
0x18096f477: 488b16 mov rdx, qword ptr [rsi]
0x18096f47a: 488bce mov rcx, rsi
0x18096f47d: 488b8230040000 mov rax, qword ptr [rdx + 0x430]
0x18096f484: 488b9238040000 mov rdx, qword ptr [rdx + 0x438]
0x18096f48b: ffd0 call rax
0x18096f48d: 84c0 test al, al
0x18096f48f: 7425 je 0x18096f4b6
0x18096f491: 33d2 xor edx, edx
0x18096f493: 488bce mov rcx, rsi
0x18096f496: e835110000 call 0x1809705d0 ; Torappu.Battle.Projectile.StopMe
0x18096f49b: 4c8b742460 mov r14, qword ptr [rsp + 0x60]
0x18096f4a0: 488b6c2458 mov rbp, qword ptr [rsp + 0x58]
0x18096f4a5: 488b5c2450 mov rbx, qword ptr [rsp + 0x50]
0x18096f4aa: 4c8b7c2430 mov r15, qword ptr [rsp + 0x30]
; Continuation of Torappu.Battle.Projectile.OnTick #73397; VA=0x18096f4af
0x18096f4af: 4883c438 add rsp, 0x38
0x18096f4b3: 5f pop rdi
0x18096f4b4: 5e pop rsi
0x18096f4b5: c3 ret
; Continuation of Torappu.Battle.Projectile.OnTick #73397; VA=0x18096f4b6
0x18096f4b6: 488b8650010000 mov rax, qword ptr [rsi + 0x150]
0x18096f4bd: 33ed xor ebp, ebp
0x18096f4bf: 8bcd mov ecx, ebp
0x18096f4c1: 4885c0 test rax, rax
0x18096f4c4: 0f84f3000000 je 0x18096f5bd
0x18096f4ca: 41bf20000000 mov r15d, 0x20
0x18096f4d0: 3b4818 cmp ecx, dword ptr [rax + 0x18]
0x18096f4d3: 7dc6 jge 0x18096f49b
0x18096f4d5: 488b8650010000 mov rax, qword ptr [rsi + 0x150]
0x18096f4dc: 4885c0 test rax, rax
0x18096f4df: 0f84d8000000 je 0x18096f5bd
0x18096f4e5: 3b6818 cmp ebp, dword ptr [rax + 0x18]
0x18096f4e8: 0f83d5000000 jae 0x18096f5c3
0x18096f4ee: 498b1c07 mov rbx, qword ptr [r15 + rax]
0x18096f4f2: 4885db test rbx, rbx
0x18096f4f5: 0f84c2000000 je 0x18096f5bd
0x18096f4fb: 803d6ec97b0800 cmp byte ptr [rip + 0x87bc96e], 0
0x18096f502: 7608 jbe 0x18096f50c
0x18096f504: 488b0b mov rcx, qword ptr [rbx]
0x18096f507: e8b41dafff call 0x1804612c0
0x18096f50c: 488b13 mov rdx, qword ptr [rbx]
0x18096f50f: 488bcb mov rcx, rbx
0x18096f512: 488b8220020000 mov rax, qword ptr [rdx + 0x220]
0x18096f519: 488b9228020000 mov rdx, qword ptr [rdx + 0x228]
0x18096f520: ffd0 call rax
0x18096f522: 488b0dd7ed3b08 mov rcx, qword ptr [rip + 0x83bedd7]
0x18096f529: 488bd8 mov rbx, rax
0x18096f52c: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18096f533: 7505 jne 0x18096f53a
0x18096f535: e8c671b3ff call 0x1804a6700
0x18096f53a: 4533c0 xor r8d, r8d
0x18096f53d: 488bd7 mov rdx, rdi
0x18096f540: 488bcb mov rcx, rbx
0x18096f543: e888a90e06 call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x18096f548: 4c8bb650010000 mov r14, qword ptr [rsi + 0x150]
0x18096f54f: 488bd8 mov rbx, rax
0x18096f552: 4d85f6 test r14, r14
0x18096f555: 7466 je 0x18096f5bd
0x18096f557: 413b6e18 cmp ebp, dword ptr [r14 + 0x18]
0x18096f55b: 7366 jae 0x18096f5c3
0x18096f55d: 4f8b3437 mov r14, qword ptr [r15 + r14]
0x18096f561: 4d85f6 test r14, r14
0x18096f564: 7457 je 0x18096f5bd
0x18096f566: 803d03c97b0800 cmp byte ptr [rip + 0x87bc903], 0
0x18096f56d: 7608 jbe 0x18096f577
0x18096f56f: 498b0e mov rcx, qword ptr [r14]
0x18096f572: e8491dafff call 0x1804612c0
0x18096f577: 4d8b06 mov r8, qword ptr [r14]
0x18096f57a: 488bd3 mov rdx, rbx
0x18096f57d: 498bce mov rcx, r14
0x18096f580: 498b8090010000 mov rax, qword ptr [r8 + 0x190]
0x18096f587: 4d8b8098010000 mov r8, qword ptr [r8 + 0x198]
0x18096f58e: ffd0 call rax
0x18096f590: 488b8650010000 mov rax, qword ptr [rsi + 0x150]
0x18096f597: ffc5 inc ebp
0x18096f599: 4983c708 add r15, 8
0x18096f59d: 8bcd mov ecx, ebp
0x18096f59f: 4885c0 test rax, rax
0x18096f5a2: 7419 je 0x18096f5bd
0x18096f5a4: e927ffffff jmp 0x18096f4d0
; Continuation of Torappu.Battle.Projectile.OnTick #73397; VA=0x18096f5a9
0x18096f5a9: 4533c9 xor r9d, r9d
0x18096f5ac: 4c8bc7 mov r8, rdi
0x18096f5af: 488bd6 mov rdx, rsi
0x18096f5b2: 4883c438 add rsp, 0x38
0x18096f5b6: 5f pop rdi
0x18096f5b7: 5e pop rsi
0x18096f5b8: e903b7ba02 jmp 0x18351acc0 ; XLua.DelegateBridge.__Gen_Delegate_Imp474
; Continuation of Torappu.Battle.Projectile.OnTick #73397; VA=0x18096f5bd
0x18096f5bd: e8ae70b3ff call 0x1804a6670
0x18096f5c2: cc int3
0x18096f5c3: e89870b3ff call 0x1804a6660
0x18096f5c8: cc int3
; Continuation of Torappu.Battle.Projectile.OnTick #73397; VA=0x18096f5c9
0x18096f5c9: cc int3
0x18096f5ca: cc int3
0x18096f5cb: cc int3
0x18096f5cc: cc int3
0x18096f5cd: cc int3
0x18096f5ce: cc int3
0x18096f5cf: cc int3
