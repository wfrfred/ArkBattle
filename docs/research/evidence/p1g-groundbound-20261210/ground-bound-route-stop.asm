0x180af3a92: 41c60601 mov byte ptr [r14], 1
0x180af3a96: 803d98935f0800 cmp byte ptr [rip + 0x85f9398], 0
0x180af3a9d: 7513 jne 0x180af3ab2
0x180af3a9f: 488d0d3a6d2208 lea rcx, [rip + 0x8226d3a]
0x180af3aa6: e8152a9bff call 0x1804a64c0
0x180af3aab: c60583935f0801 mov byte ptr [rip + 0x85f9383], 1
0x180af3ab2: 488b05276d2208 mov rax, qword ptr [rip + 0x8226d27]
0x180af3ab9: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180af3ac0: f30f104904 movss xmm1, dword ptr [rcx + 4]
0x180af3ac5: f30f1001 movss xmm0, dword ptr [rcx]
0x180af3ac9: 0f14c1 unpcklps xmm0, xmm1
0x180af3acc: 66480f7ec0 movq rax, xmm0
0x180af3ad1: eba1 jmp 0x180af3a74
