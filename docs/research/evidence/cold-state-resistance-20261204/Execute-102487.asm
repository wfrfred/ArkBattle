; Torappu.Battle.Action.Nodes/CheckAbnormalFlag.Execute metadata=102487 VA=0x1811f4160
0x1811f4160: mov qword ptr [rsp + 8], rbx
0x1811f4165: mov qword ptr [rsp + 0x10], rbp
0x1811f416a: mov qword ptr [rsp + 0x18], rsi
0x1811f416f: push rdi
0x1811f4170: sub rsp, 0x30
0x1811f4174: cmp byte ptr [rip + 0x7f00f8c], 0
0x1811f417b: mov rdi, r9
0x1811f417e: mov ebp, r8d
0x1811f4181: mov rsi, rdx
0x1811f4184: mov rbx, rcx
0x1811f4187: jne 0x1811f41a8
0x1811f4189: lea rcx, [rip + 0x7b5bdc0]
0x1811f4190: call 0x1804a64c0
0x1811f4195: lea rcx, [rip + 0x7a9cb1c]
0x1811f419c: call 0x1804a64c0
0x1811f41a1: mov byte ptr [rip + 0x7f00f5f], 1
0x1811f41a8: mov rax, qword ptr [rip + 0x7b5bda1]
0x1811f41af: mov r8, qword ptr [rax + 0xb8]
0x1811f41b6: mov rcx, qword ptr [r8 + 8]
0x1811f41ba: test rcx, rcx
0x1811f41bd: jne 0x1811f4261
0x1811f41c3: mov edx, dword ptr [rbx + 0x14]
0x1811f41c6: xor r8d, r8d
0x1811f41c9: mov rcx, rdi
0x1811f41cc: call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x1811f41d1: mov rcx, qword ptr [rip + 0x7a9cae0]
0x1811f41d8: mov rdi, rax
0x1811f41db: cmp dword ptr [rcx + 0xe0], 0
0x1811f41e2: jne 0x1811f41e9
0x1811f41e4: call 0x1804a6700
0x1811f41e9: xor r8d, r8d
0x1811f41ec: xor edx, edx
0x1811f41ee: mov rcx, rdi
0x1811f41f1: call 0x186ed7790
0x1811f41f6: test al, al
0x1811f41f8: jne 0x1811f425d
0x1811f41fa: mov rcx, qword ptr [rbx + 0x20]
0x1811f41fe: xor edx, edx
0x1811f4200: call 0x1861155e0
0x1811f4205: test al, al
0x1811f4207: je 0x1811f420e
0x1811f4209: mov esi, dword ptr [rbx + 0x10]
0x1811f420c: jmp 0x1811f4231
0x1811f420e: test rsi, rsi
0x1811f4211: je 0x1811f4292
0x1811f4213: mov r8d, dword ptr [rbx + 0x10]
0x1811f4217: mov r9b, 1
0x1811f421a: mov rdx, qword ptr [rbx + 0x20]
0x1811f421e: mov rcx, rsi
0x1811f4221: mov qword ptr [rsp + 0x20], 0
0x1811f422a: call 0x182379fb0 ; Torappu.Blackboard.GetIntOrDefault
0x1811f422f: mov esi, eax
0x1811f4231: movzx ebx, byte ptr [rbx + 0x18]
0x1811f4235: test rdi, rdi
0x1811f4238: je 0x1811f4292
0x1811f423a: xor edx, edx
0x1811f423c: mov rcx, rdi
0x1811f423f: call 0x1807457d0 ; Torappu.Battle.Entity.get_attributes
0x1811f4244: test rax, rax
0x1811f4247: je 0x1811f4292
0x1811f4249: xor r8d, r8d
0x1811f424c: mov edx, esi
0x1811f424e: mov rcx, rax
0x1811f4251: call 0x1806836d0 ; Torappu.Battle.Attributes.GetAbnormalFlag
0x1811f4256: cmp al, bl
0x1811f4258: setne al
0x1811f425b: jmp 0x1811f427d
0x1811f425d: xor al, al
0x1811f425f: jmp 0x1811f427d
0x1811f4261: mov qword ptr [rsp + 0x28], 0
0x1811f426a: mov r9d, ebp
0x1811f426d: mov r8, rsi
0x1811f4270: mov qword ptr [rsp + 0x20], rdi
0x1811f4275: mov rdx, rbx
0x1811f4278: call 0x1831d8cc0
0x1811f427d: mov rbx, qword ptr [rsp + 0x40]
0x1811f4282: mov rbp, qword ptr [rsp + 0x48]
0x1811f4287: mov rsi, qword ptr [rsp + 0x50]
0x1811f428c: add rsp, 0x30
0x1811f4290: pop rdi
0x1811f4291: ret
0x1811f4292: call 0x1804a6670
0x1811f4297: int3
