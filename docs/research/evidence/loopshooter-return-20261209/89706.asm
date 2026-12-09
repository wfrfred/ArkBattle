; Torappu.Battle.Projectiles.AdvancedMovement.Comeback metadata=89706 VA=0x180e17190 token=0x6015e6b
0x180e17190: 48897c2420 mov qword ptr [rsp + 0x20], rdi
0x180e17195: 55 push rbp
0x180e17196: 488d6c24c0 lea rbp, [rsp - 0x40]
0x180e1719b: 4881ec40010000 sub rsp, 0x140
0x180e171a2: 803d00b42d0800 cmp byte ptr [rip + 0x82db400], 0
0x180e171a9: 488bf9 mov rdi, rcx
0x180e171ac: 7543 jne 0x180e171f1
0x180e171ae: 488d0d1ba8eb07 lea rcx, [rip + 0x7eba81b]
0x180e171b5: e806f368ff call 0x1804a64c0
0x180e171ba: 488d0d3f71f107 lea rcx, [rip + 0x7f1713f]
0x180e171c1: e8faf268ff call 0x1804a64c0
0x180e171c6: 488d0de3faf307 lea rcx, [rip + 0x7f3fae3]
0x180e171cd: e8eef268ff call 0x1804a64c0
0x180e171d2: 488d0ddf9ae707 lea rcx, [rip + 0x7e79adf]
0x180e171d9: e8e2f268ff call 0x1804a64c0
0x180e171de: 488d0d2359ec07 lea rcx, [rip + 0x7ec5923]
0x180e171e5: e8d6f268ff call 0x1804a64c0
0x180e171ea: c605b8b32d0801 mov byte ptr [rip + 0x82db3b8], 1
0x180e171f1: 488b05d8a7eb07 mov rax, qword ptr [rip + 0x7eba7d8]
0x180e171f8: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180e171ff: 488b8920010000 mov rcx, qword ptr [rcx + 0x120]
0x180e17206: 4885c9 test rcx, rcx
0x180e17209: 0f853f050000 jne 0x180e1774e
; Continuation of Torappu.Battle.Projectiles.AdvancedMovement.Comeback #89706; VA=0x180e1720f
0x180e1720f: 48899c2450010000 mov qword ptr [rsp + 0x150], rbx
0x180e17217: 4889b42458010000 mov qword ptr [rsp + 0x158], rsi
0x180e1721f: 4c89b42460010000 mov qword ptr [rsp + 0x160], r14
0x180e17227: 0f29bc2420010000 movaps xmmword ptr [rsp + 0x120], xmm7
0x180e1722f: 440f29842410010000 movaps xmmword ptr [rsp + 0x110], xmm8
0x180e17238: 440f298c2400010000 movaps xmmword ptr [rsp + 0x100], xmm9
0x180e17241: 33d2 xor edx, edx
0x180e17243: 488bcf mov rcx, rdi
0x180e17246: e80530b5ff call 0x18096a250 ; Torappu.Battle.Projectile/Behaviour.get_projectile
0x180e1724b: 4885c0 test rax, rax
0x180e1724e: 0f8415050000 je 0x180e17769
0x180e17254: 4533c0 xor r8d, r8d
0x180e17257: 488d4c2440 lea rcx, [rsp + 0x40]
0x180e1725c: 488bd0 mov rdx, rax
0x180e1725f: e87c93d3ff call 0x180b505e0 ; Torappu.Battle.VisualObject.get_mapPositionV3
0x180e17264: 488b4f78 mov rcx, qword ptr [rdi + 0x78]
0x180e17268: f2440f1008 movsd xmm9, qword ptr [rax]
0x180e1726d: 448b7008 mov r14d, dword ptr [rax + 8]
0x180e17271: f2440f114c2430 movsd qword ptr [rsp + 0x30], xmm9
0x180e17278: 4885c9 test rcx, rcx
0x180e1727b: 0f84e8040000 je 0x180e17769
0x180e17281: 33d2 xor edx, edx
0x180e17283: e858fab3ff call 0x180956ce0 ; Torappu.Battle.MountPoint.get_isValid
0x180e17288: 84c0 test al, al
0x180e1728a: 7423 je 0x180e172af
0x180e1728c: 488b5778 mov rdx, qword ptr [rdi + 0x78]
0x180e17290: 4885d2 test rdx, rdx
0x180e17293: 0f84d0040000 je 0x180e17769
0x180e17299: 4533c0 xor r8d, r8d
0x180e1729c: 488d4c2478 lea rcx, [rsp + 0x78]
0x180e172a1: e87afab3ff call 0x180956d20 ; Torappu.Battle.MountPoint.get_mapPositionV3
0x180e172a6: f20f1038 movsd xmm7, qword ptr [rax]
0x180e172aa: 8b7008 mov esi, dword ptr [rax + 8]
0x180e172ad: eb08 jmp 0x180e172b7
0x180e172af: f20f107f54 movsd xmm7, qword ptr [rdi + 0x54]
0x180e172b4: 8b775c mov esi, dword ptr [rdi + 0x5c]
0x180e172b7: f20f117c2440 movsd qword ptr [rsp + 0x40], xmm7
0x180e172bd: 33d2 xor edx, edx
0x180e172bf: c6872001000001 mov byte ptr [rdi + 0x120], 1
0x180e172c6: 488bcf mov rcx, rdi
0x180e172c9: e8e22fb5ff call 0x18096a2b0 ; Torappu.Battle.Projectile/Behaviour.get_source
0x180e172ce: 488b0de399e707 mov rcx, qword ptr [rip + 0x7e799e3]
0x180e172d5: 488bd8 mov rbx, rax
0x180e172d8: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e172df: 7505 jne 0x180e172e6
0x180e172e1: e81af468ff call 0x1804a6700
0x180e172e6: 4533c0 xor r8d, r8d
0x180e172e9: 33d2 xor edx, edx
0x180e172eb: 488bcb mov rcx, rbx
0x180e172ee: e83d060c06 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180e172f3: 33d2 xor edx, edx
0x180e172f5: 488bcf mov rcx, rdi
0x180e172f8: 84c0 test al, al
0x180e172fa: 7507 jne 0x180e17303
0x180e172fc: e86f27b5ff call 0x180969a70 ; Torappu.Battle.Projectile/Behaviour.Stop
0x180e17301: eb28 jmp 0x180e1732b
0x180e17303: e8a82fb5ff call 0x18096a2b0 ; Torappu.Battle.Projectile/Behaviour.get_source
0x180e17308: 4885c0 test rax, rax
0x180e1730b: 0f8458040000 je 0x180e17769
0x180e17311: 33d2 xor edx, edx
0x180e17313: 488bc8 mov rcx, rax
0x180e17316: e8c50e93ff call 0x1807481e0 ; Torappu.Battle.Entity.get_hitMountPoint
0x180e1731b: 488d4f70 lea rcx, [rdi + 0x70]
0x180e1731f: 48894770 mov qword ptr [rdi + 0x70], rax
0x180e17323: 488bd0 mov rdx, rax
0x180e17326: e875ec68ff call 0x1804a5fa0
0x180e1732b: 803d62b22d0800 cmp byte ptr [rip + 0x82db262], 0
0x180e17332: 7513 jne 0x180e17347
0x180e17334: 488d0d95a6eb07 lea rcx, [rip + 0x7eba695]
0x180e1733b: e880f168ff call 0x1804a64c0
0x180e17340: c6054db22d0801 mov byte ptr [rip + 0x82db24d], 1
0x180e17347: 488b0582a6eb07 mov rax, qword ptr [rip + 0x7eba682]
0x180e1734e: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180e17355: 488b4978 mov rcx, qword ptr [rcx + 0x78]
0x180e17359: 4885c9 test rcx, rcx
0x180e1735c: 750b jne 0x180e17369
0x180e1735e: f3440f10876c010000 movss xmm8, dword ptr [rdi + 0x16c]
0x180e17367: eb0f jmp 0x180e17378
0x180e17369: 4533c0 xor r8d, r8d
0x180e1736c: 488bd7 mov rdx, rdi
0x180e1736f: e89c039002 call 0x183717710 ; XLua.DelegateBridge.__Gen_Delegate_Imp80
0x180e17374: 440f28c0 movaps xmm8, xmm0
0x180e17378: 33d2 xor edx, edx
0x180e1737a: 488bcf mov rcx, rdi
0x180e1737d: e8ce2eb5ff call 0x18096a250 ; Torappu.Battle.Projectile/Behaviour.get_projectile
0x180e17382: 4885c0 test rax, rax
0x180e17385: 0f84de030000 je 0x180e17769
0x180e1738b: 33d2 xor edx, edx
0x180e1738d: 488bc8 mov rcx, rax
0x180e17390: e8abb1b5ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180e17395: 4885c0 test rax, rax
0x180e17398: 0f84cb030000 je 0x180e17769
0x180e1739e: f30f1097d8000000 movss xmm2, dword ptr [rdi + 0xd8]
0x180e173a6: 4533c9 xor r9d, r9d
0x180e173a9: 488b155857ec07 mov rdx, qword ptr [rip + 0x7ec5758]
0x180e173b0: 488bc8 mov rcx, rax
; Continuation of Torappu.Battle.Projectiles.AdvancedMovement.Comeback #89706; VA=0x180e173b3
0x180e173b3: 0f29b42430010000 movaps xmmword ptr [rsp + 0x130], xmm6
0x180e173bb: 48c744242000000000 mov qword ptr [rsp + 0x20], 0
0x180e173c4: e897285601 call 0x182379c60 ; Torappu.Blackboard.GetFloatOrDefault
0x180e173c9: 803dc5b12d0800 cmp byte ptr [rip + 0x82db1c5], 0
0x180e173d0: 0f28f0 movaps xmm6, xmm0
0x180e173d3: f3410f59f0 mulss xmm6, xmm8
0x180e173d8: 7513 jne 0x180e173ed
0x180e173da: 488d0defa5eb07 lea rcx, [rip + 0x7eba5ef]
0x180e173e1: e8daf068ff call 0x1804a64c0
0x180e173e6: c605a8b12d0801 mov byte ptr [rip + 0x82db1a8], 1
0x180e173ed: 488b05dca5eb07 mov rax, qword ptr [rip + 0x7eba5dc]
0x180e173f4: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180e173fb: 488b8980000000 mov rcx, qword ptr [rcx + 0x80]
0x180e17402: 4885c9 test rcx, rcx
0x180e17405: 750a jne 0x180e17411
0x180e17407: f30f11b76c010000 movss dword ptr [rdi + 0x16c], xmm6
0x180e1740f: eb0e jmp 0x180e1741f
0x180e17411: 4533c9 xor r9d, r9d
0x180e17414: 0f28d6 movaps xmm2, xmm6
0x180e17417: 488bd7 mov rdx, rdi
0x180e1741a: e8f1f19002 call 0x183726610 ; XLua.DelegateBridge.__Gen_Delegate_Imp81
0x180e1741f: 488b4f78 mov rcx, qword ptr [rdi + 0x78]
0x180e17423: 0f28b42430010000 movaps xmm6, xmmword ptr [rsp + 0x130]
0x180e1742b: 4885c9 test rcx, rcx
0x180e1742e: 0f8435030000 je 0x180e17769
; Continuation of Torappu.Battle.Projectiles.AdvancedMovement.Comeback #89706; VA=0x180e17434
0x180e17434: 33d2 xor edx, edx
0x180e17436: e8a5f8b3ff call 0x180956ce0 ; Torappu.Battle.MountPoint.get_isValid
0x180e1743b: 84c0 test al, al
0x180e1743d: 0f8545010000 jne 0x180e17588
0x180e17443: 388708010000 cmp byte ptr [rdi + 0x108], al
0x180e17449: 0f8539010000 jne 0x180e17588
0x180e1744f: f30f105c2440 movss xmm3, dword ptr [rsp + 0x40]
0x180e17455: f30f104c2444 movss xmm1, dword ptr [rsp + 0x44]
0x180e1745b: f30f5c5c2430 subss xmm3, dword ptr [rsp + 0x30]
0x180e17461: f30f5c4c2434 subss xmm1, dword ptr [rsp + 0x34]
0x180e17467: 660f6ed6 movd xmm2, esi
0x180e1746b: 66410f6ec6 movd xmm0, r14d
0x180e17470: f30f5cd0 subss xmm2, xmm0
0x180e17474: 0f14d9 unpcklps xmm3, xmm1
0x180e17477: 488d542440 lea rdx, [rsp + 0x40]
0x180e1747c: 4533c0 xor r8d, r8d
0x180e1747f: f20f115c2440 movsd qword ptr [rsp + 0x40], xmm3
0x180e17485: 488d4c2478 lea rcx, [rsp + 0x78]
0x180e1748a: f30f11542448 movss dword ptr [rsp + 0x48], xmm2
0x180e17490: e89b1972ff call 0x180538e30
0x180e17495: f20f1010 movsd xmm2, qword ptr [rax]
0x180e17499: 8b4008 mov eax, dword ptr [rax + 8]
0x180e1749c: 0f28ca movaps xmm1, xmm2
0x180e1749f: 0fc6c955 shufps xmm1, xmm1, 0x55
0x180e174a3: 89442438 mov dword ptr [rsp + 0x38], eax
0x180e174a7: f20f11542430 movsd qword ptr [rsp + 0x30], xmm2
0x180e174ad: 0f57c0 xorps xmm0, xmm0
0x180e174b0: f2440f114c2430 movsd qword ptr [rsp + 0x30], xmm9
0x180e174b7: 0f1145b0 movups xmmword ptr [rbp - 0x50], xmm0
0x180e174bb: 33c0 xor eax, eax
0x180e174bd: 4533c9 xor r9d, r9d
0x180e174c0: 0f1145c0 movups xmmword ptr [rbp - 0x40], xmm0
0x180e174c4: 488945d0 mov qword ptr [rbp - 0x30], rax
0x180e174c8: 488d542430 lea rdx, [rsp + 0x30]
0x180e174cd: 0f28c2 movaps xmm0, xmm2
0x180e174d0: 4489742438 mov dword ptr [rsp + 0x38], r14d
0x180e174d5: 0f14c1 unpcklps xmm0, xmm1
0x180e174d8: 488d4db0 lea rcx, [rbp - 0x50]
0x180e174dc: 66490f7ec0 movq r8, xmm0
0x180e174e1: e87a7794ff call 0x18075ec60 ; Torappu.Battle.FixedPosition..ctor
0x180e174e6: 0f1045b0 movups xmm0, xmmword ptr [rbp - 0x50]
0x180e174ea: 488b0dbff7f307 mov rcx, qword ptr [rip + 0x7f3f7bf]
0x180e174f1: 488d55d8 lea rdx, [rbp - 0x28]
0x180e174f5: 0f104dc0 movups xmm1, xmmword ptr [rbp - 0x40]
0x180e174f9: 0f1145d8 movups xmmword ptr [rbp - 0x28], xmm0
0x180e174fd: f20f1045d0 movsd xmm0, qword ptr [rbp - 0x30]
0x180e17502: f20f1145f8 movsd qword ptr [rbp - 8], xmm0
0x180e17507: 0f114de8 movups xmmword ptr [rbp - 0x18], xmm1
0x180e1750b: e870ea68ff call 0x1804a5f80
0x180e17510: 0f57c0 xorps xmm0, xmm0
0x180e17513: f20f117c2430 movsd qword ptr [rsp + 0x30], xmm7
0x180e17519: 488bd8 mov rbx, rax
0x180e1751c: 89742438 mov dword ptr [rsp + 0x38], esi
0x180e17520: 33c0 xor eax, eax
0x180e17522: 488d542430 lea rdx, [rsp + 0x30]
0x180e17527: 4533c0 xor r8d, r8d
0x180e1752a: 4889442470 mov qword ptr [rsp + 0x70], rax
0x180e1752f: 488d4c2450 lea rcx, [rsp + 0x50]
0x180e17534: 0f11442450 movups xmmword ptr [rsp + 0x50], xmm0
0x180e17539: 0f11442460 movups xmmword ptr [rsp + 0x60], xmm0
0x180e1753e: e85d7794ff call 0x18075eca0 ; Torappu.Battle.FixedPosition..ctor
0x180e17543: 0f10442450 movups xmm0, xmmword ptr [rsp + 0x50]
0x180e17548: 488b0d61f7f307 mov rcx, qword ptr [rip + 0x7f3f761]
0x180e1754f: 488d5588 lea rdx, [rbp - 0x78]
0x180e17553: 0f104c2460 movups xmm1, xmmword ptr [rsp + 0x60]
0x180e17558: 0f114588 movups xmmword ptr [rbp - 0x78], xmm0
0x180e1755c: f20f10442470 movsd xmm0, qword ptr [rsp + 0x70]
0x180e17562: f20f1145a8 movsd qword ptr [rbp - 0x58], xmm0
0x180e17567: 0f114d98 movups xmmword ptr [rbp - 0x68], xmm1
0x180e1756b: e810ea68ff call 0x1804a5f80
0x180e17570: b912000000 mov ecx, 0x12
0x180e17575: 4c8bc8 mov r9, rax
0x180e17578: 4c8bc3 mov r8, rbx
0x180e1757b: 488bd7 mov rdx, rdi
0x180e1757e: e81de01eff call 0x1800055a0
0x180e17583: e9fd000000 jmp 0x180e17685
0x180e17588: f30f105c2440 movss xmm3, dword ptr [rsp + 0x40]
0x180e1758e: f30f104c2444 movss xmm1, dword ptr [rsp + 0x44]
0x180e17594: f30f5c5c2430 subss xmm3, dword ptr [rsp + 0x30]
0x180e1759a: f30f5c4c2434 subss xmm1, dword ptr [rsp + 0x34]
0x180e175a0: 660f6ed6 movd xmm2, esi
0x180e175a4: 66410f6ec6 movd xmm0, r14d
0x180e175a9: f30f5cd0 subss xmm2, xmm0
0x180e175ad: 0f14d9 unpcklps xmm3, xmm1
0x180e175b0: 488d542440 lea rdx, [rsp + 0x40]
0x180e175b5: 4533c0 xor r8d, r8d
0x180e175b8: f20f115c2440 movsd qword ptr [rsp + 0x40], xmm3
0x180e175be: 488d4c2478 lea rcx, [rsp + 0x78]
0x180e175c3: f30f11542448 movss dword ptr [rsp + 0x48], xmm2
0x180e175c9: e8621872ff call 0x180538e30
0x180e175ce: f20f1010 movsd xmm2, qword ptr [rax]
0x180e175d2: 8b4008 mov eax, dword ptr [rax + 8]
0x180e175d5: 0f28ca movaps xmm1, xmm2
0x180e175d8: 0fc6c955 shufps xmm1, xmm1, 0x55
0x180e175dc: 89442438 mov dword ptr [rsp + 0x38], eax
0x180e175e0: f20f11542430 movsd qword ptr [rsp + 0x30], xmm2
0x180e175e6: 0f57c0 xorps xmm0, xmm0
0x180e175e9: f2440f114c2430 movsd qword ptr [rsp + 0x30], xmm9
0x180e175f0: 0f11442450 movups xmmword ptr [rsp + 0x50], xmm0
0x180e175f5: 33c0 xor eax, eax
0x180e175f7: 4533c9 xor r9d, r9d
0x180e175fa: 0f11442460 movups xmmword ptr [rsp + 0x60], xmm0
0x180e175ff: 4889442470 mov qword ptr [rsp + 0x70], rax
0x180e17604: 488d542430 lea rdx, [rsp + 0x30]
0x180e17609: 0f28c2 movaps xmm0, xmm2
0x180e1760c: 4489742438 mov dword ptr [rsp + 0x38], r14d
0x180e17611: 0f14c1 unpcklps xmm0, xmm1
0x180e17614: 488d4c2450 lea rcx, [rsp + 0x50]
0x180e17619: 66490f7ec0 movq r8, xmm0
0x180e1761e: e83d7694ff call 0x18075ec60 ; Torappu.Battle.FixedPosition..ctor
0x180e17623: 0f10442450 movups xmm0, xmmword ptr [rsp + 0x50]
0x180e17628: 488b0d81f6f307 mov rcx, qword ptr [rip + 0x7f3f681]
0x180e1762f: 488d5588 lea rdx, [rbp - 0x78]
0x180e17633: 0f104c2460 movups xmm1, xmmword ptr [rsp + 0x60]
0x180e17638: 0f114588 movups xmmword ptr [rbp - 0x78], xmm0
0x180e1763c: f20f10442470 movsd xmm0, qword ptr [rsp + 0x70]
0x180e17642: f20f1145a8 movsd qword ptr [rbp - 0x58], xmm0
0x180e17647: 0f114d98 movups xmmword ptr [rbp - 0x68], xmm1
0x180e1764b: e830e968ff call 0x1804a5f80
0x180e17650: 803d1948310800 cmp byte ptr [rip + 0x8314819], 0
0x180e17657: 488bd8 mov rbx, rax
0x180e1765a: 488b7770 mov rsi, qword ptr [rdi + 0x70]
0x180e1765e: 7608 jbe 0x180e17668
0x180e17660: 488b0f mov rcx, qword ptr [rdi]
0x180e17663: e8589c64ff call 0x1804612c0
0x180e17668: 4c8b0f mov r9, qword ptr [rdi]
0x180e1766b: 4c8bc6 mov r8, rsi
0x180e1766e: 488bd3 mov rdx, rbx
0x180e17671: 488bcf mov rcx, rdi
0x180e17674: 4d8b9160020000 mov r10, qword ptr [r9 + 0x260]
0x180e1767b: 4d8b8968020000 mov r9, qword ptr [r9 + 0x268]
0x180e17682: 41ffd2 call r10
0x180e17685: 488b0d746cf107 mov rcx, qword ptr [rip + 0x7f16c74]
0x180e1768c: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e17693: 7505 jne 0x180e1769a
0x180e17695: e866f068ff call 0x1804a6700
0x180e1769a: 33d2 xor edx, edx
0x180e1769c: 33c9 xor ecx, ecx
0x180e1769e: e87d4ac405 call 0x186a5c120 ; Torappu.FP.op_Implicit
0x180e176a3: 803dc647310800 cmp byte ptr [rip + 0x83147c6], 0
0x180e176aa: 488bd8 mov rbx, rax
0x180e176ad: 7608 jbe 0x180e176b7
0x180e176af: 488b0f mov rcx, qword ptr [rdi]
0x180e176b2: e8099c64ff call 0x1804612c0
0x180e176b7: 4c8b07 mov r8, qword ptr [rdi]
0x180e176ba: 488bd3 mov rdx, rbx
0x180e176bd: 488bcf mov rcx, rdi
0x180e176c0: 498b8090010000 mov rax, qword ptr [r8 + 0x190]
0x180e176c7: 4d8b8098010000 mov r8, qword ptr [r8 + 0x198]
0x180e176ce: ffd0 call rax
0x180e176d0: 33d2 xor edx, edx
0x180e176d2: 488bcf mov rcx, rdi
0x180e176d5: e8762bb5ff call 0x18096a250 ; Torappu.Battle.Projectile/Behaviour.get_projectile
0x180e176da: 33d2 xor edx, edx
0x180e176dc: 488bcf mov rcx, rdi
0x180e176df: 488bd8 mov rbx, rax
0x180e176e2: e8692bb5ff call 0x18096a250 ; Torappu.Battle.Projectile/Behaviour.get_projectile
0x180e176e7: 4885c0 test rax, rax
0x180e176ea: 747d je 0x180e17769
0x180e176ec: 33d2 xor edx, edx
0x180e176ee: 488bc8 mov rcx, rax
0x180e176f1: e86ab3b5ff call 0x180972a60 ; Torappu.Battle.Projectile.get_lifeTime
0x180e176f6: 4885db test rbx, rbx
0x180e176f9: 746e je 0x180e17769
0x180e176fb: 4533c9 xor r9d, r9d
0x180e176fe: 41b001 mov r8b, 1
0x180e17701: 488bd0 mov rdx, rax
0x180e17704: 488bcb mov rcx, rbx
0x180e17707: 440f28842410010000 movaps xmm8, xmmword ptr [rsp + 0x110]
0x180e17710: 0f28bc2420010000 movaps xmm7, xmmword ptr [rsp + 0x120]
0x180e17718: 4c8bb42460010000 mov r14, qword ptr [rsp + 0x160]
0x180e17720: 488bb42458010000 mov rsi, qword ptr [rsp + 0x158]
0x180e17728: 488b9c2450010000 mov rbx, qword ptr [rsp + 0x150]
0x180e17730: 440f288c2400010000 movaps xmm9, xmmword ptr [rsp + 0x100]
0x180e17739: 488bbc2468010000 mov rdi, qword ptr [rsp + 0x168]
0x180e17741: 4881c440010000 add rsp, 0x140
0x180e17748: 5d pop rbp
0x180e17749: e9424cb5ff jmp 0x18096c390 ; Torappu.Battle.Projectile.EnsureLifeTime
; Continuation of Torappu.Battle.Projectiles.AdvancedMovement.Comeback #89706; VA=0x180e1774e
0x180e1774e: 4533c0 xor r8d, r8d
0x180e17751: 488bd7 mov rdx, rdi
0x180e17754: 488bbc2468010000 mov rdi, qword ptr [rsp + 0x168]
0x180e1775c: 4881c440010000 add rsp, 0x140
0x180e17763: 5d pop rbp
0x180e17764: e907fe5c02 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
; Continuation of Torappu.Battle.Projectiles.AdvancedMovement.Comeback #89706; VA=0x180e17769
0x180e17769: e802ef68ff call 0x1804a6670
0x180e1776e: cc int3
; Continuation of Torappu.Battle.Projectiles.AdvancedMovement.Comeback #89706; VA=0x180e1776f
0x180e1776f: cc int3
