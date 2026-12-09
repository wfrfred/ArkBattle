0x180af26c4: 33d2 xor edx, edx
0x180af26c6: 488bcb mov rcx, rbx
0x180af26c9: e8627bfdff call 0x180aca230 ; Torappu.Battle.Character.get_blockMode
0x180af26ce: 488b742430 mov rsi, qword ptr [rsp + 0x30]
0x180af26d3: 3bf8 cmp edi, eax
0x180af26d5: 0f94c0 sete al
0x180af26d8: 488b5c2438 mov rbx, qword ptr [rsp + 0x38]
0x180af26dd: 4883c420 add rsp, 0x20
0x180af26e1: 5f pop rdi
0x180af26e2: c3 ret
