0x180606ca6: 4889742460  mov qword ptr [rsp + 0x60], rsi
0x180606cdb: 4885c9  test rcx, rcx
0x180606cde: 7508  jne 0x180606ce8
0x180606ce0: 89abbc000000  mov dword ptr [rbx + 0xbc], ebp
0x180606ce6: eb0e  jmp 0x180606cf6
0x180606ed9: 4533c0  xor r8d, r8d
0x180606edc: 33d2  xor edx, edx
0x180606ede: 488bcf  mov rcx, rdi
0x180606ee1: e84a0a8d06  call 0x186ed7930  ; UnityEngine.Object.op_Inequality
0x180606ee6: 84c0  test al, al
0x180606ee8: 0f84d8000000  je 0x180606fc6
0x180606fb5: 4533c9  xor r9d, r9d
0x180606fb8: 448bc5  mov r8d, ebp
0x180606fbb: 488bd3  mov rdx, rbx
0x180606fbe: 488bcf  mov rcx, rdi
0x180606fc1: e83a2c1300  call 0x180739c00  ; Torappu.Battle.Entity.OnAbilityFinish
