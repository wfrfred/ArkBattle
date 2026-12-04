; Torappu.Battle.Action.Nodes/CheckAbnormalImmune.Execute metadata=102493 VA=0x1811f4690
0x1811f4690: mov qword ptr [rsp + 8], rbx
0x1811f4695: mov qword ptr [rsp + 0x10], rbp
0x1811f469a: mov qword ptr [rsp + 0x18], rsi
0x1811f469f: push rdi
0x1811f46a0: sub rsp, 0x30
0x1811f46a4: cmp byte ptr [rip + 0x7f00a62], 0
0x1811f46ab: mov rdi, r9
0x1811f46ae: mov esi, r8d
0x1811f46b1: mov rbp, rdx
0x1811f46b4: mov rbx, rcx
0x1811f46b7: jne 0x1811f46d8
0x1811f46b9: lea rcx, [rip + 0x7b5bd30]
0x1811f46c0: call 0x1804a64c0
0x1811f46c5: lea rcx, [rip + 0x7a9c5ec]
0x1811f46cc: call 0x1804a64c0
0x1811f46d1: mov byte ptr [rip + 0x7f00a35], 1
0x1811f46d8: mov rax, qword ptr [rip + 0x7b5bd11]
0x1811f46df: mov r8, qword ptr [rax + 0xb8]
0x1811f46e6: mov rcx, qword ptr [r8 + 8]
0x1811f46ea: test rcx, rcx
0x1811f46ed: jne 0x1811f4758
0x1811f46ef: mov edx, dword ptr [rbx + 0x14]
0x1811f46f2: xor r8d, r8d
0x1811f46f5: mov rcx, rdi
0x1811f46f8: call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x1811f46fd: mov rcx, qword ptr [rip + 0x7a9c5b4]
0x1811f4704: mov rdi, rax
0x1811f4707: cmp dword ptr [rcx + 0xe0], 0
0x1811f470e: jne 0x1811f4715
0x1811f4710: call 0x1804a6700
0x1811f4715: xor r8d, r8d
0x1811f4718: xor edx, edx
0x1811f471a: mov rcx, rdi
0x1811f471d: call 0x186ed7790
0x1811f4722: test al, al
0x1811f4724: jne 0x1811f4754
0x1811f4726: movzx esi, byte ptr [rbx + 0x18]
0x1811f472a: test rdi, rdi
0x1811f472d: je 0x1811f4789
0x1811f472f: xor edx, edx
0x1811f4731: mov rcx, rdi
0x1811f4734: call 0x1807457d0 ; Torappu.Battle.Entity.get_attributes
0x1811f4739: test rax, rax
0x1811f473c: je 0x1811f4789
0x1811f473e: mov edx, dword ptr [rbx + 0x10]
0x1811f4741: xor r8d, r8d
0x1811f4744: mov rcx, rax
0x1811f4747: call 0x1806837c0 ; Torappu.Battle.Attributes.GetAbnormalImmune
0x1811f474c: cmp al, sil
0x1811f474f: setne al
0x1811f4752: jmp 0x1811f4774
0x1811f4754: xor al, al
0x1811f4756: jmp 0x1811f4774
0x1811f4758: mov qword ptr [rsp + 0x28], 0
0x1811f4761: mov r9d, esi
0x1811f4764: mov r8, rbp
0x1811f4767: mov qword ptr [rsp + 0x20], rdi
0x1811f476c: mov rdx, rbx
0x1811f476f: call 0x1831d8cc0
0x1811f4774: mov rbx, qword ptr [rsp + 0x40]
0x1811f4779: mov rbp, qword ptr [rsp + 0x48]
0x1811f477e: mov rsi, qword ptr [rsp + 0x50]
0x1811f4783: add rsp, 0x30
0x1811f4787: pop rdi
0x1811f4788: ret
0x1811f4789: call 0x1804a6670
0x1811f478e: int3
