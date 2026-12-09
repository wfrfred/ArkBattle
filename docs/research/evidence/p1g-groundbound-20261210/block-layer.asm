0x180af2679: 33d2 xor edx, edx
0x180af267b: 488bcf mov rcx, rdi
0x180af267e: e86d3cc5ff call 0x1807462f0 ; Torappu.Battle.Entity.get_changeableMotionMode
0x180af2683: 488b0b mov rcx, qword ptr [rbx]
0x180af2686: 8bf8 mov edi, eax
0x180af2688: 8b911c010000 mov edx, dword ptr [rcx + 0x11c]
0x180af268e: 83c2a0 add edx, -0x60
0x180af2691: 83fa12 cmp edx, 0x12
0x180af2694: 774d ja 0x180af26e3
0x180af2696: 4863ca movsxd rcx, edx
0x180af2699: 8b948e7827af00 mov edx, dword ptr [rsi + rcx*4 + 0xaf2778]
0x180af26a0: 4803d6 add rdx, rsi
0x180af26a3: ffe2 jmp rdx
0x180af26a5: 33d2 xor edx, edx
0x180af26a7: 488bcb mov rcx, rbx
0x180af26aa: e881380000 call 0x180af5f30 ; Torappu.Battle.Enemy.get_blockMode
0x180af26af: 488b742430 mov rsi, qword ptr [rsp + 0x30]
0x180af26b4: 3bf8 cmp edi, eax
0x180af26b6: 0f94c0 sete al
0x180af26b9: 488b5c2438 mov rbx, qword ptr [rsp + 0x38]
0x180af26be: 4883c420 add rsp, 0x20
0x180af26c2: 5f pop rdi
0x180af26c3: c3 ret
