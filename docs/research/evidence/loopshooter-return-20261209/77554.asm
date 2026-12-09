; Torappu.Battle.BoomberangAttackTrigger.Search metadata=77554 VA=0x180a9aef0 token=0x6012ef3
0x180a9aef0: 48895c2410 mov qword ptr [rsp + 0x10], rbx
0x180a9aef5: 56 push rsi
0x180a9aef6: 4883ec20 sub rsp, 0x20
0x180a9aefa: 803db251650800 cmp byte ptr [rip + 0x86551b2], 0
0x180a9af01: 0fb6f2 movzx esi, dl
0x180a9af04: 488bd9 mov rbx, rcx
0x180a9af07: 751f jne 0x180a9af28
0x180a9af09: 488d0df8ad1f08 lea rcx, [rip + 0x81fadf8]
0x180a9af10: e8abb5a0ff call 0x1804a64c0
0x180a9af15: 488d0d9c5d1f08 lea rcx, [rip + 0x81f5d9c]
0x180a9af1c: e89fb5a0ff call 0x1804a64c0
0x180a9af21: c6058b51650801 mov byte ptr [rip + 0x865518b], 1
0x180a9af28: 488b05d9ad1f08 mov rax, qword ptr [rip + 0x81fadd9]
0x180a9af2f: 4c8b80b8000000 mov r8, qword ptr [rax + 0xb8]
0x180a9af36: 498b4808 mov rcx, qword ptr [r8 + 8]
0x180a9af3a: 4885c9 test rcx, rcx
0x180a9af3d: 756c jne 0x180a9afab
; Continuation of Torappu.Battle.BoomberangAttackTrigger.Search #77554; VA=0x180a9af3f
0x180a9af3f: 48897c2430 mov qword ptr [rsp + 0x30], rdi
0x180a9af44: 488b0d6d5d1f08 mov rcx, qword ptr [rip + 0x81f5d6d]
0x180a9af4b: 488b7b50 mov rdi, qword ptr [rbx + 0x50]
0x180a9af4f: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180a9af56: 7505 jne 0x180a9af5d
0x180a9af58: e8a3b7a0ff call 0x1804a6700
0x180a9af5d: 4533c0 xor r8d, r8d
0x180a9af60: 33d2 xor edx, edx
0x180a9af62: 488bcf mov rcx, rdi
0x180a9af65: e8c6c94306 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180a9af6a: 488b7c2430 mov rdi, qword ptr [rsp + 0x30]
0x180a9af6f: 84c0 test al, al
0x180a9af71: 741f je 0x180a9af92
; Continuation of Torappu.Battle.BoomberangAttackTrigger.Search #77554; VA=0x180a9af73
0x180a9af73: 488b4b50 mov rcx, qword ptr [rbx + 0x50]
0x180a9af77: 4885c9 test rcx, rcx
0x180a9af7a: 7448 je 0x180a9afc4
0x180a9af7c: 33d2 xor edx, edx
0x180a9af7e: e80d875700 call 0x181013690 ; Torappu.Battle.Abilities.BoomberangTrait.get_hasValidProjectile
0x180a9af83: 84c0 test al, al
0x180a9af85: 750b jne 0x180a9af92
0x180a9af87: 488b5c2438 mov rbx, qword ptr [rsp + 0x38]
0x180a9af8c: 4883c420 add rsp, 0x20
0x180a9af90: 5e pop rsi
0x180a9af91: c3 ret
0x180a9af92: 4533c0 xor r8d, r8d
0x180a9af95: 400fb6d6 movzx edx, sil
0x180a9af99: 488bcb mov rcx, rbx
0x180a9af9c: 488b5c2438 mov rbx, qword ptr [rsp + 0x38]
0x180a9afa1: 4883c420 add rsp, 0x20
0x180a9afa5: 5e pop rsi
0x180a9afa6: e9d5f80300 jmp 0x180ada880 ; Torappu.Battle.SelectorTrigger.Search
0x180a9afab: 4533c9 xor r9d, r9d
0x180a9afae: 440fb6c6 movzx r8d, sil
0x180a9afb2: 488bd3 mov rdx, rbx
0x180a9afb5: 488b5c2438 mov rbx, qword ptr [rsp + 0x38]
0x180a9afba: 4883c420 add rsp, 0x20
0x180a9afbe: 5e pop rsi
0x180a9afbf: e92c92ce02 jmp 0x1837841f0 ; XLua.DelegateBridge.__Gen_Delegate_Imp87
0x180a9afc4: e8a7b6a0ff call 0x1804a6670
0x180a9afc9: cc int3
; Continuation of Torappu.Battle.BoomberangAttackTrigger.Search #77554; VA=0x180a9afca
0x180a9afca: cc int3
0x180a9afcb: cc int3
0x180a9afcc: cc int3
0x180a9afcd: cc int3
0x180a9afce: cc int3
0x180a9afcf: cc int3
