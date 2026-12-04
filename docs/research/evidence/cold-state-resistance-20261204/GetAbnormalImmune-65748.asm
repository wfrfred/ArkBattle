; Torappu.Battle.Attributes.GetAbnormalImmune metadata=65748 VA=0x1806837c0
0x1806837c0: mov qword ptr [rsp + 8], rbx
0x1806837c5: push rdi
0x1806837c6: sub rsp, 0x20
0x1806837ca: cmp byte ptr [rip + 0x8a6a390], 0
0x1806837d1: mov edi, edx
0x1806837d3: mov rbx, rcx
0x1806837d6: jne 0x1806837eb
0x1806837d8: lea rcx, [rip + 0x870b021]
0x1806837df: call 0x1804a64c0
0x1806837e4: mov byte ptr [rip + 0x8a6a376], 1
0x1806837eb: mov rdx, qword ptr [rip + 0x870b00e]
0x1806837f2: mov ecx, edi
0x1806837f4: mov rbx, qword ptr [rbx + 0x28]
0x1806837f8: call 0x18479dcd0
0x1806837fd: test rbx, rbx
0x180683800: je 0x18068381d
0x180683802: cmp eax, dword ptr [rbx + 0x18]
0x180683805: jae 0x180683823
0x180683807: cdqe
0x180683809: cmp word ptr [rbx + rax*2 + 0x20], 0
0x18068380f: mov rbx, qword ptr [rsp + 0x30]
0x180683814: setg al
0x180683817: add rsp, 0x20
0x18068381b: pop rdi
0x18068381c: ret
0x18068381d: call 0x1804a6670
0x180683822: int3
0x180683823: call 0x1804a6660
0x180683828: int3
