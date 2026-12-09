; Torappu.Battle.Abilities.BoomberangTrait.DoSetData metadata=96390 VA=0x181012ac0 token=0x6017887
0x181012ac0: 48895c2410 mov qword ptr [rsp + 0x10], rbx
0x181012ac5: 4889742418 mov qword ptr [rsp + 0x18], rsi
0x181012aca: 57 push rdi
0x181012acb: 4883ec50 sub rsp, 0x50
0x181012acf: 803d640e0e0800 cmp byte ptr [rip + 0x80e0e64], 0
0x181012ad6: 498bd8 mov rbx, r8
0x181012ad9: 488bfa mov rdi, rdx
0x181012adc: 488bf1 mov rsi, rcx
0x181012adf: 7537 jne 0x181012b18
0x181012ae1: 488d0db836c807 lea rcx, [rip + 0x7c836b8]
0x181012ae8: e8d33949ff call 0x1804a64c0
0x181012aed: 488d0d4418c807 lea rcx, [rip + 0x7c81844]
0x181012af4: e8c73949ff call 0x1804a64c0
0x181012af9: 488d0de82cce07 lea rcx, [rip + 0x7ce2ce8]
0x181012b00: e8bb3949ff call 0x1804a64c0
0x181012b05: 488d0dbc2ad107 lea rcx, [rip + 0x7d12abc]
0x181012b0c: e8af3949ff call 0x1804a64c0
0x181012b11: c605220e0e0801 mov byte ptr [rip + 0x80e0e22], 1
0x181012b18: 488b058136c807 mov rax, qword ptr [rip + 0x7c83681]
0x181012b1f: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x181012b26: 488b4918 mov rcx, qword ptr [rcx + 0x18]
0x181012b2a: 0f1003 movups xmm0, xmmword ptr [rbx]
0x181012b2d: 0f104b10 movups xmm1, xmmword ptr [rbx + 0x10]
0x181012b31: 0f29442430 movaps xmmword ptr [rsp + 0x30], xmm0
0x181012b36: 0f294c2440 movaps xmmword ptr [rsp + 0x40], xmm1
0x181012b3b: 4885c9 test rcx, rcx
0x181012b3e: 0f857f010000 jne 0x181012cc3
0x181012b44: 4533c9 xor r9d, r9d
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.DoSetData #96390; VA=0x181012b47
0x181012b47: 48896c2460 mov qword ptr [rsp + 0x60], rbp
0x181012b4c: 4c8d442430 lea r8, [rsp + 0x30]
0x181012b51: 488bd7 mov rdx, rdi
0x181012b54: 488bce mov rcx, rsi
0x181012b57: e8f42c5fff call 0x180605850 ; Torappu.Battle.AbilityStandard.DoSetData
0x181012b5c: 33d2 xor edx, edx
0x181012b5e: 488bce mov rcx, rsi
0x181012b61: e8eaa95fff call 0x18060d550 ; Torappu.Battle.Ability.get_blackboard
0x181012b66: 4885c0 test rax, rax
0x181012b69: 0f847b010000 je 0x181012cea
0x181012b6f: 488b15522ad107 mov rdx, qword ptr [rip + 0x7d12a52]
0x181012b76: bd01000000 mov ebp, 1
0x181012b7b: 33db xor ebx, ebx
0x181012b7d: 448bc5 mov r8d, ebp
0x181012b80: 4533c9 xor r9d, r9d
0x181012b83: 48895c2420 mov qword ptr [rsp + 0x20], rbx
0x181012b88: 488bc8 mov rcx, rax
0x181012b8b: e820743601 call 0x182379fb0 ; Torappu.Blackboard.GetIntOrDefault
0x181012b90: 33d2 xor edx, edx
0x181012b92: 898650010000 mov dword ptr [rsi + 0x150], eax
0x181012b98: 488bce mov rcx, rsi
0x181012b9b: e8b0a95fff call 0x18060d550 ; Torappu.Battle.Ability.get_blackboard
0x181012ba0: 4885c0 test rax, rax
0x181012ba3: 0f8441010000 je 0x181012cea
0x181012ba9: 488b15182ad107 mov rdx, qword ptr [rip + 0x7d12a18]
0x181012bb0: 4533c9 xor r9d, r9d
0x181012bb3: 448bc5 mov r8d, ebp
0x181012bb6: 48895c2420 mov qword ptr [rsp + 0x20], rbx
0x181012bbb: 488bc8 mov rcx, rax
0x181012bbe: e8ed733601 call 0x182379fb0 ; Torappu.Blackboard.GetIntOrDefault
0x181012bc3: 488b8e68010000 mov rcx, qword ptr [rsi + 0x168]
0x181012bca: 898654010000 mov dword ptr [rsi + 0x154], eax
0x181012bd0: 899e58010000 mov dword ptr [rsi + 0x158], ebx
0x181012bd6: 4885c9 test rcx, rcx
0x181012bd9: 0f840b010000 je 0x181012cea
0x181012bdf: 488b155217c807 mov rdx, qword ptr [rip + 0x7c81752]
0x181012be6: e8651dc003 call 0x184c14950
0x181012beb: 488bb640010000 mov rsi, qword ptr [rsi + 0x140]
0x181012bf2: 488b15ef2bce07 mov rdx, qword ptr [rip + 0x7ce2bef]
0x181012bf9: 4885ff test rdi, rdi
0x181012bfc: 0f84e8000000 je 0x181012cea
0x181012c02: 440fb60d66921108 movzx r9d, byte ptr [rip + 0x8119266]
0x181012c0a: 4c8b07 mov r8, qword ptr [rdi]
0x181012c0d: 4584c9 test r9b, r9b
0x181012c10: 741b je 0x181012c2d
0x181012c12: 498bc8 mov rcx, r8
0x181012c15: e886dd44ff call 0x1804609a0
0x181012c1a: 488b15c72bce07 mov rdx, qword ptr [rip + 0x7ce2bc7]
0x181012c21: 84c0 test al, al
0x181012c23: 440fb60d45921108 movzx r9d, byte ptr [rip + 0x8119245]
0x181012c2b: eb27 jmp 0x181012c54
0x181012c2d: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x181012c34: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x181012c3b: 7213 jb 0x181012c50
0x181012c3d: 0fb6c8 movzx ecx, al
0x181012c40: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x181012c47: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x181012c4c: 8bc5 mov eax, ebp
0x181012c4e: 7402 je 0x181012c52
0x181012c50: 8bc3 mov eax, ebx
0x181012c52: 85c0 test eax, eax
0x181012c54: 488bcb mov rcx, rbx
0x181012c57: 480f45cf cmovne rcx, rdi
0x181012c5b: 4885c9 test rcx, rcx
0x181012c5e: 0f8486000000 je 0x181012cea
0x181012c64: 4c8b07 mov r8, qword ptr [rdi]
0x181012c67: 4584c9 test r9b, r9b
0x181012c6a: 740c je 0x181012c78
0x181012c6c: 498bc8 mov rcx, r8
0x181012c6f: e82cdd44ff call 0x1804609a0
0x181012c74: 84c0 test al, al
0x181012c76: eb25 jmp 0x181012c9d
0x181012c78: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x181012c7f: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x181012c86: 7211 jb 0x181012c99
0x181012c88: 0fb6c8 movzx ecx, al
0x181012c8b: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x181012c92: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x181012c97: 7402 je 0x181012c9b
0x181012c99: 8beb mov ebp, ebx
0x181012c9b: 85ed test ebp, ebp
0x181012c9d: 480f45df cmovne rbx, rdi
0x181012ca1: 488bd6 mov rdx, rsi
0x181012ca4: 488bcb mov rcx, rbx
0x181012ca7: 4533c0 xor r8d, r8d
0x181012caa: 488b6c2460 mov rbp, qword ptr [rsp + 0x60]
0x181012caf: 488b5c2468 mov rbx, qword ptr [rsp + 0x68]
0x181012cb4: 488b742470 mov rsi, qword ptr [rsp + 0x70]
0x181012cb9: 4883c450 add rsp, 0x50
0x181012cbd: 5f pop rdi
0x181012cbe: e93d68b3ff jmp 0x180b49500 ; Torappu.Battle.Unit.SetSpineSkin
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.DoSetData #96390; VA=0x181012cc3
0x181012cc3: 33db xor ebx, ebx
0x181012cc5: 4c8d4c2430 lea r9, [rsp + 0x30]
0x181012cca: 4c8bc7 mov r8, rdi
0x181012ccd: 48895c2420 mov qword ptr [rsp + 0x20], rbx
0x181012cd2: 488bd6 mov rdx, rsi
0x181012cd5: e896c53c02 call 0x1833df270 ; XLua.DelegateBridge.__Gen_Delegate_Imp2743
0x181012cda: 488b5c2468 mov rbx, qword ptr [rsp + 0x68]
0x181012cdf: 488b742470 mov rsi, qword ptr [rsp + 0x70]
0x181012ce4: 4883c450 add rsp, 0x50
0x181012ce8: 5f pop rdi
0x181012ce9: c3 ret
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.DoSetData #96390; VA=0x181012cea
0x181012cea: e8813949ff call 0x1804a6670
0x181012cef: cc int3
