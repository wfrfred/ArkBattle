0x1811fd93e: 8b5320 mov edx, dword ptr [rbx + 0x20] 
0x1811fd941: 4533c0 xor r8d, r8d 
0x1811fd944: 488bcd mov rcx, rbp 
0x1811fd947: e8d4fde9ff call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x1811fd94c: 488b0d6533a907 mov rcx, qword ptr [rip + 0x7a93365] 
0x1811fd953: 488bd8 mov rbx, rax 
0x1811fd956: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x1811fd95d: 7505 jne 0x1811fd964 
0x1811fd95f: e89c8d2aff call 0x1804a6700 
0x1811fd964: 4533c0 xor r8d, r8d 
0x1811fd967: 33d2 xor edx, edx 
0x1811fd969: 488bcb mov rcx, rbx 
0x1811fd96c: e81f9ecd05 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x1811fd971: 84c0 test al, al 
0x1811fd973: 7556 jne 0x1811fd9cb 
0x1811fd975: 4885db test rbx, rbx 
0x1811fd978: 7473 je 0x1811fd9ed 
0x1811fd97a: 33d2 xor edx, edx 
0x1811fd97c: 488bcb mov rcx, rbx 
0x1811fd97f: e84cac54ff call 0x1807485d0 ; Torappu.Battle.Entity.get_hpRatio
0x1811fd984: 488bd8 mov rbx, rax 
0x1811fd987: 4885f6 test rsi, rsi 
0x1811fd98a: 7461 je 0x1811fd9ed 
0x1811fd98c: 33d2 xor edx, edx 
0x1811fd98e: 488bce mov rcx, rsi 
0x1811fd991: e83aac54ff call 0x1807485d0 ; Torappu.Battle.Entity.get_hpRatio
0x1811fd996: 4885ff test rdi, rdi 
0x1811fd999: 7452 je 0x1811fd9ed 
0x1811fd99b: 4c8b5718 mov r10, qword ptr [rdi + 0x18] 
0x1811fd99f: 4c8bc3 mov r8, rbx 
0x1811fd9a2: 4c8b4f28 mov r9, qword ptr [rdi + 0x28] 
0x1811fd9a6: 488bd0 mov rdx, rax 
0x1811fd9a9: 488b4f40 mov rcx, qword ptr [rdi + 0x40] 
0x1811fd9ad: 41ffd2 call r10 
0x1811fd9b0: 488b742450 mov rsi, qword ptr [rsp + 0x50] 
