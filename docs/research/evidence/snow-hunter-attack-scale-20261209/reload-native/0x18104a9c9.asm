; Selected continuation of original 2d-snhunt-native-close.json: 0x18104a9c9–0x18104aa09; bytes and operands retained, not an independent function.
000000018104a9c9: 0f29742430             movaps   xmmword ptr [rsp + 0x30], xmm6
000000018104a9ce: 488bc8                 mov      rcx, rax
000000018104a9d1: 48c744242000000000     mov      qword ptr [rsp + 0x20], 0
000000018104a9da: e881f23201             call     0x182379c60 ; Torappu.Blackboard.GetFloatOrDefault
000000018104a9df: 488b0d1a39ce07         mov      rcx, qword ptr [rip + 0x7ce391a]
000000018104a9e6: 0f28f0                 movaps   xmm6, xmm0
000000018104a9e9: 83b9e000000000         cmp      dword ptr [rcx + 0xe0], 0
000000018104a9f0: 7505                   jne      0x18104a9f7
000000018104a9f2: e809bd45ff             call     0x1804a6700
000000018104a9f7: 33d2                   xor      edx, edx
000000018104a9f9: 0f28c6                 movaps   xmm0, xmm6
000000018104a9fc: e82f17a105             call     0x186a5c130 ; Torappu.FP.op_Implicit
000000018104aa01: 0f28742430             movaps   xmm6, xmmword ptr [rsp + 0x30]
000000018104aa06: 488bd8                 mov      rbx, rax
