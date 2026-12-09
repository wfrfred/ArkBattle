; Torappu.Battle.NearestRangeSelector._CompareTarget metadata=77016 VA=0x180a81470 token=0x6012cd9
0x180a81470: 48895c2410 mov qword ptr [rsp + 0x10], rbx
0x180a81475: 4889742418 mov qword ptr [rsp + 0x18], rsi
0x180a8147a: 4156 push r14
0x180a8147c: 4883ec60 sub rsp, 0x60
0x180a81480: 803da0ea660800 cmp byte ptr [rip + 0x866eaa0], 0
0x180a81487: 4d8bf0 mov r14, r8
0x180a8148a: 488bf2 mov rsi, rdx
0x180a8148d: 488bd9 mov rbx, rcx
0x180a81490: 751f jne 0x180a814b1
0x180a81492: 488d0ddf0f3208 lea rcx, [rip + 0x8320fdf]
0x180a81499: e82250a2ff call 0x1804a64c0
0x180a8149e: 488d0d13d01f08 lea rcx, [rip + 0x81fd013]
0x180a814a5: e81650a2ff call 0x1804a64c0
0x180a814aa: c60576ea660801 mov byte ptr [rip + 0x866ea76], 1
0x180a814b1: 488b0500d01f08 mov rax, qword ptr [rip + 0x81fd000]
0x180a814b8: 4c8b80b8000000 mov r8, qword ptr [rax + 0xb8]
0x180a814bf: 498b4838 mov rcx, qword ptr [r8 + 0x38]
0x180a814c3: 4885c9 test rcx, rcx
0x180a814c6: 0f85de010000 jne 0x180a816aa
; Continuation of Torappu.Battle.NearestRangeSelector._CompareTarget #77016; VA=0x180a814cc
0x180a814cc: 0f29742450 movaps xmmword ptr [rsp + 0x50], xmm6
0x180a814d1: 4885f6 test rsi, rsi
0x180a814d4: 0f84fb010000 je 0x180a816d5
0x180a814da: 33d2 xor edx, edx
0x180a814dc: 488bce mov rcx, rsi
0x180a814df: e84cf10c00 call 0x180b50630 ; Torappu.Battle.VisualObject.get_mapPosition
0x180a814e4: 4889442430 mov qword ptr [rsp + 0x30], rax
0x180a814e9: f30f10442430 movss xmm0, dword ptr [rsp + 0x30]
0x180a814ef: f30f10742434 movss xmm6, dword ptr [rsp + 0x34]
0x180a814f5: f30f5c83d8000000 subss xmm0, dword ptr [rbx + 0xd8]
0x180a814fd: f30f5cb3dc000000 subss xmm6, dword ptr [rbx + 0xdc]
0x180a81505: f30f59f6 mulss xmm6, xmm6
0x180a81509: f30f59c0 mulss xmm0, xmm0
0x180a8150d: f30f58f0 addss xmm6, xmm0
0x180a81511: 4d85f6 test r14, r14
0x180a81514: 0f84bb010000 je 0x180a816d5
0x180a8151a: 33d2 xor edx, edx
0x180a8151c: 0f297c2440 movaps xmmword ptr [rsp + 0x40], xmm7
0x180a81521: 498bce mov rcx, r14
0x180a81524: e807f10c00 call 0x180b50630 ; Torappu.Battle.VisualObject.get_mapPosition
0x180a81529: 4889442430 mov qword ptr [rsp + 0x30], rax
0x180a8152e: f30f10442430 movss xmm0, dword ptr [rsp + 0x30]
0x180a81534: f30f107c2434 movss xmm7, dword ptr [rsp + 0x34]
0x180a8153a: f30f5c83d8000000 subss xmm0, dword ptr [rbx + 0xd8]
0x180a81542: f30f5cbbdc000000 subss xmm7, dword ptr [rbx + 0xdc]
0x180a8154a: 488b0d270f3208 mov rcx, qword ptr [rip + 0x8320f27]
0x180a81551: f30f59ff mulss xmm7, xmm7
0x180a81555: f30f59c0 mulss xmm0, xmm0
0x180a81559: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180a81560: f30f58f8 addss xmm7, xmm0
0x180a81564: 7505 jne 0x180a8156b
0x180a81566: e89551a2ff call 0x1804a6700
0x180a8156b: 4533c0 xor r8d, r8d
0x180a8156e: 48897c2470 mov qword ptr [rsp + 0x70], rdi
0x180a81573: 0f28cf movaps xmm1, xmm7
0x180a81576: 0f28c6 movaps xmm0, xmm6
0x180a81579: e85225fc05 call 0x186a43ad0 ; Torappu.MathUtil.LT
0x180a8157e: 84c0 test al, al
0x180a81580: 0f851d010000 jne 0x180a816a3
0x180a81586: 488b0deb0e3208 mov rcx, qword ptr [rip + 0x8320eeb]
0x180a8158d: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180a81594: 7505 jne 0x180a8159b
0x180a81596: e86551a2ff call 0x1804a6700
0x180a8159b: 4533c0 xor r8d, r8d
0x180a8159e: 0f28cf movaps xmm1, xmm7
0x180a815a1: 0f28c6 movaps xmm0, xmm6
0x180a815a4: e80719fc05 call 0x186a42eb0 ; Torappu.MathUtil.GT
0x180a815a9: 84c0 test al, al
0x180a815ab: 0f85ca000000 jne 0x180a8167b
0x180a815b1: 3805b9a86a08 cmp byte ptr [rip + 0x86aa8b9], al
0x180a815b7: 7608 jbe 0x180a815c1
0x180a815b9: 488b0e mov rcx, qword ptr [rsi]
0x180a815bc: e8fffc9dff call 0x1804612c0
0x180a815c1: 488b16 mov rdx, qword ptr [rsi]
0x180a815c4: 488bce mov rcx, rsi
0x180a815c7: 488b8240040000 mov rax, qword ptr [rdx + 0x440]
0x180a815ce: 488b9248040000 mov rdx, qword ptr [rdx + 0x448]
0x180a815d5: ffd0 call rax
0x180a815d7: 803d92a86a0800 cmp byte ptr [rip + 0x86aa892], 0
0x180a815de: 488bd8 mov rbx, rax
0x180a815e1: 7608 jbe 0x180a815eb
0x180a815e3: 498b0e mov rcx, qword ptr [r14]
0x180a815e6: e8d5fc9dff call 0x1804612c0
0x180a815eb: 498b16 mov rdx, qword ptr [r14]
0x180a815ee: 498bce mov rcx, r14
0x180a815f1: 488b8240040000 mov rax, qword ptr [rdx + 0x440]
0x180a815f8: 488b9248040000 mov rdx, qword ptr [rdx + 0x448]
0x180a815ff: ffd0 call rax
0x180a81601: 488b0d700e3208 mov rcx, qword ptr [rip + 0x8320e70]
0x180a81608: 488bf8 mov rdi, rax
0x180a8160b: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180a81612: 7505 jne 0x180a81619
0x180a81614: e8e750a2ff call 0x1804a6700
0x180a81619: 4533c0 xor r8d, r8d
0x180a8161c: 488bd7 mov rdx, rdi
0x180a8161f: 488bcb mov rcx, rbx
0x180a81622: e89918fc05 call 0x186a42ec0 ; Torappu.MathUtil.GT
0x180a81627: 84c0 test al, al
0x180a81629: 7578 jne 0x180a816a3
0x180a8162b: b930000000 mov ecx, 0x30
0x180a81630: 488bd6 mov rdx, rsi
0x180a81633: e8d83f58ff call 0x180005610
0x180a81638: b930000000 mov ecx, 0x30
0x180a8163d: 498bd6 mov rdx, r14
0x180a81640: 488bd8 mov rbx, rax
0x180a81643: e8c83f58ff call 0x180005610
0x180a81648: 488b0d290e3208 mov rcx, qword ptr [rip + 0x8320e29]
0x180a8164f: 488bf8 mov rdi, rax
0x180a81652: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180a81659: 7505 jne 0x180a81660
0x180a8165b: e8a050a2ff call 0x1804a6700
0x180a81660: 4533c0 xor r8d, r8d
0x180a81663: 488bd7 mov rdx, rdi
0x180a81666: 488bcb mov rcx, rbx
0x180a81669: e8a223fc05 call 0x186a43a10 ; Torappu.MathUtil.LT
0x180a8166e: 84c0 test al, al
0x180a81670: 7509 jne 0x180a8167b
0x180a81672: 418b4618 mov eax, dword ptr [r14 + 0x18]
0x180a81676: 394618 cmp dword ptr [rsi + 0x18], eax
0x180a81679: 7228 jb 0x180a816a3
0x180a8167b: b801000000 mov eax, 1
0x180a81680: 488b7c2470 mov rdi, qword ptr [rsp + 0x70]
0x180a81685: 0f287c2440 movaps xmm7, xmmword ptr [rsp + 0x40]
0x180a8168a: 0f28742450 movaps xmm6, xmmword ptr [rsp + 0x50]
0x180a8168f: 488b5c2478 mov rbx, qword ptr [rsp + 0x78]
0x180a81694: 488bb42480000000 mov rsi, qword ptr [rsp + 0x80]
0x180a8169c: 4883c460 add rsp, 0x60
0x180a816a0: 415e pop r14
0x180a816a2: c3 ret
; Continuation of Torappu.Battle.NearestRangeSelector._CompareTarget #77016; VA=0x180a816a3
0x180a816a3: b8ffffffff mov eax, 0xffffffff
0x180a816a8: ebd6 jmp 0x180a81680
; Continuation of Torappu.Battle.NearestRangeSelector._CompareTarget #77016; VA=0x180a816aa
0x180a816aa: 4d8bce mov r9, r14
0x180a816ad: 48c744242000000000 mov qword ptr [rsp + 0x20], 0
0x180a816b6: 4c8bc6 mov r8, rsi
0x180a816b9: 488bd3 mov rdx, rbx
0x180a816bc: e85fd99202 call 0x1833af020 ; XLua.DelegateBridge.__Gen_Delegate_Imp242
0x180a816c1: 488b5c2478 mov rbx, qword ptr [rsp + 0x78]
0x180a816c6: 488bb42480000000 mov rsi, qword ptr [rsp + 0x80]
0x180a816ce: 4883c460 add rsp, 0x60
0x180a816d2: 415e pop r14
0x180a816d4: c3 ret
; Continuation of Torappu.Battle.NearestRangeSelector._CompareTarget #77016; VA=0x180a816d5
0x180a816d5: e8964fa2ff call 0x1804a6670
0x180a816da: cc int3
; Continuation of Torappu.Battle.NearestRangeSelector._CompareTarget #77016; VA=0x180a816db
0x180a816db: cc int3
0x180a816dc: cc int3
0x180a816dd: cc int3
0x180a816de: cc int3
0x180a816df: cc int3
