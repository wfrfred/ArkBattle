0x1806b99c0: 488b2d91215c08               mov rbp, qword ptr [rip + 0x85c2191]
0x1806b99c7: 83bde000000000               cmp dword ptr [rbp + 0xe0], 0
0x1806b99ce: 750f                         jne 0x1806b99df
0x1806b99d0: 488bcd                       mov rcx, rbp
0x1806b99d3: e828cddeff                   call 0x1804a6700
0x1806b99d8: 488b2d79215c08               mov rbp, qword ptr [rip + 0x85c2179]
0x1806b99df: 488b0d1a496708               mov rcx, qword ptr [rip + 0x867491a]
0x1806b99e6: 488badb8000000               mov rbp, qword ptr [rbp + 0xb8]
0x1806b99ed: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b99f4: 488b6d00                     mov rbp, qword ptr [rbp]
0x1806b99f8: 7505                         jne 0x1806b99ff
0x1806b99fa: e801cddeff                   call 0x1804a6700
0x1806b99ff: 4533c0                       xor r8d, r8d
0x1806b9a02: 488bd5                       mov rdx, rbp
0x1806b9a05: 488bcf                       mov rcx, rdi
0x1806b9a08: e8c3043a06                   call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806b9a0d: 33d2                         xor edx, edx
0x1806b9a0f: 33c9                         xor ecx, ecx
0x1806b9a11: 488be8                       mov rbp, rax
0x1806b9a14: e807273a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b9a19: 4c8bf0                       mov r14, rax
0x1806b9a1c: 4d85ed                       test r13, r13
0x1806b9a1f: 0f8402010000                 je 0x1806b9b27
0x1806b9a25: 33d2                         xor edx, edx
0x1806b9a27: 498bcd                       mov rcx, r13
0x1806b9a2a: e8a1ce0800                   call 0x1807468d0 ; Torappu.Battle.Entity.get_def
0x1806b9a2f: 4533c0                       xor r8d, r8d
0x1806b9a32: 488bd3                       mov rdx, rbx
0x1806b9a35: 488bc8                       mov rcx, rax
0x1806b9a38: e833063a06                   call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x1806b9a3d: 488b0d6c4a6c08               mov rcx, qword ptr [rip + 0x86c4a6c]
0x1806b9a44: 488bd8                       mov rbx, rax
0x1806b9a47: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b9a4e: 7505                         jne 0x1806b9a55
0x1806b9a50: e8abccdeff                   call 0x1804a6700
0x1806b9a55: 4533c0                       xor r8d, r8d
0x1806b9a58: 488bd3                       mov rdx, rbx
0x1806b9a5b: 498bce                       mov rcx, r14
0x1806b9a5e: e84d433a06                   call 0x186a5ddb0 ; Torappu.TSMath.Max
0x1806b9a63: 33d2                         xor edx, edx
0x1806b9a65: b901000000                   mov ecx, 1
0x1806b9a6a: 488bd8                       mov rbx, rax
0x1806b9a6d: e8ae263a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b9a72: 4533c0                       xor r8d, r8d
0x1806b9a75: 488bd6                       mov rdx, rsi
0x1806b9a78: 488bc8                       mov rcx, rax
0x1806b9a7b: e8f0053a06                   call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x1806b9a80: 4533c0                       xor r8d, r8d
0x1806b9a83: 488bd0                       mov rdx, rax
0x1806b9a86: 488bcb                       mov rcx, rbx
0x1806b9a89: e842043a06                   call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806b9a8e: 4533c0                       xor r8d, r8d
0x1806b9a91: 488bd0                       mov rdx, rax
0x1806b9a94: 488bcf                       mov rcx, rdi
0x1806b9a97: e8d4053a06                   call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x1806b9a9c: e9eafeffff                   jmp 0x1806b998b
