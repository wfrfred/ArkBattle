; Torappu.Battle.Abilities.BoomberangTrait.OnCreateProjectile metadata=96395 VA=0x181012f30 token=0x601788c
0x181012f30: 48896c2420 mov qword ptr [rsp + 0x20], rbp
0x181012f35: 56 push rsi
0x181012f36: 4883ec20 sub rsp, 0x20
0x181012f3a: 803dfe090e0800 cmp byte ptr [rip + 0x80e09fe], 0
0x181012f41: 488bf2 mov rsi, rdx
0x181012f44: 488be9 mov rbp, rcx
0x181012f47: 754f jne 0x181012f98
0x181012f49: 488d0d5032c807 lea rcx, [rip + 0x7c83250]
0x181012f50: e86b3549ff call 0x1804a64c0
0x181012f55: 488d0d9411c807 lea rcx, [rip + 0x7c81194]
0x181012f5c: e85f3549ff call 0x1804a64c0
0x181012f61: 488d0d50ddc707 lea rcx, [rip + 0x7c7dd50]
0x181012f68: e8533549ff call 0x1804a64c0
0x181012f6d: 488d0dc426cf07 lea rcx, [rip + 0x7cf26c4]
0x181012f74: e8473549ff call 0x1804a64c0
0x181012f79: 488d0d6828ce07 lea rcx, [rip + 0x7ce2868]
0x181012f80: e83b3549ff call 0x1804a64c0
0x181012f85: 488d0db427d107 lea rcx, [rip + 0x7d127b4]
0x181012f8c: e82f3549ff call 0x1804a64c0
0x181012f91: c605a7090e0801 mov byte ptr [rip + 0x80e09a7], 1
0x181012f98: 488b050132c807 mov rax, qword ptr [rip + 0x7c83201]
0x181012f9f: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x181012fa6: 488b4940 mov rcx, qword ptr [rcx + 0x40]
0x181012faa: 4885c9 test rcx, rcx
0x181012fad: 0f8563010000 jne 0x181013116
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnCreateProjectile #96395; VA=0x181012fb3
0x181012fb3: 48897c2438 mov qword ptr [rsp + 0x38], rdi
0x181012fb8: 4c89742440 mov qword ptr [rsp + 0x40], r14
0x181012fbd: 48895c2430 mov qword ptr [rsp + 0x30], rbx
0x181012fc2: 488b156f26cf07 mov rdx, qword ptr [rip + 0x7cf266f]
0x181012fc9: 41be01000000 mov r14d, 1
0x181012fcf: 4885f6 test rsi, rsi
0x181012fd2: 7506 jne 0x181012fda
0x181012fd4: 33db xor ebx, ebx
0x181012fd6: 8bfb mov edi, ebx
0x181012fd8: eb4b jmp 0x181013025
0x181012fda: 803d8f8e110800 cmp byte ptr [rip + 0x8118e8f], 0
0x181012fe1: 4c8b06 mov r8, qword ptr [rsi]
0x181012fe4: 760e jbe 0x181012ff4
0x181012fe6: 498bc8 mov rcx, r8
0x181012fe9: e8b2d944ff call 0x1804609a0
0x181012fee: 33db xor ebx, ebx
0x181012ff0: 84c0 test al, al
0x181012ff2: eb2a jmp 0x18101301e
0x181012ff4: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x181012ffb: 33db xor ebx, ebx
0x181012ffd: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x181013004: 7214 jb 0x18101301a
0x181013006: 0fb6c8 movzx ecx, al
0x181013009: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x181013010: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x181013015: 418bc6 mov eax, r14d
0x181013018: 7402 je 0x18101301c
0x18101301a: 8bc3 mov eax, ebx
0x18101301c: 85c0 test eax, eax
0x18101301e: 488bfb mov rdi, rbx
0x181013021: 480f45fe cmovne rdi, rsi
0x181013025: 488b0d8cdcc707 mov rcx, qword ptr [rip + 0x7c7dc8c]
0x18101302c: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x181013033: 7505 jne 0x18101303a
0x181013035: e8c63649ff call 0x1804a6700
0x18101303a: 4533c0 xor r8d, r8d
0x18101303d: 33d2 xor edx, edx
0x18101303f: 488bcf mov rcx, rdi
0x181013042: e84947ec05 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x181013047: 84c0 test al, al
0x181013049: 0f85ad000000 jne 0x1810130fc
0x18101304f: 488b8d68010000 mov rcx, qword ptr [rbp + 0x168]
0x181013056: 4885c9 test rcx, rcx
0x181013059: 0f84cf000000 je 0x18101312e
0x18101305f: 4c8b058a10c807 mov r8, qword ptr [rip + 0x7c8108a]
0x181013066: 488bd7 mov rdx, rdi
0x181013069: e8c20fc303 call 0x184c44030
0x18101306e: ff8558010000 inc dword ptr [rbp + 0x158]
0x181013074: 33d2 xor edx, edx
0x181013076: ff855c010000 inc dword ptr [rbp + 0x15c]
0x18101307c: 488bcd mov rcx, rbp
0x18101307f: ff8d60010000 dec dword ptr [rbp + 0x160]
0x181013085: e846af5fff call 0x18060dfd0 ; Torappu.Battle.Ability.get_owner
0x18101308a: 488b155727ce07 mov rdx, qword ptr [rip + 0x7ce2757]
0x181013091: 488bf8 mov rdi, rax
0x181013094: 4885c0 test rax, rax
0x181013097: 7443 je 0x1810130dc
0x181013099: 803dd08d110800 cmp byte ptr [rip + 0x8118dd0], 0
0x1810130a0: 4c8b00 mov r8, qword ptr [rax]
0x1810130a3: 760c jbe 0x1810130b1
0x1810130a5: 498bc8 mov rcx, r8
0x1810130a8: e8f3d844ff call 0x1804609a0
0x1810130ad: 84c0 test al, al
0x1810130af: eb27 jmp 0x1810130d8
0x1810130b1: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x1810130b8: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x1810130bf: 7211 jb 0x1810130d2
0x1810130c1: 0fb6c8 movzx ecx, al
0x1810130c4: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x1810130cb: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x1810130d0: 7403 je 0x1810130d5
0x1810130d2: 448bf3 mov r14d, ebx
0x1810130d5: 4585f6 test r14d, r14d
0x1810130d8: 480f45df cmovne rbx, rdi
0x1810130dc: 83bd5c01000001 cmp dword ptr [rbp + 0x15c], 1
0x1810130e3: 7517 jne 0x1810130fc
0x1810130e5: 4885db test rbx, rbx
0x1810130e8: 7444 je 0x18101312e
0x1810130ea: 488b154f26d107 mov rdx, qword ptr [rip + 0x7d1264f]
0x1810130f1: 4533c0 xor r8d, r8d
0x1810130f4: 488bcb mov rcx, rbx
0x1810130f7: e80464b3ff call 0x180b49500 ; Torappu.Battle.Unit.SetSpineSkin
0x1810130fc: 488b5c2430 mov rbx, qword ptr [rsp + 0x30]
0x181013101: 488b7c2438 mov rdi, qword ptr [rsp + 0x38]
0x181013106: 4c8b742440 mov r14, qword ptr [rsp + 0x40]
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnCreateProjectile #96395; VA=0x18101310b
0x18101310b: 488b6c2448 mov rbp, qword ptr [rsp + 0x48]
0x181013110: 4883c420 add rsp, 0x20
0x181013114: 5e pop rsi
0x181013115: c3 ret
0x181013116: 4533c9 xor r9d, r9d
0x181013119: 4c8bc6 mov r8, rsi
0x18101311c: 488bd5 mov rdx, rbp
0x18101311f: 488b6c2448 mov rbp, qword ptr [rsp + 0x48]
0x181013124: 4883c420 add rsp, 0x20
0x181013128: 5e pop rsi
0x181013129: e9326f3902 jmp 0x1833aa060 ; XLua.DelegateBridge.__Gen_Delegate_Imp23
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnCreateProjectile #96395; VA=0x18101312e
0x18101312e: e83d3549ff call 0x1804a6670
0x181013133: cc int3
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnCreateProjectile #96395; VA=0x181013134
0x181013134: cc int3
0x181013135: cc int3
0x181013136: cc int3
0x181013137: cc int3
0x181013138: cc int3
0x181013139: cc int3
0x18101313a: cc int3
0x18101313b: cc int3
0x18101313c: cc int3
0x18101313d: cc int3
0x18101313e: cc int3
0x18101313f: cc int3
