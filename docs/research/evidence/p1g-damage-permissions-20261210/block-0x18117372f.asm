0x18117372f: mov qword ptr [rsp + 0x120], rdi
0x181173737: lea rcx, [rsp + 0x40]
0x18117373c: mov qword ptr [rsp + 0x138], r14
0x181173744: xor edx, edx
0x181173746: movaps xmmword ptr [rsp + 0xe0], xmm6
0x18117374e: call 0x180954e20 ; Torappu.Battle.Modifier.get_isCancelled
0x181173753: test al, al
0x181173755: je 0x181173780
0x181173757: mov rcx, qword ptr [rip + 0x7ad44ea]
0x18117375e: cmp dword ptr [rcx + 0xe0], 0
0x181173765: jne 0x18117376c
0x181173767: call 0x1804a6700
0x18117376c: xor edx, edx
0x18117376e: lea rcx, [rsp + 0x40]
0x181173773: call 0x1809550f0 ; Torappu.Battle.Modifier.get_isDamage
0x181173778: test al, al
0x18117377a: jne 0x181173866
0x181173780: cmp byte ptr [r15 + 0x10], 0
0x181173785: je 0x1811737be
0x181173787: mov rcx, qword ptr [rip + 0x7ad44ba]
0x18117378e: cmp dword ptr [rcx + 0xe0], 0
0x181173795: jne 0x18117379c
0x181173797: call 0x1804a6700
0x18117379c: xor edx, edx
0x18117379e: lea rcx, [rsp + 0x40]
0x1811737a3: call 0x180954940 ; Torappu.Battle.Modifier.get_damageType
0x1811737a8: mov edx, dword ptr [r15 + 0x14]
0x1811737ac: xor r8d, r8d
0x1811737af: mov ecx, eax
0x1811737b1: call 0x186a85f90 ; Torappu.Misc.IndexBelongToBinaryMask
0x1811737b6: test al, al
0x1811737b8: je 0x181173866
0x1811737be: cmp byte ptr [r15 + 0x18], 0
0x1811737c3: je 0x1811737fe
0x1811737c5: mov rcx, qword ptr [rip + 0x7ad447c]
0x1811737cc: cmp dword ptr [rcx + 0xe0], 0
0x1811737d3: jne 0x1811737da
0x1811737d5: call 0x1804a6700
0x1811737da: xor edx, edx
0x1811737dc: lea rcx, [rsp + 0x40]
0x1811737e1: call 0x180954670 ; Torappu.Battle.Modifier.get_applyWay
0x1811737e6: mov edi, dword ptr [r15 + 0x1c]
0x1811737ea: lea rcx, [rsp + 0x40]
0x1811737ef: xor edx, edx
0x1811737f1: mov ebx, eax
0x1811737f3: call 0x180954670 ; Torappu.Battle.Modifier.get_applyWay
0x1811737f8: and edi, ebx
0x1811737fa: cmp edi, eax
0x1811737fc: jne 0x181173866
0x1811737fe: cmp byte ptr [r15 + 0x20], 0
0x181173803: je 0x181173835
0x181173805: mov rcx, qword ptr [r15 + 0x28]
0x181173809: xor edx, edx
0x18117380b: call 0x1861155e0 ; System.String.IsNullOrEmpty
0x181173810: test al, al
0x181173812: jne 0x181173835
0x181173814: mov rcx, qword ptr [r13 + 0x78]
0x181173818: test rcx, rcx
0x18117381b: je 0x181173c31
0x181173821: mov r8, qword ptr [rip + 0x7bdb348]
0x181173828: mov rdx, qword ptr [r15 + 0x28]
0x18117382c: call 0x18500ff30
0x181173831: test al, al
0x181173833: je 0x181173866
0x181173835: cmp byte ptr [r15 + 0x31], 0
0x18117383a: je 0x181173897
0x18117383c: cmp qword ptr [r13 + 0x10], 0
0x181173841: jne 0x181173897
0x181173843: mov rcx, qword ptr [rip + 0x7b09886]
0x18117384a: cmp dword ptr [rcx + 0xe0], 0
0x181173851: jne 0x181173858
0x181173853: call 0x1804a6700
0x181173858: mov rcx, qword ptr [rip + 0x7b4c139]
0x18117385f: xor edx, edx
0x181173861: call 0x186a3b770 ; UnityEngine.DLog.LogError
0x181173866: xor al, al
0x181173868: mov r14, qword ptr [rsp + 0x138]
0x181173870: mov rdi, qword ptr [rsp + 0x120]
0x181173878: movaps xmm6, xmmword ptr [rsp + 0xe0]
