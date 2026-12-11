0x18115dd3e: 0f29b424c0010000 movaps xmmword ptr [rsp + 0x1c0], xmm6 
0x18115dd46: 41b101 mov r9b, 1 
0x18115dd49: 0f29bc24b0010000 movaps xmmword ptr [rsp + 0x1b0], xmm7 
0x18115dd51: 4c8bc0 mov r8, rax 
0x18115dd54: 440f298424a0010000 movaps xmmword ptr [rsp + 0x1a0], xmm8 
0x18115dd5d: 498bcc mov rcx, r12 
0x18115dd60: 440f298c2490010000 movaps xmmword ptr [rsp + 0x190], xmm9 
0x18115dd69: 4c897c2420 mov qword ptr [rsp + 0x20], r15 
0x18115dd6e: e8edc02101 call 0x182379e60 ; Torappu.Blackboard.GetFpOrDefault
0x18115dd73: 488bd8 mov rbx, rax 
0x18115dd76: 44387e29 cmp byte ptr [rsi + 0x29], r15b 
0x18115dd7a: 744d je 0x18115ddc9 
0x18115dd7c: 488b5630 mov rdx, qword ptr [rsi + 0x30] 
0x18115dd80: 4533c9 xor r9d, r9d 
0x18115dd83: 41b801000000 mov r8d, 1 
0x18115dd89: 4c897c2420 mov qword ptr [rsp + 0x20], r15 
0x18115dd8e: 498bcc mov rcx, r12 
0x18115dd91: e81ac22101 call 0x182379fb0 ; Torappu.Blackboard.GetIntOrDefault
0x18115dd96: 488b0d6305bd07 mov rcx, qword ptr [rip + 0x7bd0563] 
0x18115dd9d: 448be0 mov r12d, eax 
0x18115dda0: 4439b9e0000000 cmp dword ptr [rcx + 0xe0], r15d 
0x18115dda7: 7505 jne 0x18115ddae 
0x18115dda9: e8528934ff call 0x1804a6700 
0x18115ddae: 33d2 xor edx, edx 
0x18115ddb0: 418bcc mov ecx, r12d 
0x18115ddb3: e868e38f05 call 0x186a5c120 ; Torappu.FP.op_Implicit
0x18115ddb8: 4533c0 xor r8d, r8d 
0x18115ddbb: 488bd0 mov rdx, rax 
0x18115ddbe: 488bcb mov rcx, rbx 
0x18115ddc1: e80ac18f05 call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x18115ddc6: 488bd8 mov rbx, rax 
0x18115ddc9: 488b0de82eb307 mov rcx, qword ptr [rip + 0x7b32ee8] 
0x18115ddd0: 4d8b26 mov r12, qword ptr [r14] 
0x18115ddd3: 4439b9e0000000 cmp dword ptr [rcx + 0xe0], r15d 
0x18115ddda: 7505 jne 0x18115dde1 
0x18115dddc: e81f8934ff call 0x1804a6700 
0x18115dde1: 4533c0 xor r8d, r8d 
0x18115dde4: 33d2 xor edx, edx 
0x18115dde6: 498bcc mov rcx, r12 
0x18115dde9: e8429bd705 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x18115ddee: 84c0 test al, al 
0x18115ddf0: 7472 je 0x18115de64 
0x18115ddf2: 44387e38 cmp byte ptr [rsi + 0x38], r15b 
0x18115ddf6: 756c jne 0x18115de64 
0x18115ddf8: 488b0d0105bd07 mov rcx, qword ptr [rip + 0x7bd0501] 
0x18115ddff: 4439b9e0000000 cmp dword ptr [rcx + 0xe0], r15d 
0x18115de06: 7505 jne 0x18115de0d 
0x18115de08: e8f38834ff call 0x1804a6700 
0x18115de0d: 4533c0 xor r8d, r8d 
0x18115de10: 488bd7 mov rdx, rdi 
0x18115de13: 488bcb mov rcx, rbx 
0x18115de16: e8b5c08f05 call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x18115de1b: 8b5624 mov edx, dword ptr [rsi + 0x24] 
0x18115de1e: 4c8bcd mov r9, rbp 
0x18115de21: 488b0dd804bd07 mov rcx, qword ptr [rip + 0x7bd04d8] 
0x18115de28: 4d8b06 mov r8, qword ptr [r14] 
0x18115de2b: 4c897c2440 mov qword ptr [rsp + 0x40], r15 
0x18115de30: 89542438 mov dword ptr [rsp + 0x38], edx 
0x18115de34: 488bd0 mov rdx, rax 
0x18115de37: 488b89b8000000 mov rcx, qword ptr [rcx + 0xb8] 
0x18115de3e: 488b4920 mov rcx, qword ptr [rcx + 0x20] 
0x18115de42: 48894c2430 mov qword ptr [rsp + 0x30], rcx 
0x18115de47: 8b4e1c mov ecx, dword ptr [rsi + 0x1c] 
0x18115de4a: 894c2428 mov dword ptr [rsp + 0x28], ecx 
0x18115de4e: 8b4e18 mov ecx, dword ptr [rsi + 0x18] 
0x18115de51: 894c2420 mov dword ptr [rsp + 0x20], ecx 
0x18115de55: 488d8c24f0000000 lea rcx, [rsp + 0xf0] 
0x18115de5d: e8def2a0ff call 0x180b6d140 ; Torappu.Battle.BattleUtil.CalculateDamageByAtkWithSourceNoOnCalDmg
0x18115de62: eb64 jmp 0x18115dec8 
0x18115de64: 488b0d9504bd07 mov rcx, qword ptr [rip + 0x7bd0495] 
0x18115de6b: 4439b9e0000000 cmp dword ptr [rcx + 0xe0], r15d 
0x18115de72: 7505 jne 0x18115de79 
0x18115de74: e8878834ff call 0x1804a6700 
0x18115de79: 4533c0 xor r8d, r8d 
0x18115de7c: 488bd7 mov rdx, rdi 
0x18115de7f: 488bcb mov rcx, rbx 
0x18115de82: e849c08f05 call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x18115de87: 8b5624 mov edx, dword ptr [rsi + 0x24] 
0x18115de8a: 4c8bc5 mov r8, rbp 
0x18115de8d: 488b0d6c04bd07 mov rcx, qword ptr [rip + 0x7bd046c] 
0x18115de94: 448b4e18 mov r9d, dword ptr [rsi + 0x18] 
0x18115de98: 4c897c2438 mov qword ptr [rsp + 0x38], r15 
0x18115de9d: 89542430 mov dword ptr [rsp + 0x30], edx 
0x18115dea1: 488bd0 mov rdx, rax 
0x18115dea4: 488b89b8000000 mov rcx, qword ptr [rcx + 0xb8] 
0x18115deab: 488b4920 mov rcx, qword ptr [rcx + 0x20] 
0x18115deaf: 48894c2428 mov qword ptr [rsp + 0x28], rcx 
0x18115deb4: 8b4e1c mov ecx, dword ptr [rsi + 0x1c] 
0x18115deb7: 894c2420 mov dword ptr [rsp + 0x20], ecx 
0x18115debb: 488d8c24f0000000 lea rcx, [rsp + 0xf0] 
0x18115dec3: e868f0a0ff call 0x180b6cf30 ; Torappu.Battle.BattleUtil.CalculateDamageByAtkNoSource
0x18115dec8: f2440f108890000000 movsd xmm9, qword ptr [rax + 0x90] 
0x18115ded1: 440f108080000000 movups xmm8, xmmword ptr [rax + 0x80] 
0x18115ded9: 0f107870 movups xmm7, xmmword ptr [rax + 0x70] 
0x18115dedd: 0f107060 movups xmm6, xmmword ptr [rax + 0x60] 
0x18115dee1: 0f106850 movups xmm5, xmmword ptr [rax + 0x50] 
0x18115dee5: 0f106040 movups xmm4, xmmword ptr [rax + 0x40] 
0x18115dee9: 0f105830 movups xmm3, xmmword ptr [rax + 0x30] 
0x18115deed: 0f105020 movups xmm2, xmmword ptr [rax + 0x20] 
0x18115def1: 0f104810 movups xmm1, xmmword ptr [rax + 0x10] 
0x18115def5: 0f1000 movups xmm0, xmmword ptr [rax] 
0x18115def8: 0fb64620 movzx eax, byte ptr [rsi + 0x20] 
0x18115defc: 0f299c2480000000 movaps xmmword ptr [rsp + 0x80], xmm3 
0x18115df04: 0f29b424b0000000 movaps xmmword ptr [rsp + 0xb0], xmm6 
0x18115df0c: 0f28b424c0010000 movaps xmm6, xmmword ptr [rsp + 0x1c0] 
0x18115df14: 0f29bc24c0000000 movaps xmmword ptr [rsp + 0xc0], xmm7 
0x18115df1c: 0f28bc24b0010000 movaps xmm7, xmmword ptr [rsp + 0x1b0] 
0x18115df24: 440f298424d0000000 movaps xmmword ptr [rsp + 0xd0], xmm8 
0x18115df2d: 440f288424a0010000 movaps xmm8, xmmword ptr [rsp + 0x1a0] 
0x18115df36: f2440f118c24e0000000 movsd qword ptr [rsp + 0xe0], xmm9 
0x18115df40: 440f288c2490010000 movaps xmm9, xmmword ptr [rsp + 0x190] 
0x18115df49: 88842488000000 mov byte ptr [rsp + 0x88], al 
0x18115df50: 0f29442450 movaps xmmword ptr [rsp + 0x50], xmm0 
0x18115df55: 0f294c2460 movaps xmmword ptr [rsp + 0x60], xmm1 
0x18115df5a: 0f29542470 movaps xmmword ptr [rsp + 0x70], xmm2 
0x18115df5f: 0f29a42490000000 movaps xmmword ptr [rsp + 0x90], xmm4 
0x18115df67: 0f29ac24a0000000 movaps xmmword ptr [rsp + 0xa0], xmm5 
0x18115df6f: 44387e28 cmp byte ptr [rsi + 0x28], r15b 
0x18115df73: 7427 je 0x18115df9c 
