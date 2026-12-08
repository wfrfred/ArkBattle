; Selected continuation of original 2d-snhunt-native-tail.json: 0x181068423–0x1810685e8; bytes and operands retained, not an independent function.
0000000181068423: 48896c2470             mov      qword ptr [rsp + 0x70], rbp
0000000181068428: 4889742478             mov      qword ptr [rsp + 0x78], rsi
000000018106842d: 4c89a42480000000       mov      qword ptr [rsp + 0x80], r12
0000000181068435: 4c89b42488000000       mov      qword ptr [rsp + 0x88], r14
000000018106843d: 4c897c2450             mov      qword ptr [rsp + 0x50], r15
0000000181068442: 4533c0                 xor      r8d, r8d
0000000181068445: 8bd7                   mov      edx, edi
0000000181068447: 488bcb                 mov      rcx, rbx
000000018106844a: e821905aff             call     0x180611470 ; Torappu.Battle.AbilityStandard/Behaviour.OnEvent
000000018106844f: 807b4000               cmp      byte ptr [rbx + 0x40], 0
0000000181068453: 0f8525010000           jne      0x18106857e
0000000181068459: 3b7b20                 cmp      edi, dword ptr [rbx + 0x20]
000000018106845c: 0f8516010000           jne      0x181068578
0000000181068462: 803d4fb8080800         cmp      byte ptr [rip + 0x808b84f], 0
0000000181068469: 751f                   jne      0x18106848a
000000018106846b: 488d0dc65cc407         lea      rcx, [rip + 0x7c45cc6]
0000000181068472: e849e043ff             call     0x1804a64c0
0000000181068477: 488d0d3a88c207         lea      rcx, [rip + 0x7c2883a]
000000018106847e: e83de043ff             call     0x1804a64c0
0000000181068483: c6052eb8080801         mov      byte ptr [rip + 0x808b82e], 1
000000018106848a: 488b05a75cc407         mov      rax, qword ptr [rip + 0x7c45ca7]
0000000181068491: 488b88b8000000         mov      rcx, qword ptr [rax + 0xb8]
0000000181068498: 488b4910               mov      rcx, qword ptr [rcx + 0x10]
000000018106849c: 4885c9                 test     rcx, rcx
000000018106849f: 0f85c4000000           jne      0x181068569
00000001810684a5: 33d2                   xor      edx, edx
00000001810684a7: 488bcb                 mov      rcx, rbx
00000001810684aa: e891965aff             call     0x180611b40 ; Torappu.Battle.AbilityStandard/Behaviour.get_owner
00000001810684af: 488b0d0288c207         mov      rcx, qword ptr [rip + 0x7c28802]
00000001810684b6: 488bf0                 mov      rsi, rax
00000001810684b9: 83b9e000000000         cmp      dword ptr [rcx + 0xe0], 0
00000001810684c0: 7505                   jne      0x1810684c7
00000001810684c2: e839e243ff             call     0x1804a6700
00000001810684c7: 4533c0                 xor      r8d, r8d
00000001810684ca: 33d2                   xor      edx, edx
00000001810684cc: 488bce                 mov      rcx, rsi
00000001810684cf: e8bcf2e605             call     0x186ed7790 ; UnityEngine.Object.op_Equality
00000001810684d4: 84c0                   test     al, al
00000001810684d6: 0f8598000000           jne      0x181068574
00000001810684dc: 33d2                   xor      edx, edx
00000001810684de: 488bcb                 mov      rcx, rbx
00000001810684e1: e88a020000             call     0x181068770 ; Torappu.Battle.Abilities.BuffToOwnerDuringAbility._ClearBuffs
00000001810684e6: 33d2                   xor      edx, edx
00000001810684e8: 488bcb                 mov      rcx, rbx
00000001810684eb: e850965aff             call     0x180611b40 ; Torappu.Battle.AbilityStandard/Behaviour.get_owner
00000001810684f0: 488b6b38               mov      rbp, qword ptr [rbx + 0x38]
00000001810684f4: 33d2                   xor      edx, edx
00000001810684f6: 4c8b7328               mov      r14, qword ptr [rbx + 0x28]
00000001810684fa: 488bcb                 mov      rcx, rbx
00000001810684fd: 488bf0                 mov      rsi, rax
0000000181068500: e83b965aff             call     0x180611b40 ; Torappu.Battle.AbilityStandard/Behaviour.get_owner
0000000181068505: 33d2                   xor      edx, edx
0000000181068507: 488bcb                 mov      rcx, rbx
000000018106850a: 4c8bf8                 mov      r15, rax
000000018106850d: e85e925aff             call     0x180611770 ; Torappu.Battle.AbilityStandard/Behaviour.get_ability
0000000181068512: 33d2                   xor      edx, edx
0000000181068514: 488bcb                 mov      rcx, rbx
0000000181068517: 4c8be0                 mov      r12, rax
000000018106851a: e851925aff             call     0x180611770 ; Torappu.Battle.AbilityStandard/Behaviour.get_ability
000000018106851f: 4885c0                 test     rax, rax
0000000181068522: 0f84db000000           je       0x181068603 ; ; targetOutsideRange=True
0000000181068528: 33d2                   xor      edx, edx
000000018106852a: 488bc8                 mov      rcx, rax
000000018106852d: e81e505aff             call     0x18060d550 ; Torappu.Battle.Ability.get_blackboard
0000000181068532: 4885f6                 test     rsi, rsi
0000000181068535: 0f84c8000000           je       0x181068603 ; ; targetOutsideRange=True
000000018106853b: 33c9                   xor      ecx, ecx
000000018106853d: 4d8bcf                 mov      r9, r15
0000000181068540: 48894c2440             mov      qword ptr [rsp + 0x40], rcx
0000000181068545: 4d8bc6                 mov      r8, r14
0000000181068548: 48894c2438             mov      qword ptr [rsp + 0x38], rcx
000000018106854d: 488bd5                 mov      rdx, rbp
0000000181068550: 48894c2430             mov      qword ptr [rsp + 0x30], rcx
0000000181068555: 488bce                 mov      rcx, rsi
0000000181068558: 4889442428             mov      qword ptr [rsp + 0x28], rax
000000018106855d: 4c89642420             mov      qword ptr [rsp + 0x20], r12
0000000181068562: e8b9a96cff             call     0x180732f20 ; Torappu.Battle.Entity.AddBuffsToIdList
0000000181068567: eb0b                   jmp      0x181068574
0000000181068569: 4533c0                 xor      r8d, r8d
000000018106856c: 488bd3                 mov      rdx, rbx
000000018106856f: e8fcef3702             call     0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
0000000181068574: c6434001               mov      byte ptr [rbx + 0x40], 1
0000000181068578: 807b4000               cmp      byte ptr [rbx + 0x40], 0
000000018106857c: 7413                   je       0x181068591
000000018106857e: 3b7b24                 cmp      edi, dword ptr [rbx + 0x24]
0000000181068581: 750e                   jne      0x181068591
0000000181068583: 33d2                   xor      edx, edx
0000000181068585: 488bcb                 mov      rcx, rbx
0000000181068588: e8e3010000             call     0x181068770 ; Torappu.Battle.Abilities.BuffToOwnerDuringAbility._ClearBuffs
000000018106858d: c6434000               mov      byte ptr [rbx + 0x40], 0
0000000181068591: 807b3000               cmp      byte ptr [rbx + 0x30], 0
0000000181068595: 7419                   je       0x1810685b0
0000000181068597: 807b4000               cmp      byte ptr [rbx + 0x40], 0
000000018106859b: 742c                   je       0x1810685c9
000000018106859d: 83ff03                 cmp      edi, 3
00000001810685a0: 750e                   jne      0x1810685b0
00000001810685a2: 33d2                   xor      edx, edx
00000001810685a4: 488bcb                 mov      rcx, rbx
00000001810685a7: e8c4010000             call     0x181068770 ; Torappu.Battle.Abilities.BuffToOwnerDuringAbility._ClearBuffs
00000001810685ac: c6434000               mov      byte ptr [rbx + 0x40], 0
00000001810685b0: 807b4000               cmp      byte ptr [rbx + 0x40], 0
00000001810685b4: 7413                   je       0x1810685c9
00000001810685b6: 83ff01                 cmp      edi, 1
00000001810685b9: 750e                   jne      0x1810685c9
00000001810685bb: 33d2                   xor      edx, edx
00000001810685bd: 488bcb                 mov      rcx, rbx
00000001810685c0: e8ab010000             call     0x181068770 ; Torappu.Battle.Abilities.BuffToOwnerDuringAbility._ClearBuffs
00000001810685c5: c6434000               mov      byte ptr [rbx + 0x40], 0
00000001810685c9: 4c8bb42488000000       mov      r14, qword ptr [rsp + 0x88]
00000001810685d1: 4c8ba42480000000       mov      r12, qword ptr [rsp + 0x80]
00000001810685d9: 488b742478             mov      rsi, qword ptr [rsp + 0x78]
00000001810685de: 488b6c2470             mov      rbp, qword ptr [rsp + 0x70]
00000001810685e3: 4c8b7c2450             mov      r15, qword ptr [rsp + 0x50]
