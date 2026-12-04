0x18120adf6: mov qword ptr [rsp + 0x80], r13
0x18120adfe: mov rcx, rsi
0x18120ae01: mov qword ptr [rsp + 0x40], r15
0x18120ae06: call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x18120ae0b: cmp byte ptr [rbx + 0x21], 0
0x18120ae0f: mov r14, rax
0x18120ae12: mov qword ptr [rsp + 0x30], rax
0x18120ae17: jne 0x18120af0d
0x18120ae1d: mov rcx, qword ptr [rbx + 0x18]
0x18120ae21: xor edi, edi
0x18120ae23: mov ebp, edi
0x18120ae25: cmp byte ptr [rbx + 0x20], dil
0x18120ae29: jne 0x18120aea0
0x18120ae2b: mov byte ptr [rbx + 0x29], dil
0x18120ae2f: mov rdx, qword ptr [rip + 0x7aa8b4a]
0x18120ae36: call 0x18475f290
0x18120ae3b: movsxd r13, eax
0x18120ae3e: test eax, eax
0x18120ae40: jle 0x18120af60
0x18120ae46: mov r15d, edi
0x18120ae49: mov esi, 0x20
0x18120ae4e: nop
0x18120ae50: mov rdx, qword ptr [rbx + 0x18]
0x18120ae54: movzx r14d, byte ptr [rbx + 0x29]
0x18120ae59: test rdx, rdx
0x18120ae5c: je 0x18120afb8
0x18120ae62: cmp ebp, dword ptr [rdx + 0x18]
0x18120ae65: jae 0x18120afb2
0x18120ae6b: mov r9, qword ptr [rsp + 0x30]
0x18120ae70: mov r8, r12
0x18120ae73: mov rdx, qword ptr [rsi + rdx]
0x18120ae77: mov rcx, rbx
0x18120ae7a: mov qword ptr [rsp + 0x20], rdi
0x18120ae7f: call 0x18120afc0 ; Torappu.Battle.Action.Nodes/CheckContainsBuff._CheckContainsBuffInternal
0x18120ae84: or al, r14b
0x18120ae87: setne cl
0x18120ae8a: inc ebp
0x18120ae8c: inc r15
0x18120ae8f: mov byte ptr [rbx + 0x29], cl
0x18120ae92: add rsi, 8
0x18120ae96: cmp r15, r13
0x18120ae99: jl 0x18120ae50
0x18120ae9b: jmp 0x18120af60
0x18120aea0: mov byte ptr [rbx + 0x29], 1
0x18120aea4: mov rdx, qword ptr [rip + 0x7aa8ad5]
0x18120aeab: call 0x18475f290
0x18120aeb0: movsxd r13, eax
0x18120aeb3: test eax, eax
0x18120aeb5: jle 0x18120af60
0x18120aebb: mov r15, rdi
0x18120aebe: mov esi, 0x20
0x18120aec3: mov rdx, qword ptr [rbx + 0x18]
0x18120aec7: movzx r14d, byte ptr [rbx + 0x29]
0x18120aecc: test rdx, rdx
0x18120aecf: je 0x18120afb8
0x18120aed5: cmp ebp, dword ptr [rdx + 0x18]
0x18120aed8: jae 0x18120afb2
0x18120aede: mov r9, qword ptr [rsp + 0x30]
0x18120aee3: mov r8, r12
0x18120aee6: mov rdx, qword ptr [rsi + rdx]
0x18120aeea: mov rcx, rbx
0x18120aeed: mov qword ptr [rsp + 0x20], rdi
0x18120aef2: call 0x18120afc0 ; Torappu.Battle.Action.Nodes/CheckContainsBuff._CheckContainsBuffInternal
0x18120aef7: and al, r14b
0x18120aefa: inc ebp
0x18120aefc: inc r15
0x18120aeff: mov byte ptr [rbx + 0x29], al
0x18120af02: add rsi, 8
0x18120af06: cmp r15, r13
0x18120af09: jl 0x18120aec3
0x18120af0b: jmp 0x18120af60
0x18120af0d: mov byte ptr [rbx + 0x29], 0
0x18120af11: test rbp, rbp
0x18120af14: je 0x18120afb8
0x18120af1a: mov rdx, qword ptr [rip + 0x7aa9aef]
0x18120af21: xor edi, edi
0x18120af23: mov r9b, 1
0x18120af26: mov qword ptr [rsp + 0x20], rdi
0x18120af2b: xor r8d, r8d
0x18120af2e: mov rcx, rbp
0x18120af31: call 0x18237a130 ; Torappu.Blackboard.GetStringOrDefault
0x18120af36: xor edx, edx
0x18120af38: mov rcx, rax
0x18120af3b: mov rsi, rax
0x18120af3e: call 0x1861155e0
0x18120af43: test al, al
0x18120af45: jne 0x18120af60
0x18120af47: mov r9, r14
0x18120af4a: mov qword ptr [rsp + 0x20], rdi
0x18120af4f: mov r8, r12
0x18120af52: mov rdx, rsi
0x18120af55: mov rcx, rbx
0x18120af58: call 0x18120afc0 ; Torappu.Battle.Action.Nodes/CheckContainsBuff._CheckContainsBuffInternal
0x18120af5d: mov byte ptr [rbx + 0x29], al
0x18120af60: movzx eax, byte ptr [rbx + 0x29]
0x18120af64: mov r13, qword ptr [rsp + 0x80]
0x18120af6c: mov r15, qword ptr [rsp + 0x40]
