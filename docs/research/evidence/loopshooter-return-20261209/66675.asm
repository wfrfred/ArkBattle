; Torappu.Battle.Buff.OnOutputDamage metadata=66675 VA=0x1806c5770 token=0x6010474
0x1806c5770: 48895c2408 mov qword ptr [rsp + 8], rbx
0x1806c5775: 57 push rdi
0x1806c5776: 4881ec30020000 sub rsp, 0x230
0x1806c577d: 803d1586a20800 cmp byte ptr [rip + 0x8a28615], 0
0x1806c5784: 488bda mov rbx, rdx
0x1806c5787: 488bf9 mov rdi, rcx
0x1806c578a: 7513 jne 0x1806c579f
0x1806c578c: 488d0d3d395e08 lea rcx, [rip + 0x85e393d]
0x1806c5793: e8280ddeff call 0x1804a64c0
0x1806c5798: c605fa85a20801 mov byte ptr [rip + 0x8a285fa], 1
0x1806c579f: 488b052a395e08 mov rax, qword ptr [rip + 0x85e392a]
0x1806c57a6: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x1806c57ad: 750f jne 0x1806c57be
0x1806c57af: 488bc8 mov rcx, rax
0x1806c57b2: e8490fdeff call 0x1804a6700
0x1806c57b7: 488b0512395e08 mov rax, qword ptr [rip + 0x85e3912]
0x1806c57be: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x1806c57c5: 488b8808040000 mov rcx, qword ptr [rax + 0x408]
0x1806c57cc: 4885c9 test rcx, rcx
0x1806c57cf: 0f852c010000 jne 0x1806c5901
0x1806c57d5: 4533c0 xor r8d, r8d
0x1806c57d8: ba0b000000 mov edx, 0xb
0x1806c57dd: 488bcf mov rcx, rdi
0x1806c57e0: e8db6c0000 call 0x1806cc4c0 ; Torappu.Battle.Buff._IsActionValid
0x1806c57e5: 84c0 test al, al
0x1806c57e7: 0f8422010000 je 0x1806c590f
0x1806c57ed: 41b101 mov r9b, 1
0x1806c57f0: 48c744242000000000 mov qword ptr [rsp + 0x20], 0
0x1806c57f9: 41b80b000000 mov r8d, 0xb
0x1806c57ff: 488d8c2430010000 lea rcx, [rsp + 0x130]
0x1806c5807: 488bd7 mov rdx, rdi
0x1806c580a: e8218a0000 call 0x1806ce230 ; Torappu.Battle.Buff._RunActions
0x1806c580f: 488d4c2430 lea rcx, [rsp + 0x30]
0x1806c5814: ba02000000 mov edx, 2
0x1806c5819: 0f1f8000000000 nop dword ptr [rax]
0x1806c5820: 488d8980000000 lea rcx, [rcx + 0x80]
0x1806c5827: 0f1000 movups xmm0, xmmword ptr [rax]
0x1806c582a: 0f104810 movups xmm1, xmmword ptr [rax + 0x10]
0x1806c582e: 488d8080000000 lea rax, [rax + 0x80]
0x1806c5835: 0f114180 movups xmmword ptr [rcx - 0x80], xmm0
0x1806c5839: 0f1040a0 movups xmm0, xmmword ptr [rax - 0x60]
0x1806c583d: 0f114990 movups xmmword ptr [rcx - 0x70], xmm1
0x1806c5841: 0f1048b0 movups xmm1, xmmword ptr [rax - 0x50]
0x1806c5845: 0f1141a0 movups xmmword ptr [rcx - 0x60], xmm0
0x1806c5849: 0f1040c0 movups xmm0, xmmword ptr [rax - 0x40]
0x1806c584d: 0f1149b0 movups xmmword ptr [rcx - 0x50], xmm1
0x1806c5851: 0f1048d0 movups xmm1, xmmword ptr [rax - 0x30]
0x1806c5855: 0f1141c0 movups xmmword ptr [rcx - 0x40], xmm0
0x1806c5859: 0f1040e0 movups xmm0, xmmword ptr [rax - 0x20]
0x1806c585d: 0f1149d0 movups xmmword ptr [rcx - 0x30], xmm1
0x1806c5861: 0f1048f0 movups xmm1, xmmword ptr [rax - 0x10]
0x1806c5865: 0f1141e0 movups xmmword ptr [rcx - 0x20], xmm0
0x1806c5869: 0f1149f0 movups xmmword ptr [rcx - 0x10], xmm1
0x1806c586d: 4883ea01 sub rdx, 1
0x1806c5871: 75ad jne 0x1806c5820
0x1806c5873: 0f28442450 movaps xmm0, xmmword ptr [rsp + 0x50]
0x1806c5878: 488bcb mov rcx, rbx
0x1806c587b: 0f284c2460 movaps xmm1, xmmword ptr [rsp + 0x60]
0x1806c5880: 0f1103 movups xmmword ptr [rbx], xmm0
0x1806c5883: 0f28442470 movaps xmm0, xmmword ptr [rsp + 0x70]
0x1806c5888: 0f114b10 movups xmmword ptr [rbx + 0x10], xmm1
0x1806c588c: 0f288c2480000000 movaps xmm1, xmmword ptr [rsp + 0x80]
0x1806c5894: 0f114320 movups xmmword ptr [rbx + 0x20], xmm0
0x1806c5898: 0f28842490000000 movaps xmm0, xmmword ptr [rsp + 0x90]
0x1806c58a0: 0f114b30 movups xmmword ptr [rbx + 0x30], xmm1
0x1806c58a4: 0f288c24a0000000 movaps xmm1, xmmword ptr [rsp + 0xa0]
0x1806c58ac: 0f114340 movups xmmword ptr [rbx + 0x40], xmm0
0x1806c58b0: 0f288424b0000000 movaps xmm0, xmmword ptr [rsp + 0xb0]
0x1806c58b8: 0f114b50 movups xmmword ptr [rbx + 0x50], xmm1
0x1806c58bc: 0f288c24c0000000 movaps xmm1, xmmword ptr [rsp + 0xc0]
0x1806c58c4: 0f114360 movups xmmword ptr [rbx + 0x60], xmm0
0x1806c58c8: 0f288424d0000000 movaps xmm0, xmmword ptr [rsp + 0xd0]
0x1806c58d0: 0f114b70 movups xmmword ptr [rbx + 0x70], xmm1
0x1806c58d4: f20f108c24e0000000 movsd xmm1, qword ptr [rsp + 0xe0]
0x1806c58dd: 0f118380000000 movups xmmword ptr [rbx + 0x80], xmm0
0x1806c58e4: f20f118b90000000 movsd qword ptr [rbx + 0x90], xmm1
0x1806c58ec: 488b9c2440020000 mov rbx, qword ptr [rsp + 0x240]
0x1806c58f4: 4881c430020000 add rsp, 0x230
0x1806c58fb: 5f pop rdi
0x1806c58fc: e99f06deff jmp 0x1804a5fa0
0x1806c5901: 4533c9 xor r9d, r9d
0x1806c5904: 4c8bc3 mov r8, rbx
0x1806c5907: 488bd7 mov rdx, rdi
0x1806c590a: e82118d202 call 0x1833e7130 ; XLua.DelegateBridge.__Gen_Delegate_Imp2799
0x1806c590f: 488b9c2440020000 mov rbx, qword ptr [rsp + 0x240]
0x1806c5917: 4881c430020000 add rsp, 0x230
0x1806c591e: 5f pop rdi
0x1806c591f: c3 ret
