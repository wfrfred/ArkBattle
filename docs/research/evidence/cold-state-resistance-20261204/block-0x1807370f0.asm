0x1807370f0: mov qword ptr [rsp + 8], rbx
0x1807370f5: push rdi
0x1807370f6: sub rsp, 0x20
0x1807370fa: cmp byte ptr [rip + 0x89b7120], 0
0x180737101: mov edi, edx
0x180737103: mov rbx, rcx
0x180737106: jne 0x18073711b
0x180737108: lea rcx, [rip + 0x85dcd29]
0x18073710f: call 0x1804a64c0
0x180737114: mov byte ptr [rip + 0x89b7106], 1
0x18073711b: mov rax, qword ptr [rip + 0x85dcd16]
0x180737122: cmp dword ptr [rax + 0xe0], 0
0x180737129: jne 0x18073713a
0x18073712b: mov rcx, rax
0x18073712e: call 0x1804a6700
0x180737133: mov rax, qword ptr [rip + 0x85dccfe]
0x18073713a: mov rax, qword ptr [rax + 0xb8]
0x180737141: mov rcx, qword ptr [rax + 0x3b0]
0x180737148: test rcx, rcx
0x18073714b: jne 0x180737173
0x18073714d: xor edx, edx
0x18073714f: mov rcx, rbx
0x180737152: call 0x1807457d0 ; Torappu.Battle.Entity.get_attributes
0x180737157: test rax, rax
0x18073715a: je 0x18073718b
0x18073715c: xor r8d, r8d
0x18073715f: mov edx, edi
0x180737161: mov rcx, rax
0x180737164: mov rbx, qword ptr [rsp + 0x30]
0x180737169: add rsp, 0x20
0x18073716d: pop rdi
0x18073716e: jmp 0x180683830 ; Torappu.Battle.Attributes.GetAbnormalResistance
0x180737173: xor r9d, r9d
0x180737176: mov r8d, edi
0x180737179: mov rdx, rbx
0x18073717c: mov rbx, qword ptr [rsp + 0x30]
0x180737181: add rsp, 0x20
0x180737185: pop rdi
0x180737186: jmp 0x183421200
0x18073718b: call 0x1804a6670
0x180737190: int3
