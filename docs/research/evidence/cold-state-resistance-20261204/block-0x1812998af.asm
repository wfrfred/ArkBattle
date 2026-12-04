0x1812998af: mov    QWORD PTR [rsp+0x60],rbx
0x1812998b4: mov    QWORD PTR [rsp+0x68],rdi
0x1812998b9: mov    QWORD PTR [rsp+0x70],r14
0x1812998be: xor    ebx,ebx
0x1812998c0: xor    edi,edi
0x1812998c2: mov    r14b,0x1
0x1812998c5: test   rsi,rsi
0x1812998c8: je     0x181299a4f
0x1812998ce: xchg   ax,ax
0x1812998d0: mov    rdx,QWORD PTR [rip+0x7a826c9]        # 0x188d1bfa0
0x1812998d7: xor    ecx,ecx
0x1812998d9: mov    r8,rsi
0x1812998dc: call   0x180005310
0x1812998e1: cmp    edi,eax
0x1812998e3: jge    0x181299a0d
0x1812998e9: mov    rdx,QWORD PTR [rip+0x7add998]        # 0x188d77288
0x1812998f0: xor    ecx,ecx
0x1812998f2: mov    r9d,ebx
0x1812998f5: mov    r8,rsi
0x1812998f8: call   0x180004e80
0x1812998fd: mov    rdi,rax
0x181299900: test   rax,rax
0x181299903: je     0x181299a4f
0x181299909: cmp    BYTE PTR [rip+0x7e92560],0x0        # 0x18912be70
0x181299910: jbe    0x18129991a
0x181299912: mov    rcx,QWORD PTR [rax]
0x181299915: call   0x1804612c0
0x18129991a: mov    rdx,QWORD PTR [rdi]
0x18129991d: mov    rcx,rdi
0x181299920: mov    r8,QWORD PTR [rdx+0x180]
0x181299927: mov    rdx,QWORD PTR [rdx+0x188]
0x18129992e: call   r8
0x181299931: and    eax,ebp
0x181299933: cmp    eax,ebp
0x181299935: jne    0x181299973
0x181299937: xor    r8d,r8d
0x18129993a: movzx  edx,r14b
0x18129993e: mov    rcx,rdi
0x181299941: call   0x181298d70
0x181299946: test   al,al
0x181299948: je     0x1812999ed
0x18129994e: mov    ecx,0x6
0x181299953: mov    QWORD PTR [rsp+0x20],r15
0x181299958: mov    r9d,ebp
0x18129995b: mov    r8,r12
0x18129995e: mov    rdx,rdi
0x181299961: call   0x18004bc60
0x181299966: movzx  r14d,al
0x18129996a: inc    ebx
0x18129996c: mov    edi,ebx
0x18129996e: jmp    0x1812998d0
