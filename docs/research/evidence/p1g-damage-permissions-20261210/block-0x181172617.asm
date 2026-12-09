0x181172617: mov rdx, qword ptr [rip + 0x7bf6072]
0x18117261e: mov r9b, 1
0x181172621: mov r8, rax
0x181172624: mov qword ptr [rsp + 0x20], 0
0x18117262d: mov rcx, rdi
0x181172630: call 0x182379e60 ; Torappu.Blackboard.GetFpOrDefault
0x181172635: xor edx, edx
0x181172637: xorps xmm0, xmm0
0x18117263a: mov rbx, rax
0x18117263d: call 0x186a5c130 ; Torappu.FP.op_Implicit
0x181172642: mov rcx, qword ptr [rip + 0x7ad55ff]
0x181172649: mov rdi, rax
0x18117264c: cmp dword ptr [rcx + 0xe0], 0
0x181172653: jne 0x18117265a
0x181172655: call 0x1804a6700
0x18117265a: xor edx, edx
0x18117265c: lea rcx, [rbp - 0x61]
0x181172660: call 0x180955cc0 ; Torappu.Battle.Modifier.get_value
0x181172665: xor r8d, r8d
0x181172668: mov rdx, rbx
0x18117266b: mov rcx, rax
0x18117266e: call 0x1848d1350 ; Torappu.FP.op_Addition, Torappu.FP.FastAdd, UnityEngine.Timeline.DiscreteTime.op_Addition
0x181172673: mov rcx, qword ptr [rip + 0x7c0be36]
0x18117267a: mov rbx, rax
0x18117267d: cmp dword ptr [rcx + 0xe0], 0
0x181172684: jne 0x18117268b
0x181172686: call 0x1804a6700
0x18117268b: xor r8d, r8d
0x18117268e: mov rdx, rbx
0x181172691: mov rcx, rdi
0x181172694: call 0x186a5ddb0 ; Torappu.TSMath.Max
0x181172699: xor r8d, r8d
0x18117269c: lea rcx, [rbp - 0x61]
0x1811726a0: mov rdx, rax
0x1811726a3: call 0x180956850 ; Torappu.Battle.Modifier.set_value
0x1811726a8: movaps xmm0, xmmword ptr [rbp - 0x61]
0x1811726ac: lea rcx, [rsi + 0x20]
0x1811726b0: movaps xmm1, xmmword ptr [rbp - 0x51]
0x1811726b4: xor edx, edx
0x1811726b6: movups xmmword ptr [rsi + 0x20], xmm0
0x1811726ba: movaps xmm0, xmmword ptr [rbp - 0x41]
0x1811726be: movups xmmword ptr [rsi + 0x30], xmm1
0x1811726c2: movaps xmm1, xmmword ptr [rbp - 0x31]
0x1811726c6: movups xmmword ptr [rsi + 0x40], xmm0
0x1811726ca: movaps xmm0, xmmword ptr [rbp - 0x21]
0x1811726ce: movups xmmword ptr [rsi + 0x50], xmm1
0x1811726d2: movaps xmm1, xmmword ptr [rbp - 0x11]
0x1811726d6: movups xmmword ptr [rsi + 0x60], xmm0
0x1811726da: movaps xmm0, xmmword ptr [rbp - 1]
0x1811726de: movups xmmword ptr [rsi + 0x70], xmm1
0x1811726e2: movaps xmm1, xmmword ptr [rbp + 0xf]
0x1811726e6: movups xmmword ptr [rsi + 0x80], xmm0
0x1811726ed: movaps xmm0, xmmword ptr [rbp + 0x1f]
0x1811726f1: movups xmmword ptr [rsi + 0x90], xmm1
0x1811726f8: movsd xmm1, qword ptr [rbp + 0x2f]
0x1811726fd: movups xmmword ptr [rsi + 0xa0], xmm0
0x181172704: movsd qword ptr [rsi + 0xb0], xmm1
0x18117270c: call 0x1804a5fa0
0x181172711: mov al, 1
0x181172713: jmp 0x181172735
0x181172715: xor al, al
0x181172717: jmp 0x181172735
