; Selected continuation of original 2d-snhunt-native-close.json: 0x18104aa09–0x18104aa75; bytes and operands retained, not an independent function.
000000018104aa09: 488b0df038ce07         mov      rcx, qword ptr [rip + 0x7ce38f0]
000000018104aa10: 488bbf20020000         mov      rdi, qword ptr [rdi + 0x220]
000000018104aa17: 83b9e000000000         cmp      dword ptr [rcx + 0xe0], 0
000000018104aa1e: 7505                   jne      0x18104aa25
000000018104aa20: e8dbbc45ff             call     0x1804a6700
000000018104aa25: 4533c0                 xor      r8d, r8d
000000018104aa28: 488bd3                 mov      rdx, rbx
000000018104aa2b: 488bcf                 mov      rcx, rdi
000000018104aa2e: e81d698803             call     0x1848d1350 ; Torappu.FP.op_Addition, Torappu.FP.FastAdd, UnityEngine.Timeline.DiscreteTime.op_Addition
000000018104aa33: f30f10051dd41606       movss    xmm0, dword ptr [rip + 0x616d41d]
000000018104aa3b: 33d2                   xor      edx, edx
000000018104aa3d: 488bd8                 mov      rbx, rax
000000018104aa40: e8eb16a105             call     0x186a5c130 ; Torappu.FP.op_Implicit
000000018104aa45: 488b0d0c11c307         mov      rcx, qword ptr [rip + 0x7c3110c]
000000018104aa4c: 488bf8                 mov      rdi, rax
000000018104aa4f: 83b9e000000000         cmp      dword ptr [rcx + 0xe0], 0
000000018104aa56: 7505                   jne      0x18104aa5d
000000018104aa58: e8a3bc45ff             call     0x1804a6700
000000018104aa5d: 4533c0                 xor      r8d, r8d
000000018104aa60: 488bd7                 mov      rdx, rdi
000000018104aa63: 488bcb                 mov      rcx, rbx
000000018104aa66: 488b5c2450             mov      rbx, qword ptr [rsp + 0x50]
000000018104aa6b: 4883c440               add      rsp, 0x40
000000018104aa6f: 5f                     pop      rdi
000000018104aa70: e9bbea66ff             jmp      0x1806b9530 ; Torappu.Battle.BattleFormula.CalculateAttackInterval; targetOutsideRange=True
