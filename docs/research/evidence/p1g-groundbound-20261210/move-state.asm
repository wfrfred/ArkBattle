0x180b12183: 0f840b040000 je 0x180b12594
0x180b12189: 33d2 xor edx, edx
0x180b1218b: 488bc8 mov rcx, rax
0x180b1218e: e83d6ec3ff call 0x180748fd0 ; Torappu.Battle.Entity.get_isDialogTarget
0x180b12193: 488bcb mov rcx, rbx
0x180b12196: 84c0 test al, al
0x180b12198: 0f85d4030000 jne 0x180b12572
0x180b1219e: 488b158bc31708 mov rdx, qword ptr [rip + 0x817c38b]
0x180b121a5: e8c684b904 call 0x1856aa670
0x180b121aa: 4885c0 test rax, rax
0x180b121ad: 0f84e1030000 je 0x180b12594
0x180b121b3: 33d2 xor edx, edx
0x180b121b5: 488bc8 mov rcx, rax
0x180b121b8: e85369c3ff call 0x180748b10 ; Torappu.Battle.Entity.get_isActuallyLevitate
0x180b121bd: 488bcb mov rcx, rbx
0x180b121c0: 84c0 test al, al
0x180b121c2: 0f859c030000 jne 0x180b12564
0x180b121c8: 488b1561c31708 mov rdx, qword ptr [rip + 0x817c361]
0x180b121cf: e89c84b904 call 0x1856aa670
0x180b121d4: 4885c0 test rax, rax
0x180b121d7: 0f84b7030000 je 0x180b12594
0x180b121dd: 33d2 xor edx, edx
0x180b121df: 488bc8 mov rcx, rax
0x180b121e2: e80980c3ff call 0x18074a1f0 ; Torappu.Battle.Entity.get_isStunned
0x180b121e7: 488bcb mov rcx, rbx
0x180b121ea: 84c0 test al, al
0x180b121ec: 0f8564030000 jne 0x180b12556
0x180b121f2: 488b1537c31708 mov rdx, qword ptr [rip + 0x817c337]
0x180b121f9: e87284b904 call 0x1856aa670
0x180b121fe: 4885c0 test rax, rax
0x180b12201: 0f848d030000 je 0x180b12594
0x180b12207: 33d2 xor edx, edx
0x180b12209: 488bc8 mov rcx, rax
0x180b1220c: e82f71c3ff call 0x180749340 ; Torappu.Battle.Entity.get_isFrozen
0x180b12211: 488bcb mov rcx, rbx
0x180b12214: 84c0 test al, al
0x180b12216: 0f852c030000 jne 0x180b12548
0x180b1221c: 488b150dc31708 mov rdx, qword ptr [rip + 0x817c30d]
0x180b12223: e84884b904 call 0x1856aa670
0x180b12228: 4885c0 test rax, rax
0x180b1222b: 0f8463030000 je 0x180b12594
0x180b12231: 33d2 xor edx, edx
0x180b12233: 488bc8 mov rcx, rax
0x180b12236: e8157bc3ff call 0x180749d50 ; Torappu.Battle.Entity.get_isPalsying
0x180b1223b: 488bcb mov rcx, rbx
0x180b1223e: 84c0 test al, al
0x180b12240: 0f85f4020000 jne 0x180b1253a
0x180b12246: 488b15e3c21708 mov rdx, qword ptr [rip + 0x817c2e3]
0x180b1224d: e81e84b904 call 0x1856aa670
0x180b12252: 4885c0 test rax, rax
0x180b12255: 0f8439030000 je 0x180b12594
0x180b1225b: 33d2 xor edx, edx
0x180b1225d: 488bc8 mov rcx, rax
0x180b12260: e8fb3ffeff call 0x180af6260 ; Torappu.Battle.Enemy.get_blocker
0x180b12265: 488b0d4cea1708 mov rcx, qword ptr [rip + 0x817ea4c]
0x180b1226c: 488bf8 mov rdi, rax
0x180b1226f: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180b12276: 7505 jne 0x180b1227d
0x180b12278: e8834499ff call 0x1804a6700
0x180b1227d: 4533c0 xor r8d, r8d
0x180b12280: 33d2 xor edx, edx
0x180b12282: 488bcf mov rcx, rdi
0x180b12285: e8a6563c06 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180b1228a: 84c0 test al, al
0x180b1228c: 0f8597020000 jne 0x180b12529
0x180b12292: 488b1597c21708 mov rdx, qword ptr [rip + 0x817c297]
0x180b12299: 488bcb mov rcx, rbx
0x180b1229c: e8cf83b904 call 0x1856aa670
0x180b122a1: 4885c0 test rax, rax
0x180b122a4: 0f84ea020000 je 0x180b12594
0x180b122aa: 4533c0 xor r8d, r8d
0x180b122ad: 488d542420 lea rdx, [rsp + 0x20]
0x180b122b2: 488bc8 mov rcx, rax
0x180b122b5: e8d6ddfdff call 0x180af0090 ; Torappu.Battle.Enemy.TryGetCombatTargetBlockee
0x180b122ba: 84c0 test al, al
0x180b122bc: 0f8567020000 jne 0x180b12529
0x180b122c2: 488b1567c21708 mov rdx, qword ptr [rip + 0x817c267]
0x180b122c9: 488bcb mov rcx, rbx
0x180b122cc: e89f83b904 call 0x1856aa670
0x180b122d1: 4885c0 test rax, rax
0x180b122d4: 0f84ba020000 je 0x180b12594
0x180b122da: 33d2 xor edx, edx
0x180b122dc: 488bc8 mov rcx, rax
0x180b122df: e8cc25feff call 0x180af48b0 ; Torappu.Battle.Enemy._SearchAttackTarget
0x180b122e4: 488bcb mov rcx, rbx
0x180b122e7: 84c0 test al, al
