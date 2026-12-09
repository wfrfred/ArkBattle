; Torappu.Battle.Entity._VerifyAbilityDamageMiss metadata=68245 VA=0x180744800 token=0x6010a96
0x180744800: 48895c2408 mov qword ptr [rsp + 8], rbx
0x180744805: 4889742410 mov qword ptr [rsp + 0x10], rsi
0x18074480a: 57 push rdi
0x18074480b: 4883ec30 sub rsp, 0x30
0x18074480f: 803dee9a9a0800 cmp byte ptr [rip + 0x89a9aee], 0
0x180744816: 410fb6f8 movzx edi, r8b
0x18074481a: 488bda mov rbx, rdx
0x18074481d: 488bf1 mov rsi, rcx
0x180744820: 754f jne 0x180744871
0x180744822: 488d0d4f625908 lea rcx, [rip + 0x859624f]
0x180744829: e8921cd6ff call 0x1804a64c0
0x18074482e: 488d0d03755908 lea rcx, [rip + 0x8597503]
0x180744835: e8861cd6ff call 0x1804a64c0
0x18074483a: 488d0df7f55c08 lea rcx, [rip + 0x85cf5f7]
0x180744841: e87a1cd6ff call 0x1804a64c0
0x180744846: 488d0dfb335008 lea rcx, [rip + 0x85033fb]
0x18074484d: e86e1cd6ff call 0x1804a64c0
0x180744852: 488d0d5fc45408 lea rcx, [rip + 0x854c45f]
0x180744859: e8621cd6ff call 0x1804a64c0
0x18074485e: 488d0d239a6408 lea rcx, [rip + 0x8649a23]
0x180744865: e8561cd6ff call 0x1804a64c0
0x18074486a: c605939a9a0801 mov byte ptr [rip + 0x89a9a93], 1
0x180744871: 488b05c0f55c08 mov rax, qword ptr [rip + 0x85cf5c0]
0x180744878: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x18074487f: 750f jne 0x180744890
0x180744881: 488bc8 mov rcx, rax
0x180744884: e8771ed6ff call 0x1804a6700
0x180744889: 488b05a8f55c08 mov rax, qword ptr [rip + 0x85cf5a8]
0x180744890: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x180744897: 488b88d00a0000 mov rcx, qword ptr [rax + 0xad0]
0x18074489e: 4885c9 test rcx, rcx
0x1807448a1: 0f85a3010000 jne 0x180744a4a
0x1807448a7: 4084ff test dil, dil
0x1807448aa: 0f8588010000 jne 0x180744a38
0x1807448b0: 488b0d91335008 mov rcx, qword ptr [rip + 0x8503391]
0x1807448b7: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x1807448be: 7505 jne 0x1807448c5
0x1807448c0: e83b1ed6ff call 0x1804a6700
0x1807448c5: 33d2 xor edx, edx
0x1807448c7: 488bcb mov rcx, rbx
0x1807448ca: e891fe2000 call 0x180954760 ; Torappu.Battle.Modifier.get_attackType
0x1807448cf: 83f804 cmp eax, 4
0x1807448d2: 0f8460010000 je 0x180744a38
0x1807448d8: 488b0d69335008 mov rcx, qword ptr [rip + 0x8503369]
0x1807448df: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x1807448e6: 7505 jne 0x1807448ed
0x1807448e8: e8131ed6ff call 0x1804a6700
0x1807448ed: 33d2 xor edx, edx
0x1807448ef: 488bcb mov rcx, rbx
0x1807448f2: e8c9102100 call 0x1809559c0 ; Torappu.Battle.Modifier.get_source
0x1807448f7: 488b0dbac35408 mov rcx, qword ptr [rip + 0x854c3ba]
0x1807448fe: 488bd8 mov rbx, rax
0x180744901: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180744908: 7505 jne 0x18074490f
0x18074490a: e8f11dd6ff call 0x1804a6700
0x18074490f: 4533c0 xor r8d, r8d
0x180744912: 33d2 xor edx, edx
0x180744914: 488bcb mov rcx, rbx
0x180744917: e8742e7906 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x18074491c: 84c0 test al, al
0x18074491e: 0f8514010000 jne 0x180744a38
0x180744924: 488b0d5d996408 mov rcx, qword ptr [rip + 0x864995d]
0x18074492b: e880ecf204 call 0x1856735b0
0x180744930: 4885c0 test rax, rax
0x180744933: 0f8439010000 je 0x180744a72
0x180744939: 33d2 xor edx, edx
0x18074493b: 488bc8 mov rcx, rax
0x18074493e: e82d3cf3ff call 0x180678570 ; Torappu.Battle.BattleController.get_context
0x180744943: 4885c0 test rax, rax
0x180744946: 0f8426010000 je 0x180744a72
0x18074494c: 488b4838 mov rcx, qword ptr [rax + 0x38]
0x180744950: 4885c9 test rcx, rcx
0x180744953: 0f8419010000 je 0x180744a72
0x180744959: 488b1518615908 mov rdx, qword ptr [rip + 0x8596118]
0x180744960: e8bbcc3405 call 0x185a91620
0x180744965: 488b0d4cc35408 mov rcx, qword ptr [rip + 0x854c34c]
0x18074496c: 488bd8 mov rbx, rax
0x18074496f: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180744976: 7505 jne 0x18074497d
0x180744978: e8831dd6ff call 0x1804a6700
0x18074497d: 4533c0 xor r8d, r8d
0x180744980: 33d2 xor edx, edx
0x180744982: 488bcb mov rcx, rbx
0x180744985: e8a62f7906 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x18074498a: 84c0 test al, al
0x18074498c: 0f8588000000 jne 0x180744a1a
0x180744992: 488b0def986408 mov rcx, qword ptr [rip + 0x86498ef]
0x180744999: e812ecf204 call 0x1856735b0
0x18074499e: 4885c0 test rax, rax
0x1807449a1: 0f84cb000000 je 0x180744a72
0x1807449a7: 33d2 xor edx, edx
0x1807449a9: 488bc8 mov rcx, rax
0x1807449ac: e8bf3bf3ff call 0x180678570 ; Torappu.Battle.BattleController.get_context
0x1807449b1: 4885c0 test rax, rax
0x1807449b4: 0f84b8000000 je 0x180744a72
0x1807449ba: 488b4828 mov rcx, qword ptr [rax + 0x28]
0x1807449be: 4885c9 test rcx, rcx
0x1807449c1: 0f84ab000000 je 0x180744a72
0x1807449c7: 488b156a735908 mov rdx, qword ptr [rip + 0x859736a]
0x1807449ce: e86dd43405 call 0x185a91e40
0x1807449d3: 488b0ddec25408 mov rcx, qword ptr [rip + 0x854c2de]
0x1807449da: 488bd8 mov rbx, rax
0x1807449dd: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x1807449e4: 7505 jne 0x1807449eb
0x1807449e6: e8151dd6ff call 0x1804a6700
0x1807449eb: 4533c0 xor r8d, r8d
0x1807449ee: 33d2 xor edx, edx
0x1807449f0: 488bcb mov rcx, rbx
0x1807449f3: e8382f7906 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x1807449f8: 84c0 test al, al
0x1807449fa: 743c je 0x180744a38
0x1807449fc: 4885db test rbx, rbx
0x1807449ff: 7471 je 0x180744a72
0x180744a01: 33d2 xor edx, edx
0x180744a03: 488bcb mov rcx, rbx
0x180744a06: 488b5c2440 mov rbx, qword ptr [rsp + 0x40]
0x180744a0b: 488b742448 mov rsi, qword ptr [rsp + 0x48]
0x180744a10: 4883c430 add rsp, 0x30
0x180744a14: 5f pop rdi
0x180744a15: e9e68cecff jmp 0x18060d700 ; Torappu.Battle.Ability.get_damageMissFlag
0x180744a1a: 4885db test rbx, rbx
0x180744a1d: 7453 je 0x180744a72
0x180744a1f: 33d2 xor edx, edx
0x180744a21: 488bcb mov rcx, rbx
0x180744a24: 488b5c2440 mov rbx, qword ptr [rsp + 0x40]
0x180744a29: 488b742448 mov rsi, qword ptr [rsp + 0x48]
0x180744a2e: 4883c430 add rsp, 0x30
0x180744a32: 5f pop rdi
0x180744a33: e9c8dc2200 jmp 0x180972700 ; Torappu.Battle.Projectile.get_damageMissFlag
0x180744a38: 32c0 xor al, al
0x180744a3a: 488b5c2440 mov rbx, qword ptr [rsp + 0x40]
0x180744a3f: 488b742448 mov rsi, qword ptr [rsp + 0x48]
0x180744a44: 4883c430 add rsp, 0x30
0x180744a48: 5f pop rdi
0x180744a49: c3 ret
0x180744a4a: 440fb6cf movzx r9d, dil
0x180744a4e: 48c744242000000000 mov qword ptr [rsp + 0x20], 0
0x180744a57: 4c8bc3 mov r8, rbx
0x180744a5a: 488bd6 mov rdx, rsi
0x180744a5d: e84e12ce02 call 0x183425cb0 ; XLua.DelegateBridge.__Gen_Delegate_Imp3197
0x180744a62: 488b5c2440 mov rbx, qword ptr [rsp + 0x40]
0x180744a67: 488b742448 mov rsi, qword ptr [rsp + 0x48]
0x180744a6c: 4883c430 add rsp, 0x30
0x180744a70: 5f pop rdi
0x180744a71: c3 ret
0x180744a72: e8f91bd6ff call 0x1804a6670
0x180744a77: cc int3
; Continuation of Torappu.Battle.Entity._VerifyAbilityDamageMiss #68245; VA=0x180744a78
0x180744a78: cc int3
0x180744a79: cc int3
0x180744a7a: cc int3
0x180744a7b: cc int3
0x180744a7c: cc int3
0x180744a7d: cc int3
0x180744a7e: cc int3
0x180744a7f: cc int3
