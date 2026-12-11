0x18115df75: 488b0dcc9cae07 mov rcx, qword ptr [rip + 0x7ae9ccc] 
0x18115df7c: 4439b9e0000000 cmp dword ptr [rcx + 0xe0], r15d 
0x18115df83: 7505 jne 0x18115df8a 
0x18115df85: e8768734ff call 0x1804a6700 
0x18115df8a: ba07000000 mov edx, 7 
0x18115df8f: 488d4c2450 lea rcx, [rsp + 0x50] 
0x18115df94: 4533c0 xor r8d, r8d 
0x18115df97: e8945c7fff call 0x180953c30 ; Torappu.Battle.Modifier.SetSharedFlag
0x18115df9c: 44387e21 cmp byte ptr [rsi + 0x21], r15b 
0x18115dfa0: 7427 je 0x18115dfc9 
0x18115dfa2: 488b0d9f9cae07 mov rcx, qword ptr [rip + 0x7ae9c9f] 
0x18115dfa9: 4439b9e0000000 cmp dword ptr [rcx + 0xe0], r15d 
0x18115dfb0: 7505 jne 0x18115dfb7 
0x18115dfb2: e8498734ff call 0x1804a6700 
0x18115dfb7: 4533c0 xor r8d, r8d 
0x18115dfba: 488d4c2450 lea rcx, [rsp + 0x50] 
0x18115dfbf: ba08000000 mov edx, 8 
0x18115dfc4: e8575b7fff call 0x180953b20 ; Torappu.Battle.Modifier.SetSharedFlag
0x18115dfc9: 4885ed test rbp, rbp 
0x18115dfcc: 7461 je 0x18115e02f 
0x18115dfce: 4533c9 xor r9d, r9d 
0x18115dfd1: 488d542450 lea rdx, [rsp + 0x50] 
0x18115dfd6: 4533c0 xor r8d, r8d 
0x18115dfd9: 488bcd mov rcx, rbp 
0x18115dfdc: e8af555dff call 0x180733590 ; Torappu.Battle.Entity.ApplyModifier
0x18115dfe1: 488bbc24f8010000 mov rdi, qword ptr [rsp + 0x1f8] 
0x18115dfe9: 488bac24f0010000 mov rbp, qword ptr [rsp + 0x1f0] 
