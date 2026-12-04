; Torappu.Battle.Attributes.GetAbnormalFlag metadata=65747 VA=0x1806836d0
0x1806836d0: mov qword ptr [rsp + 8], rbx
0x1806836d5: push rdi
0x1806836d6: sub rsp, 0x20
0x1806836da: cmp byte ptr [rip + 0x8a6a47f], 0
0x1806836e1: mov edi, edx
0x1806836e3: mov rbx, rcx
0x1806836e6: jne 0x1806836fb
0x1806836e8: lea rcx, [rip + 0x870b111]
0x1806836ef: call 0x1804a64c0
0x1806836f4: mov byte ptr [rip + 0x8a6a465], 1
0x1806836fb: mov rdx, qword ptr [rip + 0x870b0fe]
0x180683702: mov ecx, edi
0x180683704: call 0x18479dcd0
0x180683709: mov rdx, qword ptr [rbx + 0x28]
0x18068370d: test rdx, rdx
0x180683710: je 0x1806837a5
0x180683716: cmp eax, dword ptr [rdx + 0x18]
0x180683719: jae 0x1806837ab
0x18068371f: movsxd rcx, eax
0x180683722: cmp word ptr [rdx + rcx*2 + 0x20], 0
0x180683728: jg 0x18068374f
0x18068372a: mov rcx, qword ptr [rbx + 0x20]
0x18068372e: test rcx, rcx
0x180683731: je 0x1806837a5
0x180683733: cmp eax, dword ptr [rcx + 0x18]
0x180683736: jae 0x1806837ab
0x180683738: cdqe
0x18068373a: cmp word ptr [rcx + rax*2 + 0x20], 0
0x180683740: jle 0x18068374f
0x180683742: mov al, 1
0x180683744: mov rbx, qword ptr [rsp + 0x30]
0x180683749: add rsp, 0x20
0x18068374d: pop rdi
0x18068374e: ret
0x18068374f: mov rbx, qword ptr [rbx + 0x50]
0x180683753: test rbx, rbx
0x180683756: je 0x1806837a5
0x180683758: cmp byte ptr [rip + 0x8a6a410], 0
0x18068375f: jne 0x180683774
0x180683761: lea rcx, [rip + 0x870b098]
0x180683768: call 0x1804a64c0
0x18068376d: mov byte ptr [rip + 0x8a6a3fb], 1
0x180683774: mov rdx, qword ptr [rip + 0x870b085]
0x18068377b: mov ecx, edi
0x18068377d: mov rbx, qword ptr [rbx + 0x28]
0x180683781: call 0x18479dcd0
0x180683786: and eax, 0x3f
0x180683789: mov edx, 1
0x18068378e: movzx ecx, al
0x180683791: shl rdx, cl
0x180683794: test rbx, rdx
0x180683797: mov rbx, qword ptr [rsp + 0x30]
0x18068379c: setg al
0x18068379f: add rsp, 0x20
0x1806837a3: pop rdi
0x1806837a4: ret
0x1806837a5: call 0x1804a6670
0x1806837aa: int3
0x1806837ab: call 0x1804a6660
0x1806837b0: int3
