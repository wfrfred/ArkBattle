0x180734850: mov qword ptr [rsp + 8], rbx
0x180734855: mov qword ptr [rsp + 0x10], rsi
0x18073485a: push rdi
0x18073485b: sub rsp, 0x30
0x18073485f: cmp byte ptr [rip + 0x89b9a0f], 0
0x180734866: mov rdi, r8
0x180734869: mov rsi, rdx
0x18073486c: mov rbx, rcx
0x18073486f: jne 0x180734884
0x180734871: lea rcx, [rip + 0x85df5c0]
0x180734878: call 0x1804a64c0
0x18073487d: mov byte ptr [rip + 0x89b99f1], 1
0x180734884: mov rax, qword ptr [rip + 0x85df5ad]
0x18073488b: cmp dword ptr [rax + 0xe0], 0
0x180734892: jne 0x1807348a3
0x180734894: mov rcx, rax
0x180734897: call 0x1804a6700
0x18073489c: mov rax, qword ptr [rip + 0x85df595]
0x1807348a3: mov rax, qword ptr [rax + 0xb8]
0x1807348aa: mov rcx, qword ptr [rax + 0x650]
0x1807348b1: test rcx, rcx
0x1807348b4: jne 0x1807348e5
0x1807348b6: xor edx, edx
0x1807348b8: mov rcx, rbx
0x1807348bb: call 0x180745ab0 ; Torappu.Battle.Entity.get_buffContainer
0x1807348c0: test rax, rax
0x1807348c3: je 0x18073490c
0x1807348c5: xor r9d, r9d
0x1807348c8: mov r8, rdi
0x1807348cb: mov rdx, rsi
0x1807348ce: mov rcx, rax
0x1807348d1: mov rbx, qword ptr [rsp + 0x40]
0x1807348d6: mov rsi, qword ptr [rsp + 0x48]
0x1807348db: add rsp, 0x30
0x1807348df: pop rdi
0x1807348e0: jmp 0x1806d5ab0 ; Torappu.Battle.Buff/BuffContainer.CheckTriggerableBuffByKeys
0x1807348e5: mov r9, rdi
0x1807348e8: mov qword ptr [rsp + 0x20], 0
0x1807348f1: mov r8, rsi
0x1807348f4: mov rdx, rbx
0x1807348f7: call 0x1833d2e50
0x1807348fc: mov rbx, qword ptr [rsp + 0x40]
0x180734901: mov rsi, qword ptr [rsp + 0x48]
0x180734906: add rsp, 0x30
0x18073490a: pop rdi
0x18073490b: ret
0x18073490c: call 0x1804a6670
0x180734911: int3
