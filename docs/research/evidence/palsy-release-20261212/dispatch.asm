0x18000e400: 48895c2408  mov qword ptr [rsp + 8], rbx
0x18000e41b: 410fb6f9  movzx edi, r9b
0x18000e41f: 418bf0  mov esi, r8d
0x18000e422: 0fb7e9  movzx ebp, cx
0x18000e425: 488bda  mov rbx, rdx
0x18000e432: 488b03  mov rax, qword ptr [rbx]
0x18000e435: 4c8d4d14  lea r9, [rbp + 0x14]
0x18000e439: 4d03c9  add r9, r9
0x18000e43c: 440fb6c7  movzx r8d, dil
0x18000e440: 8bd6  mov edx, esi
0x18000e442: 488bcb  mov rcx, rbx
0x18000e445: 4e8b14c8  mov r10, qword ptr [rax + r9*8]
0x18000e449: 4e8b4cc808  mov r9, qword ptr [rax + r9*8 + 8]
0x18000e462: 49ffe2  jmp r10
