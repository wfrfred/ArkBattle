0x180b03fea: 0f84db020000 je 0x180b042cb
0x180b03ff0: 33d2 xor edx, edx
0x180b03ff2: 488bc8 mov rcx, rax
0x180b03ff5: e8164bc4ff call 0x180748b10 ; Torappu.Battle.Entity.get_isActuallyLevitate
0x180b03ffa: 488bce mov rcx, rsi
0x180b03ffd: 84c0 test al, al
0x180b03fff: 0f859d020000 jne 0x180b042a2
0x180b04005: 488b1524a51808 mov rdx, qword ptr [rip + 0x818a524]
0x180b0400c: e85f66ba04 call 0x1856aa670
0x180b04011: 4885c0 test rax, rax
0x180b04014: 0f84b1020000 je 0x180b042cb
0x180b0401a: 33d2 xor edx, edx
0x180b0401c: 488bc8 mov rcx, rax
0x180b0401f: e8cc61c4ff call 0x18074a1f0 ; Torappu.Battle.Entity.get_isStunned
0x180b04024: 488bce mov rcx, rsi
0x180b04027: 84c0 test al, al
0x180b04029: 0f8562020000 jne 0x180b04291
0x180b0402f: 488b15faa41808 mov rdx, qword ptr [rip + 0x818a4fa]
0x180b04036: e83566ba04 call 0x1856aa670
0x180b0403b: 4885c0 test rax, rax
0x180b0403e: 0f8487020000 je 0x180b042cb
0x180b04044: 33d2 xor edx, edx
0x180b04046: 488bc8 mov rcx, rax
0x180b04049: e8f252c4ff call 0x180749340 ; Torappu.Battle.Entity.get_isFrozen
0x180b0404e: 488bce mov rcx, rsi
0x180b04051: 84c0 test al, al
0x180b04053: 0f8527020000 jne 0x180b04280
0x180b04059: 488b15d0a41808 mov rdx, qword ptr [rip + 0x818a4d0]
0x180b04060: e80b66ba04 call 0x1856aa670
0x180b04065: 4885c0 test rax, rax
0x180b04068: 0f845d020000 je 0x180b042cb
0x180b0406e: 33d2 xor edx, edx
0x180b04070: 488bc8 mov rcx, rax
0x180b04073: e8d85cc4ff call 0x180749d50 ; Torappu.Battle.Entity.get_isPalsying
0x180b04078: 488bce mov rcx, rsi
0x180b0407b: 84c0 test al, al
