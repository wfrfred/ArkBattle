; Torappu.Battle.NearestRangeSelector.DoFindTargets_DISPOSE metadata=77015 VA=0x180a81040 token=0x6012cd8
0x180a81040: 4053 push rbx
0x180a81042: 4881ec20010000 sub rsp, 0x120
0x180a81049: 803dd6ee660800 cmp byte ptr [rip + 0x866eed6], 0
0x180a81050: 488bd9 mov rbx, rcx
0x180a81053: 0f29b42410010000 movaps xmmword ptr [rsp + 0x110], xmm6
0x180a8105b: 66480f6ef2 movq xmm6, rdx
0x180a81060: 7543 jne 0x180a810a5
0x180a81062: 488d0d3f023308 lea rcx, [rip + 0x833023f]
0x180a81069: e85254a2ff call 0x1804a64c0
0x180a8106e: 488d0dc37a3308 lea rcx, [rip + 0x8337ac3]
0x180a81075: e84654a2ff call 0x1804a64c0
0x180a8107a: 488d0d0ff62c08 lea rcx, [rip + 0x82cf60f]
0x180a81081: e83a54a2ff call 0x1804a64c0
0x180a81086: 488d0d833b1f08 lea rcx, [rip + 0x81f3b83]
0x180a8108d: e82e54a2ff call 0x1804a64c0
0x180a81092: 488d0d1fd41f08 lea rcx, [rip + 0x81fd41f]
0x180a81099: e82254a2ff call 0x1804a64c0
0x180a8109e: c60581ee660801 mov byte ptr [rip + 0x866ee81], 1
0x180a810a5: 488b050cd41f08 mov rax, qword ptr [rip + 0x81fd40c]
0x180a810ac: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180a810b3: 488b4930 mov rcx, qword ptr [rcx + 0x30]
0x180a810b7: 4885c9 test rcx, rcx
0x180a810ba: 0f85ec010000 jne 0x180a812ac
; Continuation of Torappu.Battle.NearestRangeSelector.DoFindTargets_DISPOSE #77015; VA=0x180a810c0
0x180a810c0: 4889bc2438010000 mov qword ptr [rsp + 0x138], rdi
0x180a810c8: 0f29bc2400010000 movaps xmmword ptr [rsp + 0x100], xmm7
0x180a810d0: 440f298424f0000000 movaps xmmword ptr [rsp + 0xf0], xmm8
0x180a810d9: 440f298c24e0000000 movaps xmmword ptr [rsp + 0xe0], xmm9
0x180a810e2: 440f299424d0000000 movaps xmmword ptr [rsp + 0xd0], xmm10
0x180a810eb: 440f299c24c0000000 movaps xmmword ptr [rsp + 0xc0], xmm11
0x180a810f4: 440f29a424b0000000 movaps xmmword ptr [rsp + 0xb0], xmm12
0x180a810fd: 440f29ac24a0000000 movaps xmmword ptr [rsp + 0xa0], xmm13
0x180a81106: 4889b42430010000 mov qword ptr [rsp + 0x130], rsi
0x180a8110e: 488b7b40 mov rdi, qword ptr [rbx + 0x40]
0x180a81112: 33d2 xor edx, edx
0x180a81114: 0f107b48 movups xmm7, xmmword ptr [rbx + 0x48]
0x180a81118: 488bcb mov rcx, rbx
0x180a8111b: 440f104358 movups xmm8, xmmword ptr [rbx + 0x58]
0x180a81120: 440f104b68 movups xmm9, xmmword ptr [rbx + 0x68]
0x180a81125: 440f105378 movups xmm10, xmmword ptr [rbx + 0x78]
0x180a8112a: 440f109b88000000 movups xmm11, xmmword ptr [rbx + 0x88]
0x180a81132: 440f10a398000000 movups xmm12, xmmword ptr [rbx + 0x98]
0x180a8113a: 440f10aba8000000 movups xmm13, xmmword ptr [rbx + 0xa8]
0x180a81142: e8f9810100 call 0x180a99340 ; Torappu.Battle.TargetSelector.get_validateTargetFunc
0x180a81147: 4885ff test rdi, rdi
0x180a8114a: 0f847c010000 je 0x180a812cc
0x180a81150: 4c8bc8 mov r9, rax
0x180a81153: 0f297c2430 movaps xmmword ptr [rsp + 0x30], xmm7
0x180a81158: 4c8d442430 lea r8, [rsp + 0x30]
0x180a8115d: 440f29442440 movaps xmmword ptr [rsp + 0x40], xmm8
0x180a81163: 66480f7ef2 movq rdx, xmm6
0x180a81168: 440f294c2450 movaps xmmword ptr [rsp + 0x50], xmm9
0x180a8116e: 488bcf mov rcx, rdi
0x180a81171: 440f29542460 movaps xmmword ptr [rsp + 0x60], xmm10
0x180a81177: 440f295c2470 movaps xmmword ptr [rsp + 0x70], xmm11
0x180a8117d: 440f29a42480000000 movaps xmmword ptr [rsp + 0x80], xmm12
0x180a81186: 440f29ac2490000000 movaps xmmword ptr [rsp + 0x90], xmm13
0x180a8118f: 48c744242000000000 mov qword ptr [rsp + 0x20], 0
0x180a81198: e8c3cdfbff call 0x180a3df60 ; Torappu.Battle.Range.FindTargets_DISPOSE
0x180a8119d: 4883bbe000000000 cmp qword ptr [rbx + 0xe0], 0
0x180a811a5: 488bf0 mov rsi, rax
0x180a811a8: f20f11b3d8000000 movsd qword ptr [rbx + 0xd8], xmm6
0x180a811b0: 7543 jne 0x180a811f5
0x180a811b2: 488b0d7f793308 mov rcx, qword ptr [rip + 0x833797f]
0x180a811b9: e8e2639fff call 0x1804775a0
0x180a811be: 488bf8 mov rdi, rax
0x180a811c1: 4885c0 test rax, rax
0x180a811c4: 0f8402010000 je 0x180a812cc
0x180a811ca: 4c8b053f3a1f08 mov r8, qword ptr [rip + 0x81f3a3f]
0x180a811d1: 4533c9 xor r9d, r9d
0x180a811d4: 488bd3 mov rdx, rbx
0x180a811d7: 488bc8 mov rcx, rax
0x180a811da: e8e171ff04 call 0x185a783c0
0x180a811df: 488d8be0000000 lea rcx, [rbx + 0xe0]
0x180a811e6: 4889bbe0000000 mov qword ptr [rbx + 0xe0], rdi
0x180a811ed: 488bd7 mov rdx, rdi
0x180a811f0: e8ab4da2ff call 0x1804a5fa0
0x180a811f5: 4c8b0594f42c08 mov r8, qword ptr [rip + 0x82cf494]
0x180a811fc: 488bce mov rcx, rsi
0x180a811ff: 488b93e0000000 mov rdx, qword ptr [rbx + 0xe0]
0x180a81206: e835ddd603 call 0x1847eef40
0x180a8120b: 803d5eac6a0800 cmp byte ptr [rip + 0x86aac5e], 0
0x180a81212: 7608 jbe 0x180a8121c
0x180a81214: 488b0b mov rcx, qword ptr [rbx]
0x180a81217: e8a4009eff call 0x1804612c0
0x180a8121c: 4c8b03 mov r8, qword ptr [rbx]
0x180a8121f: 488bd6 mov rdx, rsi
0x180a81222: 488bcb mov rcx, rbx
0x180a81225: 498b80c0030000 mov rax, qword ptr [r8 + 0x3c0]
0x180a8122c: 4d8b80c8030000 mov r8, qword ptr [r8 + 0x3c8]
0x180a81233: ffd0 call rax
0x180a81235: 4c8b056c003308 mov r8, qword ptr [rip + 0x833006c]
0x180a8123c: 488bce mov rcx, rsi
0x180a8123f: 8b93d4000000 mov edx, dword ptr [rbx + 0xd4]
0x180a81245: e83612ce03 call 0x184762480
0x180a8124a: 440f289c24c0000000 movaps xmm11, xmmword ptr [rsp + 0xc0]
0x180a81253: 488bc6 mov rax, rsi
0x180a81256: 488bb42430010000 mov rsi, qword ptr [rsp + 0x130]
0x180a8125e: 440f289424d0000000 movaps xmm10, xmmword ptr [rsp + 0xd0]
0x180a81267: 440f288c24e0000000 movaps xmm9, xmmword ptr [rsp + 0xe0]
0x180a81270: 440f288424f0000000 movaps xmm8, xmmword ptr [rsp + 0xf0]
0x180a81279: 0f28bc2400010000 movaps xmm7, xmmword ptr [rsp + 0x100]
0x180a81281: 488bbc2438010000 mov rdi, qword ptr [rsp + 0x138]
0x180a81289: 440f28a424b0000000 movaps xmm12, xmmword ptr [rsp + 0xb0]
0x180a81292: 440f28ac24a0000000 movaps xmm13, xmmword ptr [rsp + 0xa0]
0x180a8129b: 0f28b42410010000 movaps xmm6, xmmword ptr [rsp + 0x110]
0x180a812a3: 4881c420010000 add rsp, 0x120
0x180a812aa: 5b pop rbx
0x180a812ab: c3 ret
; Continuation of Torappu.Battle.NearestRangeSelector.DoFindTargets_DISPOSE #77015; VA=0x180a812ac
0x180a812ac: 4533c9 xor r9d, r9d
0x180a812af: 66490f7ef0 movq r8, xmm6
0x180a812b4: 488bd3 mov rdx, rbx
0x180a812b7: 0f28b42410010000 movaps xmm6, xmmword ptr [rsp + 0x110]
0x180a812bf: 4881c420010000 add rsp, 0x120
0x180a812c6: 5b pop rbx
0x180a812c7: e9c4de9f02 jmp 0x18347f190 ; XLua.DelegateBridge.__Gen_Delegate_Imp3761
; Continuation of Torappu.Battle.NearestRangeSelector.DoFindTargets_DISPOSE #77015; VA=0x180a812cc
0x180a812cc: e89f53a2ff call 0x1804a6670
0x180a812d1: cc int3
; Continuation of Torappu.Battle.NearestRangeSelector.DoFindTargets_DISPOSE #77015; VA=0x180a812d2
0x180a812d2: cc int3
0x180a812d3: cc int3
0x180a812d4: cc int3
0x180a812d5: cc int3
0x180a812d6: cc int3
0x180a812d7: cc int3
0x180a812d8: cc int3
0x180a812d9: cc int3
0x180a812da: cc int3
0x180a812db: cc int3
0x180a812dc: cc int3
0x180a812dd: cc int3
0x180a812de: cc int3
0x180a812df: cc int3
