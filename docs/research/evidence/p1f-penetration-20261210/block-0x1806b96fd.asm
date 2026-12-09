0x1806b96fd: 4889bc2490000000             mov qword ptr [rsp + 0x90], rdi
0x1806b9705: 4c89a42498000000             mov qword ptr [rsp + 0x98], r12
0x1806b970d: 4c89b424a0000000             mov qword ptr [rsp + 0xa0], r14
0x1806b9715: 4c897c2460                   mov qword ptr [rsp + 0x60], r15
0x1806b971a: 33d2                         xor edx, edx
0x1806b971c: 488bcd                       mov rcx, rbp
0x1806b971f: e88cc4ffff                   call 0x1806b5bb0 ; Torappu.Battle.BattleFormula/AttackInfo.GetFinalAtk
0x1806b9724: 8b4d00                       mov ecx, dword ptr [rbp]
0x1806b9727: 488bf8                       mov rdi, rax
0x1806b972a: 83e901                       sub ecx, 1
0x1806b972d: 0f848d020000                 je 0x1806b99c0
0x1806b9733: 83e901                       sub ecx, 1
0x1806b9736: 0f841c010000                 je 0x1806b9858
0x1806b973c: 83e901                       sub ecx, 1
0x1806b973f: 0f8454020000                 je 0x1806b9999
0x1806b9745: 83e901                       sub ecx, 1
0x1806b9748: 0f844b020000                 je 0x1806b9999
0x1806b974e: 83f901                       cmp ecx, 1
0x1806b9751: 0f858f030000                 jne 0x1806b9ae6
0x1806b9757: 488b1dfa235c08               mov rbx, qword ptr [rip + 0x85c23fa]
0x1806b975e: 83bbe000000000               cmp dword ptr [rbx + 0xe0], 0
0x1806b9765: 750f                         jne 0x1806b9776
0x1806b9767: 488bcb                       mov rcx, rbx
0x1806b976a: e891cfdeff                   call 0x1804a6700
0x1806b976f: 488b1de2235c08               mov rbx, qword ptr [rip + 0x85c23e2]
0x1806b9776: 488b0d834b6708               mov rcx, qword ptr [rip + 0x8674b83]
0x1806b977d: 488b9bb8000000               mov rbx, qword ptr [rbx + 0xb8]
0x1806b9784: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b978b: 488b1b                       mov rbx, qword ptr [rbx]
0x1806b978e: 7505                         jne 0x1806b9795
0x1806b9790: e86bcfdeff                   call 0x1804a6700
0x1806b9795: 4533c0                       xor r8d, r8d
0x1806b9798: 488bd3                       mov rdx, rbx
0x1806b979b: 488bcf                       mov rcx, rdi
0x1806b979e: e82d073a06                   call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806b97a3: 33d2                         xor edx, edx
0x1806b97a5: 33c9                         xor ecx, ecx
0x1806b97a7: 488bf0                       mov rsi, rax
0x1806b97aa: e871293a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b97af: 33d2                         xor edx, edx
0x1806b97b1: b964000000                   mov ecx, 0x64
0x1806b97b6: 488be8                       mov rbp, rax
0x1806b97b9: e862293a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b97be: 33d2                         xor edx, edx
0x1806b97c0: 33c9                         xor ecx, ecx
0x1806b97c2: 4c8bf0                       mov r14, rax
0x1806b97c5: e856293a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b97ca: 4c8bf8                       mov r15, rax
0x1806b97cd: 4d85ed                       test r13, r13
0x1806b97d0: 0f8451030000                 je 0x1806b9b27
0x1806b97d6: 33d2                         xor edx, edx
0x1806b97d8: 498bcd                       mov rcx, r13
0x1806b97db: e8e0d50800                   call 0x180746dc0 ; Torappu.Battle.Entity.get_epDamageResistance
0x1806b97e0: 488b0dc94c6c08               mov rcx, qword ptr [rip + 0x86c4cc9]
0x1806b97e7: 488bd8                       mov rbx, rax
0x1806b97ea: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b97f1: 7505                         jne 0x1806b97f8
0x1806b97f3: e808cfdeff                   call 0x1804a6700
0x1806b97f8: 4533c0                       xor r8d, r8d
0x1806b97fb: 488bd3                       mov rdx, rbx
0x1806b97fe: 498bcf                       mov rcx, r15
0x1806b9801: e8aa453a06                   call 0x186a5ddb0 ; Torappu.TSMath.Max
0x1806b9806: 4533c0                       xor r8d, r8d
0x1806b9809: 488bd0                       mov rdx, rax
0x1806b980c: 498bce                       mov rcx, r14
0x1806b980f: e85c083a06                   call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x1806b9814: 4533c0                       xor r8d, r8d
0x1806b9817: 488bd0                       mov rdx, rax
0x1806b981a: 488bcd                       mov rcx, rbp
0x1806b981d: e88e453a06                   call 0x186a5ddb0 ; Torappu.TSMath.Max
0x1806b9822: 4533c0                       xor r8d, r8d
0x1806b9825: 488bd0                       mov rdx, rax
0x1806b9828: 488bcf                       mov rcx, rdi
0x1806b982b: e8a0063a06                   call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806b9830: f30f10050ce7af06             movss xmm0, dword ptr [rip + 0x6afe70c]
0x1806b9838: 33d2                         xor edx, edx
0x1806b983a: 488bd8                       mov rbx, rax
0x1806b983d: e8ee283a06                   call 0x186a5c130 ; Torappu.FP.op_Implicit
0x1806b9842: 4533c0                       xor r8d, r8d
0x1806b9845: 488bd0                       mov rdx, rax
0x1806b9848: 488bcb                       mov rcx, rbx
0x1806b984b: e880063a06                   call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806b9850: 488bce                       mov rcx, rsi
0x1806b9853: e936010000                   jmp 0x1806b998e
0x1806b9858: 488b2df9225c08               mov rbp, qword ptr [rip + 0x85c22f9]
0x1806b985f: 83bde000000000               cmp dword ptr [rbp + 0xe0], 0
0x1806b9866: 750f                         jne 0x1806b9877
0x1806b9868: 488bcd                       mov rcx, rbp
0x1806b986b: e890cedeff                   call 0x1804a6700
0x1806b9870: 488b2de1225c08               mov rbp, qword ptr [rip + 0x85c22e1]
0x1806b9877: 488b0d824a6708               mov rcx, qword ptr [rip + 0x8674a82]
0x1806b987e: 488badb8000000               mov rbp, qword ptr [rbp + 0xb8]
0x1806b9885: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b988c: 488b6d00                     mov rbp, qword ptr [rbp]
0x1806b9890: 7505                         jne 0x1806b9897
0x1806b9892: e869cedeff                   call 0x1804a6700
0x1806b9897: 4533c0                       xor r8d, r8d
0x1806b989a: 488bd5                       mov rdx, rbp
0x1806b989d: 488bcf                       mov rcx, rdi
0x1806b98a0: e82b063a06                   call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806b98a5: 33d2                         xor edx, edx
0x1806b98a7: 33c9                         xor ecx, ecx
0x1806b98a9: 488be8                       mov rbp, rax
0x1806b98ac: e86f283a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b98b1: 33d2                         xor edx, edx
0x1806b98b3: b964000000                   mov ecx, 0x64
0x1806b98b8: 4c8bf0                       mov r14, rax
0x1806b98bb: e860283a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b98c0: 33d2                         xor edx, edx
0x1806b98c2: 33c9                         xor ecx, ecx
0x1806b98c4: 4c8bf8                       mov r15, rax
0x1806b98c7: e854283a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b98cc: 4c8be0                       mov r12, rax
0x1806b98cf: 4d85ed                       test r13, r13
0x1806b98d2: 0f844f020000                 je 0x1806b9b27
0x1806b98d8: 33d2                         xor edx, edx
0x1806b98da: 498bcd                       mov rcx, r13
0x1806b98dd: e82e0e0900                   call 0x18074a710 ; Torappu.Battle.Entity.get_magicResistance
0x1806b98e2: 4533c0                       xor r8d, r8d
0x1806b98e5: 488bd3                       mov rdx, rbx
0x1806b98e8: 488bc8                       mov rcx, rax
0x1806b98eb: e880073a06                   call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x1806b98f0: 488b0db94b6c08               mov rcx, qword ptr [rip + 0x86c4bb9]
0x1806b98f7: 488bd8                       mov rbx, rax
0x1806b98fa: 83b9e000000000               cmp dword ptr [rcx + 0xe0], 0
0x1806b9901: 7505                         jne 0x1806b9908
0x1806b9903: e8f8cddeff                   call 0x1804a6700
0x1806b9908: 4533c0                       xor r8d, r8d
0x1806b990b: 488bd3                       mov rdx, rbx
0x1806b990e: 498bcc                       mov rcx, r12
0x1806b9911: e89a443a06                   call 0x186a5ddb0 ; Torappu.TSMath.Max
0x1806b9916: 33d2                         xor edx, edx
0x1806b9918: b901000000                   mov ecx, 1
0x1806b991d: 488bd8                       mov rbx, rax
0x1806b9920: e8fb273a06                   call 0x186a5c120 ; Torappu.FP.op_Implicit
0x1806b9925: 4533c0                       xor r8d, r8d
0x1806b9928: 488bd6                       mov rdx, rsi
0x1806b992b: 488bc8                       mov rcx, rax
0x1806b992e: e83d073a06                   call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x1806b9933: 4533c0                       xor r8d, r8d
0x1806b9936: 488bd0                       mov rdx, rax
0x1806b9939: 488bcb                       mov rcx, rbx
0x1806b993c: e88f053a06                   call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806b9941: 4533c0                       xor r8d, r8d
0x1806b9944: 488bd0                       mov rdx, rax
0x1806b9947: 498bcf                       mov rcx, r15
0x1806b994a: e821073a06                   call 0x186a5a070 ; Torappu.FP.op_Subtraction, Torappu.FP.FastSub, UnityEngine.Timeline.DiscreteTime.op_Subtraction
0x1806b994f: 4533c0                       xor r8d, r8d
0x1806b9952: 488bd0                       mov rdx, rax
0x1806b9955: 498bce                       mov rcx, r14
0x1806b9958: e853443a06                   call 0x186a5ddb0 ; Torappu.TSMath.Max
0x1806b995d: 4533c0                       xor r8d, r8d
0x1806b9960: 488bd0                       mov rdx, rax
0x1806b9963: 488bcf                       mov rcx, rdi
0x1806b9966: e865053a06                   call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806b996b: f30f1005d1e5af06             movss xmm0, dword ptr [rip + 0x6afe5d1]
0x1806b9973: 33d2                         xor edx, edx
0x1806b9975: 488bd8                       mov rbx, rax
0x1806b9978: e8b3273a06                   call 0x186a5c130 ; Torappu.FP.op_Implicit
0x1806b997d: 4533c0                       xor r8d, r8d
0x1806b9980: 488bd0                       mov rdx, rax
0x1806b9983: 488bcb                       mov rcx, rbx
0x1806b9986: e845053a06                   call 0x186a59ed0 ; Torappu.FP.op_Multiply, Torappu.FP.FastMul
0x1806b998b: 488bcd                       mov rcx, rbp
0x1806b998e: 4533c0                       xor r8d, r8d
0x1806b9991: 488bd0                       mov rdx, rax
0x1806b9994: e817443a06                   call 0x186a5ddb0 ; Torappu.TSMath.Max
0x1806b9999: 4c8bb424a0000000             mov r14, qword ptr [rsp + 0xa0]
0x1806b99a1: 4c8ba42498000000             mov r12, qword ptr [rsp + 0x98]
0x1806b99a9: 4c8b7c2460                   mov r15, qword ptr [rsp + 0x60]
0x1806b99ae: 488bbc2490000000             mov rdi, qword ptr [rsp + 0x90]
0x1806b99b6: 4883c468                     add rsp, 0x68
0x1806b99ba: 415d                         pop r13
0x1806b99bc: 5e                           pop rsi
0x1806b99bd: 5d                           pop rbp
0x1806b99be: 5b                           pop rbx
0x1806b99bf: c3                           ret
