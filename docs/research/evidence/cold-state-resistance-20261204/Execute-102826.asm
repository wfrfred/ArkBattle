; Torappu.Battle.Action.Nodes/IfElse.Execute metadata=102826 VA=0x181219220
0x181219220: mov qword ptr [rsp + 8], rbx
0x181219225: mov qword ptr [rsp + 0x10], rbp
0x18121922a: mov qword ptr [rsp + 0x18], rsi
0x18121922f: push rdi
0x181219230: sub rsp, 0x30
0x181219234: cmp byte ptr [rip + 0x7edc01c], 0
0x18121923b: mov rdi, r9
0x18121923e: mov esi, r8d
0x181219241: mov rbp, rdx
0x181219244: mov rbx, rcx
0x181219247: jne 0x18121925c
0x181219249: lea rcx, [rip + 0x7b8fd40]
0x181219250: call 0x1804a64c0
0x181219255: mov byte ptr [rip + 0x7edbffb], 1
0x18121925c: mov rax, qword ptr [rip + 0x7b8fd2d]
0x181219263: mov r10, qword ptr [rax + 0xb8]
0x18121926a: mov rcx, qword ptr [r10 + 8]
0x18121926e: test rcx, rcx
0x181219271: jne 0x1812192c1
0x181219273: cmp qword ptr [rbx + 0x10], rcx
0x181219277: je 0x1812192bd
0x181219279: mov rdx, qword ptr [rbx + 0x10]
0x18121927d: mov ecx, 6
0x181219282: mov r9d, esi
0x181219285: mov qword ptr [rsp + 0x20], rdi
0x18121928a: mov r8, rbp
0x18121928d: call 0x18004bc60
0x181219292: mov qword ptr [rsp + 0x20], 0
0x18121929b: mov r9, rdi
0x18121929e: mov r8, rbp
0x1812192a1: mov edx, esi
0x1812192a3: test al, al
0x1812192a5: je 0x1812192b2
0x1812192a7: mov rcx, qword ptr [rbx + 0x18]
0x1812192ab: call 0x181299800 ; Torappu.Battle.Action.ActionUtil.RunActions
0x1812192b0: jmp 0x1812192dd
0x1812192b2: mov rcx, qword ptr [rbx + 0x20]
0x1812192b6: call 0x181299800 ; Torappu.Battle.Action.ActionUtil.RunActions
0x1812192bb: jmp 0x1812192dd
0x1812192bd: xor al, al
0x1812192bf: jmp 0x1812192dd
0x1812192c1: mov qword ptr [rsp + 0x28], 0
0x1812192ca: mov r9d, esi
0x1812192cd: mov r8, rbp
0x1812192d0: mov qword ptr [rsp + 0x20], rdi
0x1812192d5: mov rdx, rbx
0x1812192d8: call 0x1831d8cc0
0x1812192dd: mov rbx, qword ptr [rsp + 0x40]
0x1812192e2: mov rbp, qword ptr [rsp + 0x48]
0x1812192e7: mov rsi, qword ptr [rsp + 0x50]
0x1812192ec: add rsp, 0x30
0x1812192f0: pop rdi
0x1812192f1: ret
