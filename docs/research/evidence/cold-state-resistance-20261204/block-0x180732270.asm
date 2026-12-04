0x180732270: mov qword ptr [rsp + 8], rbx
0x180732275: mov qword ptr [rsp + 0x10], rbp
0x18073227a: mov qword ptr [rsp + 0x18], rsi
0x18073227f: push rdi
0x180732280: sub rsp, 0x70
0x180732284: cmp byte ptr [rip + 0x89bbfde], 0
0x18073228b: mov rbx, r9
0x18073228e: mov rsi, r8
0x180732291: mov rdi, rdx
0x180732294: mov rbp, rcx
0x180732297: jne 0x1807322ac
0x180732299: lea rcx, [rip + 0x85e1b98]
0x1807322a0: call 0x1804a64c0
0x1807322a5: mov byte ptr [rip + 0x89bbfbd], 1
0x1807322ac: mov rax, qword ptr [rip + 0x85e1b85]
0x1807322b3: xorps xmm0, xmm0
0x1807322b6: movups xmmword ptr [rsp + 0x50], xmm0
0x1807322bb: cmp dword ptr [rax + 0xe0], 0
0x1807322c2: jne 0x1807322d3
0x1807322c4: mov rcx, rax
0x1807322c7: call 0x1804a6700
0x1807322cc: mov rax, qword ptr [rip + 0x85e1b65]
0x1807322d3: mov rax, qword ptr [rax + 0xb8]
0x1807322da: mov rcx, qword ptr [rax + 0x5f0]
0x1807322e1: test rcx, rcx
0x1807322e4: jne 0x180732344
0x1807322e6: xor r9d, r9d
0x1807322e9: lea rdx, [rsp + 0x50]
0x1807322ee: xor r8d, r8d
0x1807322f1: mov rcx, rdi
0x1807322f4: call 0x180b71cd0 ; Torappu.Battle.BuffDBUtil.TryGetBuff
0x1807322f9: test al, al
0x1807322fb: je 0x180732381
0x180732301: movaps xmm0, xmmword ptr [rsp + 0x50]
0x180732306: lea rdx, [rsp + 0x60]
0x18073230b: xor eax, eax
0x18073230d: movdqa xmmword ptr [rsp + 0x60], xmm0
0x180732313: mov qword ptr [rsp + 0x40], rax
0x180732318: mov r9, rbx
0x18073231b: mov qword ptr [rsp + 0x38], rax
0x180732320: mov r8, rsi
0x180732323: mov qword ptr [rsp + 0x30], rax
0x180732328: mov rcx, rbp
0x18073232b: mov qword ptr [rsp + 0x28], rax
0x180732330: mov rax, qword ptr [rsp + 0xa0]
0x180732338: mov qword ptr [rsp + 0x20], rax
0x18073233d: call 0x180732b50 ; Torappu.Battle.Entity.AddBuff
0x180732342: jmp 0x18073236b
0x180732344: xor eax, eax
0x180732346: mov r9, rsi
0x180732349: mov qword ptr [rsp + 0x30], rax
0x18073234e: mov r8, rdi
0x180732351: mov rax, qword ptr [rsp + 0xa0]
0x180732359: mov rdx, rbp
0x18073235c: mov qword ptr [rsp + 0x28], rax
0x180732361: mov qword ptr [rsp + 0x20], rbx
0x180732366: call 0x183422ae0
0x18073236b: lea r11, [rsp + 0x70]
0x180732370: mov rbx, qword ptr [r11 + 0x10]
0x180732374: mov rbp, qword ptr [r11 + 0x18]
0x180732378: mov rsi, qword ptr [r11 + 0x20]
0x18073237c: mov rsp, r11
0x18073237f: pop rdi
0x180732380: ret
0x180732381: lea rcx, [rip + 0x85da168]
0x180732388: call 0x1804a64e0
0x18073238d: lea rcx, [rip + 0x85115ec]
0x180732394: mov rbx, rax
0x180732397: call 0x1804a64e0
0x18073239c: xor r9d, r9d
0x18073239f: mov r8, rbx
0x1807323a2: mov rdx, rdi
0x1807323a5: mov rcx, rax
0x1807323a8: call 0x18610f940
0x1807323ad: lea rcx, [rip + 0x85dcef4]
0x1807323b4: mov rbx, rax
0x1807323b7: call 0x1804a64e0
0x1807323bc: mov rcx, rax
0x1807323bf: call 0x1804775a0
0x1807323c4: mov rcx, rax
0x1807323c7: mov rdi, rax
0x1807323ca: call 0x180005cb0
0x1807323cf: xor r8d, r8d
0x1807323d2: mov rdx, rbx
0x1807323d5: mov rcx, rdi
0x1807323d8: call 0x1861d8980
0x1807323dd: lea rcx, [rip + 0x8633a64]
0x1807323e4: call 0x1804a64e0
0x1807323e9: mov rdx, rax
0x1807323ec: mov rcx, rdi
0x1807323ef: call 0x1804a6630
0x1807323f4: int3
