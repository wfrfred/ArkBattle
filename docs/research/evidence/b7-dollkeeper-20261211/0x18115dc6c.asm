0x18115dc6c: 4889ac24f0010000 mov qword ptr [rsp + 0x1f0], rbp 
0x18115dc74: 8b5610 mov edx, dword ptr [rsi + 0x10] 
0x18115dc77: 4533c0 xor r8d, r8d 
0x18115dc7a: 498bce mov rcx, r14 
0x18115dc7d: e89efaf3ff call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x18115dc82: 488b0d2f30b307 mov rcx, qword ptr [rip + 0x7b3302f] 
0x18115dc89: 488be8 mov rbp, rax 
0x18115dc8c: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x18115dc93: 7505 jne 0x18115dc9a 
0x18115dc95: e8668a34ff call 0x1804a6700 
0x18115dc9a: 4533c0 xor r8d, r8d 
0x18115dc9d: 4889bc24f8010000 mov qword ptr [rsp + 0x1f8], rdi 
0x18115dca5: 33d2 xor edx, edx 
0x18115dca7: 488bcd mov rcx, rbp 
0x18115dcaa: e8e19ad705 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x18115dcaf: 84c0 test al, al 
0x18115dcb1: 0f8557030000 jne 0x18115e00e 
0x18115dcb7: 384614 cmp byte ptr [rsi + 0x14], al 
0x18115dcba: 750e jne 0x18115dcca 
0x18115dcbc: 4885ed test rbp, rbp 
0x18115dcbf: 0f846a030000 je 0x18115e02f 
0x18115dcc5: 488bcd mov rcx, rbp 
0x18115dcc8: eb39 jmp 0x18115dd03 
0x18115dcca: 488b0de72fb307 mov rcx, qword ptr [rip + 0x7b32fe7] 
0x18115dcd1: 498b1e mov rbx, qword ptr [r14] 
0x18115dcd4: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x18115dcdb: 7505 jne 0x18115dce2 
0x18115dcdd: e81e8a34ff call 0x1804a6700 
0x18115dce2: 4533c0 xor r8d, r8d 
0x18115dce5: 33d2 xor edx, edx 
0x18115dce7: 488bcb mov rcx, rbx 
0x18115dcea: e8a19ad705 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x18115dcef: 84c0 test al, al 
0x18115dcf1: 0f8517030000 jne 0x18115e00e 
0x18115dcf7: 498b0e mov rcx, qword ptr [r14] 
0x18115dcfa: 4885c9 test rcx, rcx 
0x18115dcfd: 0f842c030000 je 0x18115e02f 
0x18115dd03: 33d2 xor edx, edx 
0x18115dd05: e886ce5eff call 0x18074ab90 ; Torappu.Battle.Entity.get_maxHp
0x18115dd0a: 488b0def05bd07 mov rcx, qword ptr [rip + 0x7bd05ef] 
0x18115dd11: 488bf8 mov rdi, rax 
0x18115dd14: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0 
0x18115dd1b: 7505 jne 0x18115dd22 
0x18115dd1d: e8de8934ff call 0x1804a6700 
0x18115dd22: 33d2 xor edx, edx 
0x18115dd24: 33c9 xor ecx, ecx 
0x18115dd26: e8f5e38f05 call 0x186a5c120 ; Torappu.FP.op_Implicit
0x18115dd2b: 4d85e4 test r12, r12 
0x18115dd2e: 0f84fb020000 je 0x18115e02f 
0x18115dd34: 488b153d26b907 mov rdx, qword ptr [rip + 0x7b9263d] 
0x18115dd3b: 4533ff xor r15d, r15d 
