0x1811725e1: movaps xmmword ptr [rsp + 0xd0], xmm6
0x1811725e9: movss xmm6, dword ptr [rbx + 0x18]
0x1811725ee: cmp dword ptr [rcx + 0xe0], 0
0x1811725f5: jne 0x1811725fc
0x1811725f7: call 0x1804a6700
0x1811725fc: xor edx, edx
0x1811725fe: movaps xmm0, xmm6
0x181172601: call 0x186a5c130 ; Torappu.FP.op_Implicit
0x181172606: movaps xmm6, xmmword ptr [rsp + 0xd0]
0x18117260e: test rdi, rdi
0x181172611: je 0x181172752
