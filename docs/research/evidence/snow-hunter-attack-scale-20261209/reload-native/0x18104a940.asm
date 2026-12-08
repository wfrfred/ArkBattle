; Selected continuation of original 2d-snhunt-native-tail.json: 0x18104a940–0x18104a9c9; bytes and operands retained, not an independent function.
000000018104a940: 48895c2450             mov      qword ptr [rsp + 0x50], rbx
000000018104a945: 488b0db439ce07         mov      rcx, qword ptr [rip + 0x7ce39b4]
000000018104a94c: 83b9e000000000         cmp      dword ptr [rcx + 0xe0], 0
000000018104a953: 7505                   jne      0x18104a95a
000000018104a955: e8a6bd45ff             call     0x1804a6700
000000018104a95a: 33d2                   xor      edx, edx
000000018104a95c: 33c9                   xor      ecx, ecx
000000018104a95e: e8bd17a105             call     0x186a5c120 ; Torappu.FP.op_Implicit
000000018104a963: 33d2                   xor      edx, edx
000000018104a965: 488bcf                 mov      rcx, rdi
000000018104a968: 488bd8                 mov      rbx, rax
000000018104a96b: e8e0010000             call     0x18104ab50 ; Torappu.Battle.Abilities.ReloadAnimatedAbility.get_traitAbiliy
000000018104a970: 4885c0                 test     rax, rax
000000018104a973: 0f840c010000           je       0x18104aa85 ; ; targetOutsideRange=True
000000018104a979: 33d2                   xor      edx, edx
000000018104a97b: 488bc8                 mov      rcx, rax
000000018104a97e: e8cd2b5cff             call     0x18060d550 ; Torappu.Battle.Ability.get_blackboard
000000018104a983: 488b15a630cd07         mov      rdx, qword ptr [rip + 0x7cd30a6]
000000018104a98a: 488bc8                 mov      rcx, rax
000000018104a98d: e87e167103             call     0x18475c010
000000018104a992: 84c0                   test     al, al
000000018104a994: 7573                   jne      0x18104aa09 ; ; targetOutsideRange=True
000000018104a996: 33d2                   xor      edx, edx
000000018104a998: 488bcf                 mov      rcx, rdi
000000018104a99b: e8b0010000             call     0x18104ab50 ; Torappu.Battle.Abilities.ReloadAnimatedAbility.get_traitAbiliy
000000018104a9a0: 4885c0                 test     rax, rax
000000018104a9a3: 0f84dc000000           je       0x18104aa85 ; ; targetOutsideRange=True
000000018104a9a9: 33d2                   xor      edx, edx
000000018104a9ab: 488bc8                 mov      rcx, rax
000000018104a9ae: e89d2b5cff             call     0x18060d550 ; Torappu.Battle.Ability.get_blackboard
000000018104a9b3: 4885c0                 test     rax, rax
000000018104a9b6: 0f84c9000000           je       0x18104aa85 ; ; targetOutsideRange=True
000000018104a9bc: 488b155540d707         mov      rdx, qword ptr [rip + 0x7d74055]
000000018104a9c3: 4533c9                 xor      r9d, r9d
000000018104a9c6: 0f57d2                 xorps    xmm2, xmm2
