; Torappu.Battle.Entity.get_oneMinusStatusResistance metadata=68009 VA=0x18074b710
0x18074b710: push rbx
0x18074b712: sub rsp, 0x20
0x18074b716: cmp byte ptr [rip + 0x89a2b03], 0
0x18074b71d: mov rbx, rcx
0x18074b720: jne 0x18074b735
0x18074b722: lea rcx, [rip + 0x85c870f]
0x18074b729: call 0x1804a64c0
0x18074b72e: mov byte ptr [rip + 0x89a2aeb], 1
0x18074b735: mov rax, qword ptr [rip + 0x85c86fc]
0x18074b73c: cmp dword ptr [rax + 0xe0], 0
0x18074b743: jne 0x18074b754
0x18074b745: mov rcx, rax
0x18074b748: call 0x1804a6700
0x18074b74d: mov rax, qword ptr [rip + 0x85c86e4]
0x18074b754: mov rax, qword ptr [rax + 0xb8]
0x18074b75b: mov rcx, qword ptr [rax + 0x3a8]
0x18074b762: test rcx, rcx
0x18074b765: jne 0x18074b78b
0x18074b767: xor edx, edx
0x18074b769: mov rcx, rbx
0x18074b76c: call 0x1807457d0 ; Torappu.Battle.Entity.get_attributes
0x18074b771: test rax, rax
0x18074b774: je 0x18074b79b
0x18074b776: xor r8d, r8d
0x18074b779: mov edx, 0x1a
0x18074b77e: mov rcx, rax
0x18074b781: add rsp, 0x20
0x18074b785: pop rbx
0x18074b786: jmp 0x180683df0 ; Torappu.Battle.Attributes.GetValue
0x18074b78b: xor r8d, r8d
0x18074b78e: mov rdx, rbx
0x18074b791: add rsp, 0x20
0x18074b795: pop rbx
0x18074b796: jmp 0x1833de430
0x18074b79b: call 0x1804a6670
0x18074b7a0: int3
