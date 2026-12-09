0x180b6cd6e: 4889b42450010000             mov qword ptr [rsp + 0x150], rsi
0x180b6cd76: 4889bc2458010000             mov qword ptr [rsp + 0x158], rdi
0x180b6cd7e: 4c89ac2460010000             mov qword ptr [rsp + 0x160], r13
0x180b6cd86: 4438bc2490010000             cmp byte ptr [rsp + 0x190], r15b
0x180b6cd8e: 488b0dc3ed1008               mov rcx, qword ptr [rip + 0x810edc3]
0x180b6cd95: 490f44ef                     cmove rbp, r15
0x180b6cd99: 4439b9e0000000               cmp dword ptr [rcx + 0xe0], r15d
0x180b6cda0: 7505                         jne 0x180b6cda7
0x180b6cda2: e8599993ff                   call 0x1804a6700
0x180b6cda7: 488d442460                   lea rax, [rsp + 0x60]
0x180b6cdac: 4c897c2428                   mov qword ptr [rsp + 0x28], r15
0x180b6cdb1: 4533c9                       xor r9d, r9d
0x180b6cdb4: 4889442420                   mov qword ptr [rsp + 0x20], rax
0x180b6cdb9: 41b001                       mov r8b, 1
0x180b6cdbc: 488bd5                       mov rdx, rbp
0x180b6cdbf: 498bcc                       mov rcx, r12
0x180b6cdc2: e8d9d0b4ff                   call 0x1806b9ea0 ; Torappu.Battle.BattleFormula.CalculateDamage
0x180b6cdc7: 488b7c2468                   mov rdi, qword ptr [rsp + 0x68]
0x180b6cdcc: 488d4c2460                   lea rcx, [rsp + 0x60]
0x180b6cdd1: 448b6c2460                   mov r13d, dword ptr [rsp + 0x60]
0x180b6cdd6: 33d2                         xor edx, edx
0x180b6cdd8: 488bd8                       mov rbx, rax
0x180b6cddb: e8d08db4ff                   call 0x1806b5bb0 ; Torappu.Battle.BattleFormula/AttackInfo.GetFinalAtk
0x180b6cde0: 488b0d61ae0d08               mov rcx, qword ptr [rip + 0x80dae61]
0x180b6cde7: 488bf0                       mov rsi, rax
0x180b6cdea: 4439b9e0000000               cmp dword ptr [rcx + 0xe0], r15d
0x180b6cdf1: 7505                         jne 0x180b6cdf8
0x180b6cdf3: e8089993ff                   call 0x1804a6700
0x180b6cdf8: 8b842488010000               mov eax, dword ptr [rsp + 0x188]
0x180b6cdff: 488d8c2488000000             lea rcx, [rsp + 0x88]
0x180b6ce07: 4c897c2448                   mov qword ptr [rsp + 0x48], r15
0x180b6ce0c: 458bcd                       mov r9d, r13d
0x180b6ce0f: 4889742440                   mov qword ptr [rsp + 0x40], rsi
0x180b6ce14: 4c8bc7                       mov r8, rdi
0x180b6ce17: 89442438                     mov dword ptr [rsp + 0x38], eax
0x180b6ce1b: 488bd3                       mov rdx, rbx
0x180b6ce1e: 8b842478010000               mov eax, dword ptr [rsp + 0x178]
0x180b6ce25: 4c89642430                   mov qword ptr [rsp + 0x30], r12
0x180b6ce2a: 48896c2428                   mov qword ptr [rsp + 0x28], rbp
0x180b6ce2f: 89442420                     mov dword ptr [rsp + 0x20], eax
0x180b6ce33: e86854deff                   call 0x1809522a0 ; Torappu.Battle.Modifier.NewDamageModifierAfterCalculate
0x180b6ce38: 4c8bac2460010000             mov r13, qword ptr [rsp + 0x160]
0x180b6ce40: 488bbc2458010000             mov rdi, qword ptr [rsp + 0x158]
0x180b6ce48: 488bb42450010000             mov rsi, qword ptr [rsp + 0x150]
0x180b6ce50: eb57                         jmp 0x180b6cea9
