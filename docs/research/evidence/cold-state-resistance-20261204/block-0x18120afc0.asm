0x18120afc0: mov qword ptr [rsp + 8], rbx
0x18120afc5: mov qword ptr [rsp + 0x10], rbp
0x18120afca: mov qword ptr [rsp + 0x18], rsi
0x18120afcf: push rdi
0x18120afd0: sub rsp, 0x30
0x18120afd4: cmp byte ptr [rip + 0x7eea1a0], 0
0x18120afdb: mov rdi, r9
0x18120afde: mov rbx, r8
0x18120afe1: mov rbp, rdx
0x18120afe4: mov rsi, rcx
0x18120afe7: jne 0x18120b014
0x18120afe9: lea rcx, [rip + 0x7b4be60]
0x18120aff0: call 0x1804a64c0
0x18120aff5: lea rcx, [rip + 0x7a85cbc]
0x18120affc: call 0x1804a64c0
0x18120b001: lea rcx, [rip + 0x7aea7e0]
0x18120b008: call 0x1804a64c0
0x18120b00d: mov byte ptr [rip + 0x7eea167], 1
0x18120b014: mov rax, qword ptr [rip + 0x7b4be35]
0x18120b01b: mov rcx, qword ptr [rax + 0xb8]
0x18120b022: mov rcx, qword ptr [rcx + 0x18]
0x18120b026: test rcx, rcx
0x18120b029: jne 0x18120b0e9
0x18120b02f: cmp byte ptr [rsi + 0x22], cl
0x18120b032: jne 0x18120b050
0x18120b034: test rbx, rbx
0x18120b037: je 0x18120b11a
0x18120b03d: xor r8d, r8d
0x18120b040: mov rdx, rbp
0x18120b043: mov rcx, rbx
0x18120b046: call 0x180735170 ; Torappu.Battle.Entity.ContainsBuff
0x18120b04b: jmp 0x18120b105
0x18120b050: cmp byte ptr [rsi + 0x28], 0
0x18120b054: je 0x18120b0d1
0x18120b056: mov rdx, qword ptr [rip + 0x7aea78b]
0x18120b05d: mov rcx, rdi
0x18120b060: call 0x1800057a0
0x18120b065: mov rcx, qword ptr [rip + 0x7a85c4c]
0x18120b06c: mov rdi, rax
0x18120b06f: cmp dword ptr [rcx + 0xe0], 0
0x18120b076: jne 0x18120b07d
0x18120b078: call 0x1804a6700
0x18120b07d: xor r8d, r8d
0x18120b080: xor edx, edx
0x18120b082: mov rcx, rdi
0x18120b085: call 0x186ed7790
0x18120b08a: test al, al
0x18120b08c: jne 0x18120b0cd
0x18120b08e: test rdi, rdi
0x18120b091: je 0x18120b11a
0x18120b097: mov ecx, 0xa7
0x18120b09c: mov rdx, rdi
0x18120b09f: call 0x180005610
0x18120b0a4: mov rcx, qword ptr [rip + 0x7a85c0d]
0x18120b0ab: mov rdi, rax
0x18120b0ae: cmp dword ptr [rcx + 0xe0], 0
0x18120b0b5: jne 0x18120b0bc
0x18120b0b7: call 0x1804a6700
0x18120b0bc: xor r8d, r8d
0x18120b0bf: xor edx, edx
0x18120b0c1: mov rcx, rdi
0x18120b0c4: call 0x186ed7790
0x18120b0c9: test al, al
0x18120b0cb: je 0x18120b0d1
0x18120b0cd: xor al, al
0x18120b0cf: jmp 0x18120b105
0x18120b0d1: test rbx, rbx
0x18120b0d4: je 0x18120b11a
0x18120b0d6: xor r9d, r9d
0x18120b0d9: mov r8, rdi
0x18120b0dc: mov rdx, rbp
0x18120b0df: mov rcx, rbx
0x18120b0e2: call 0x1807350a0 ; Torappu.Battle.Entity.ContainsBuffFromCertainSource
0x18120b0e7: jmp 0x18120b105
0x18120b0e9: mov qword ptr [rsp + 0x28], 0
0x18120b0f2: mov r9, rbx
0x18120b0f5: mov r8, rbp
0x18120b0f8: mov qword ptr [rsp + 0x20], rdi
0x18120b0fd: mov rdx, rsi
0x18120b100: call 0x1834d3e20
0x18120b105: mov rbx, qword ptr [rsp + 0x40]
0x18120b10a: mov rbp, qword ptr [rsp + 0x48]
0x18120b10f: mov rsi, qword ptr [rsp + 0x50]
0x18120b114: add rsp, 0x30
0x18120b118: pop rdi
0x18120b119: ret
0x18120b11a: call 0x1804a6670
0x18120b11f: int3
