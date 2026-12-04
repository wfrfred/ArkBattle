0x1806c13c0: mov qword ptr [rsp + 8], rbx
0x1806c13c5: push rdi
0x1806c13c6: sub rsp, 0x20
0x1806c13ca: cmp byte ptr [rip + 0x8a2c98d], 0
0x1806c13d1: mov rdi, rcx
0x1806c13d4: movsxd rbx, edx
0x1806c13d7: jne 0x1806c13f8
0x1806c13d9: lea rcx, [rip + 0x85e7cf0]
0x1806c13e0: call 0x1804a64c0
0x1806c13e5: lea rcx, [rip + 0x866cf14]
0x1806c13ec: call 0x1804a64c0
0x1806c13f1: mov byte ptr [rip + 0x8a2c966], 1
0x1806c13f8: mov rax, qword ptr [rip + 0x85e7cd1]
0x1806c13ff: cmp dword ptr [rax + 0xe0], 0
0x1806c1406: jne 0x1806c1417
0x1806c1408: mov rcx, rax
0x1806c140b: call 0x1804a6700
0x1806c1410: mov rax, qword ptr [rip + 0x85e7cb9]
0x1806c1417: mov rax, qword ptr [rax + 0xb8]
0x1806c141e: mov rcx, qword ptr [rax + 0x230]
0x1806c1425: test rcx, rcx
0x1806c1428: jne 0x1806c14bb
0x1806c142e: xor edx, edx
0x1806c1430: mov rcx, rdi
0x1806c1433: call 0x1806cfe30 ; Torappu.Battle.Buff.get_isEnabled
0x1806c1438: test al, al
0x1806c143a: je 0x1806c1493
0x1806c143c: mov rax, qword ptr [rdi + 0x68]
0x1806c1440: test rax, rax
0x1806c1443: je 0x1806c14d9
0x1806c1449: cmp ebx, dword ptr [rax + 0x18]
0x1806c144c: jae 0x1806c14d3
0x1806c1452: mov rcx, qword ptr [rip + 0x866cea7]
0x1806c1459: mov rbx, qword ptr [rax + rbx*8 + 0x20]
0x1806c145e: mov edi, dword ptr [rdi + 0x9c]
0x1806c1464: cmp dword ptr [rcx + 0xe0], 0
0x1806c146b: jne 0x1806c1472
0x1806c146d: call 0x1804a6700
0x1806c1472: xor edx, edx
0x1806c1474: mov ecx, edi
0x1806c1476: call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806c147b: xor r8d, r8d
0x1806c147e: mov rdx, rax
0x1806c1481: mov rcx, rbx
0x1806c1484: mov rbx, qword ptr [rsp + 0x30]
0x1806c1489: add rsp, 0x20
0x1806c148d: pop rdi
0x1806c148e: jmp 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806c1493: mov rcx, qword ptr [rip + 0x866ce66]
0x1806c149a: cmp dword ptr [rcx + 0xe0], 0
0x1806c14a1: jne 0x1806c14a8
0x1806c14a3: call 0x1804a6700
0x1806c14a8: xor edx, edx
0x1806c14aa: xor ecx, ecx
0x1806c14ac: mov rbx, qword ptr [rsp + 0x30]
0x1806c14b1: add rsp, 0x20
0x1806c14b5: pop rdi
0x1806c14b6: jmp 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806c14bb: xor r9d, r9d
0x1806c14be: mov r8d, ebx
0x1806c14c1: mov rdx, rdi
0x1806c14c4: mov rbx, qword ptr [rsp + 0x30]
0x1806c14c9: add rsp, 0x20
0x1806c14cd: pop rdi
0x1806c14ce: jmp 0x18340fca0
0x1806c14d3: call 0x1804a6660
0x1806c14d8: int3
0x1806c14d9: call 0x1804a6670
0x1806c14de: int3
