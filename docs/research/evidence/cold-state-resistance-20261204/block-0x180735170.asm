0x180735170: mov qword ptr [rsp + 8], rbx
0x180735175: push rdi
0x180735176: sub rsp, 0x20
0x18073517a: cmp byte ptr [rip + 0x89b90f7], 0
0x180735181: mov rdi, rdx
0x180735184: mov rbx, rcx
0x180735187: jne 0x18073519c
0x180735189: lea rcx, [rip + 0x85deca8]
0x180735190: call 0x1804a64c0
0x180735195: mov byte ptr [rip + 0x89b90dc], 1
0x18073519c: mov rax, qword ptr [rip + 0x85dec95]
0x1807351a3: cmp dword ptr [rax + 0xe0], 0
0x1807351aa: jne 0x1807351bb
0x1807351ac: mov rcx, rax
0x1807351af: call 0x1804a6700
0x1807351b4: mov rax, qword ptr [rip + 0x85dec7d]
0x1807351bb: mov rax, qword ptr [rax + 0xb8]
0x1807351c2: mov rcx, qword ptr [rax + 0x668]
0x1807351c9: test rcx, rcx
0x1807351cc: jne 0x1807351f5
0x1807351ce: xor edx, edx
0x1807351d0: mov rcx, rbx
0x1807351d3: call 0x180745ab0 ; Torappu.Battle.Entity.get_buffContainer
0x1807351d8: test rax, rax
0x1807351db: je 0x18073520d
0x1807351dd: xor r8d, r8d
0x1807351e0: mov rdx, rdi
0x1807351e3: mov rcx, rax
0x1807351e6: mov rbx, qword ptr [rsp + 0x30]
0x1807351eb: add rsp, 0x20
0x1807351ef: pop rdi
0x1807351f0: jmp 0x1806d79d0 ; Torappu.Battle.Buff/BuffContainer.ContainsBuff
0x1807351f5: xor r9d, r9d
0x1807351f8: mov r8, rdi
0x1807351fb: mov rdx, rbx
0x1807351fe: mov rbx, qword ptr [rsp + 0x30]
0x180735203: add rsp, 0x20
0x180735207: pop rdi
0x180735208: jmp 0x183407e50
0x18073520d: call 0x1804a6670
0x180735212: int3
