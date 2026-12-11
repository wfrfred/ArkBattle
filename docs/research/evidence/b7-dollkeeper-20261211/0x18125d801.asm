0x18125d801: 4c89b42430020000 mov qword ptr [rsp + 0x230], r14 
0x18125d809: 4c89bc2438020000 mov qword ptr [rsp + 0x238], r15 
0x18125d811: 418b5510 mov edx, dword ptr [r13 + 0x10] 
0x18125d815: 4533c0 xor r8d, r8d 
0x18125d818: 488bcb mov rcx, rbx 
0x18125d81b: e800ffe3ff call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x18125d820: 418b5514 mov edx, dword ptr [r13 + 0x14] 
0x18125d824: 4533c0 xor r8d, r8d 
0x18125d827: 488bcb mov rcx, rbx 
0x18125d82a: 4c8bf0 mov r14, rax 
0x18125d82d: e8eefee3ff call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x18125d832: 488b0d7f34a307 mov rcx, qword ptr [rip + 0x7a3347f] 
0x18125d839: 4c8bf8 mov r15, rax 
0x18125d83c: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x18125d843: 7505 jne 0x18125d84a 
0x18125d845: e8b68e24ff call 0x1804a6700 
0x18125d84a: 4533c0 xor r8d, r8d 
0x18125d84d: 33d2 xor edx, edx 
0x18125d84f: 498bce mov rcx, r14 
0x18125d852: e8399fc705 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x18125d857: 84c0 test al, al 
0x18125d859: 0f858b020000 jne 0x18125daea 
0x18125d85f: 488b0d5234a307 mov rcx, qword ptr [rip + 0x7a33452] 
0x18125d866: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x18125d86d: 7505 jne 0x18125d874 
0x18125d86f: e88c8e24ff call 0x1804a6700 
0x18125d874: 4533c0 xor r8d, r8d 
0x18125d877: 33d2 xor edx, edx 
0x18125d879: 498bcf mov rcx, r15 
0x18125d87c: e80f9fc705 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x18125d881: 84c0 test al, al 
0x18125d883: 0f8561020000 jne 0x18125daea 
0x18125d889: 4d85f6 test r14, r14 
0x18125d88c: 0f847a020000 je 0x18125db0c 
0x18125d892: 33d2 xor edx, edx 
0x18125d894: 498bce mov rcx, r14 
0x18125d897: e834ad4eff call 0x1807485d0 ; Torappu.Battle.Entity.get_hpRatio
0x18125d89c: 488bf8 mov rdi, rax 
0x18125d89f: 4d85ff test r15, r15 
0x18125d8a2: 0f8464020000 je 0x18125db0c 
0x18125d8a8: 33d2 xor edx, edx 
0x18125d8aa: 498bcf mov rcx, r15 
0x18125d8ad: e81ead4eff call 0x1807485d0 ; Torappu.Battle.Entity.get_hpRatio
0x18125d8b2: 488b0d470aad07 mov rcx, qword ptr [rip + 0x7ad0a47] 
0x18125d8b9: 488bf0 mov rsi, rax 
0x18125d8bc: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x18125d8c3: 7505 jne 0x18125d8ca 
0x18125d8c5: e8368e24ff call 0x1804a6700 
0x18125d8ca: 4533c0 xor r8d, r8d 
0x18125d8cd: 488bd7 mov rdx, rdi 
0x18125d8d0: 488bce mov rcx, rsi 
0x18125d8d3: e898c77f05 call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x18125d8d8: 33d2 xor edx, edx 
0x18125d8da: 498bce mov rcx, r14 
0x18125d8dd: 488bd8 mov rbx, rax 
0x18125d8e0: e8abd24eff call 0x18074ab90 ; Torappu.Battle.Entity.get_maxHp
0x18125d8e5: 4533c0 xor r8d, r8d 
0x18125d8e8: 488bd0 mov rdx, rax 
0x18125d8eb: 488bcb mov rcx, rbx 
0x18125d8ee: e8ddc57f05 call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x18125d8f3: 488b0d4ea39e07 mov rcx, qword ptr [rip + 0x79ea34e] 
0x18125d8fa: 488bd8 mov rbx, rax 
0x18125d8fd: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x18125d904: 7505 jne 0x18125d90b 
0x18125d906: e8f58d24ff call 0x1804a6700 
0x18125d90b: 4d8bce mov r9, r14 
0x18125d90e: 48c744242000000000 mov qword ptr [rsp + 0x20], 0 
0x18125d917: 4d8bc7 mov r8, r15 
0x18125d91a: 488d4d70 lea rcx, [rbp + 0x70] 
0x18125d91e: 488bd3 mov rdx, rbx 
0x18125d921: e83a526fff call 0x180952b60 ; Torappu.Battle.Modifier.NewHp
0x18125d926: 4533c0 xor r8d, r8d 
0x18125d929: 488bd6 mov rdx, rsi 
0x18125d92c: 488bcf mov rcx, rdi 
0x18125d92f: 0f1000 movups xmm0, xmmword ptr [rax] 
0x18125d932: 0f29442430 movaps xmmword ptr [rsp + 0x30], xmm0 
0x18125d937: 0f104810 movups xmm1, xmmword ptr [rax + 0x10] 
0x18125d93b: 0f294c2440 movaps xmmword ptr [rsp + 0x40], xmm1 
0x18125d940: 0f104020 movups xmm0, xmmword ptr [rax + 0x20] 
0x18125d944: 0f29442450 movaps xmmword ptr [rsp + 0x50], xmm0 
0x18125d949: 0f104830 movups xmm1, xmmword ptr [rax + 0x30] 
0x18125d94d: 0f294c2460 movaps xmmword ptr [rsp + 0x60], xmm1 
0x18125d952: 0f104040 movups xmm0, xmmword ptr [rax + 0x40] 
0x18125d956: 0f29442470 movaps xmmword ptr [rsp + 0x70], xmm0 
0x18125d95b: 0f104850 movups xmm1, xmmword ptr [rax + 0x50] 
0x18125d95f: 0f294d80 movaps xmmword ptr [rbp - 0x80], xmm1 
0x18125d963: 0f104060 movups xmm0, xmmword ptr [rax + 0x60] 
0x18125d967: 0f294590 movaps xmmword ptr [rbp - 0x70], xmm0 
0x18125d96b: 0f104870 movups xmm1, xmmword ptr [rax + 0x70] 
0x18125d96f: 0f294da0 movaps xmmword ptr [rbp - 0x60], xmm1 
0x18125d973: 0f108080000000 movups xmm0, xmmword ptr [rax + 0x80] 
0x18125d97a: 0f2945b0 movaps xmmword ptr [rbp - 0x50], xmm0 
0x18125d97e: f20f108890000000 movsd xmm1, qword ptr [rax + 0x90] 
0x18125d986: f20f114dc0 movsd qword ptr [rbp - 0x40], xmm1 
0x18125d98b: e8e0c67f05 call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x18125d990: 33d2 xor edx, edx 
0x18125d992: 498bcf mov rcx, r15 
0x18125d995: 488bd8 mov rbx, rax 
0x18125d998: e8f3d14eff call 0x18074ab90 ; Torappu.Battle.Entity.get_maxHp
0x18125d99d: 4533c0 xor r8d, r8d 
0x18125d9a0: 488bd0 mov rdx, rax 
0x18125d9a3: 488bcb mov rcx, rbx 
0x18125d9a6: e825c57f05 call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x18125d9ab: 4d8bcf mov r9, r15 
0x18125d9ae: 48c744242000000000 mov qword ptr [rsp + 0x20], 0 
0x18125d9b7: 4d8bc6 mov r8, r14 
0x18125d9ba: 488d4d70 lea rcx, [rbp + 0x70] 
0x18125d9be: 488bd0 mov rdx, rax 
0x18125d9c1: e89a516fff call 0x180952b60 ; Torappu.Battle.Modifier.NewHp
0x18125d9c6: 41807d1800 cmp byte ptr [r13 + 0x18], 0 
0x18125d9cb: 0f1000 movups xmm0, xmmword ptr [rax] 
0x18125d9ce: 0f2945d0 movaps xmmword ptr [rbp - 0x30], xmm0 
0x18125d9d2: 0f104810 movups xmm1, xmmword ptr [rax + 0x10] 
0x18125d9d6: 0f294de0 movaps xmmword ptr [rbp - 0x20], xmm1 
0x18125d9da: 0f104020 movups xmm0, xmmword ptr [rax + 0x20] 
0x18125d9de: 0f2945f0 movaps xmmword ptr [rbp - 0x10], xmm0 
0x18125d9e2: 0f104830 movups xmm1, xmmword ptr [rax + 0x30] 
0x18125d9e6: 0f294d00 movaps xmmword ptr [rbp], xmm1 
0x18125d9ea: 0f104040 movups xmm0, xmmword ptr [rax + 0x40] 
0x18125d9ee: 0f294510 movaps xmmword ptr [rbp + 0x10], xmm0 
0x18125d9f2: 0f104850 movups xmm1, xmmword ptr [rax + 0x50] 
0x18125d9f6: 0f294d20 movaps xmmword ptr [rbp + 0x20], xmm1 
0x18125d9fa: 0f104060 movups xmm0, xmmword ptr [rax + 0x60] 
0x18125d9fe: 0f294530 movaps xmmword ptr [rbp + 0x30], xmm0 
0x18125da02: 0f104870 movups xmm1, xmmword ptr [rax + 0x70] 
0x18125da06: 0f294d40 movaps xmmword ptr [rbp + 0x40], xmm1 
0x18125da0a: 0f108080000000 movups xmm0, xmmword ptr [rax + 0x80] 
0x18125da11: 0f294550 movaps xmmword ptr [rbp + 0x50], xmm0 
0x18125da15: f20f108890000000 movsd xmm1, qword ptr [rax + 0x90] 
0x18125da1d: f20f114d60 movsd qword ptr [rbp + 0x60], xmm1 
0x18125da22: 7438 je 0x18125da5c 
0x18125da24: 488b0d1da29e07 mov rcx, qword ptr [rip + 0x79ea21d] 
0x18125da2b: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x18125da32: 7505 jne 0x18125da39 
0x18125da34: e8c78c24ff call 0x1804a6700 
0x18125da39: 4533c0 xor r8d, r8d 
0x18125da3c: 488d4c2430 lea rcx, [rsp + 0x30] 
0x18125da41: ba08000000 mov edx, 8 
0x18125da46: e8d5606fff call 0x180953b20 ; Torappu.Battle.Modifier.SetSharedFlag
0x18125da4b: 4533c0 xor r8d, r8d 
0x18125da4e: 488d4dd0 lea rcx, [rbp - 0x30] 
0x18125da52: ba08000000 mov edx, 8 
0x18125da57: e8c4606fff call 0x180953b20 ; Torappu.Battle.Modifier.SetSharedFlag
0x18125da5c: 41807d1900 cmp byte ptr [r13 + 0x19], 0 
0x18125da61: 7438 je 0x18125da9b 
0x18125da63: 488b0ddea19e07 mov rcx, qword ptr [rip + 0x79ea1de] 
0x18125da6a: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x18125da71: 7505 jne 0x18125da78 
0x18125da73: e8888c24ff call 0x1804a6700 
0x18125da78: 4533c0 xor r8d, r8d 
0x18125da7b: 488d4c2430 lea rcx, [rsp + 0x30] 
0x18125da80: ba80000000 mov edx, 0x80 
0x18125da85: e896606fff call 0x180953b20 ; Torappu.Battle.Modifier.SetSharedFlag
0x18125da8a: 4533c0 xor r8d, r8d 
0x18125da8d: 488d4dd0 lea rcx, [rbp - 0x30] 
0x18125da91: ba80000000 mov edx, 0x80 
0x18125da96: e885606fff call 0x180953b20 ; Torappu.Battle.Modifier.SetSharedFlag
0x18125da9b: 4533c9 xor r9d, r9d 
0x18125da9e: 488d542430 lea rdx, [rsp + 0x30] 
0x18125daa3: 4533c0 xor r8d, r8d 
0x18125daa6: 498bce mov rcx, r14 
0x18125daa9: e8e25a4dff call 0x180733590 ; Torappu.Battle.Entity.ApplyModifier
0x18125daae: 4533c9 xor r9d, r9d 
0x18125dab1: 488d55d0 lea rdx, [rbp - 0x30] 
0x18125dab5: 4533c0 xor r8d, r8d 
0x18125dab8: 498bcf mov rcx, r15 
0x18125dabb: e8d05a4dff call 0x180733590 ; Torappu.Battle.Entity.ApplyModifier
0x18125dac0: b001 mov al, 1 
0x18125dac2: 4c8bb42430020000 mov r14, qword ptr [rsp + 0x230] 
0x18125daca: 4c8bbc2438020000 mov r15, qword ptr [rsp + 0x238] 
