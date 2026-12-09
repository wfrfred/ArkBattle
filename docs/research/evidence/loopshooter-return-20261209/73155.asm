; Torappu.Battle.BounceProjectile.CheckTargetAlreadyHitAndUpdate metadata=73155 VA=0x18094bf40 token=0x6011dc4
0x18094bf40: 48895c2408 mov qword ptr [rsp + 8], rbx
0x18094bf45: 57 push rdi
0x18094bf46: 4883ec20 sub rsp, 0x20
0x18094bf4a: 803d23347a0800 cmp byte ptr [rip + 0x87a3423], 0
0x18094bf51: 488bda mov rbx, rdx
0x18094bf54: 488bf9 mov rdi, rcx
0x18094bf57: 7513 jne 0x18094bf6c
0x18094bf59: 488d0d287a3508 lea rcx, [rip + 0x8357a28]
0x18094bf60: e85ba5b5ff call 0x1804a64c0
0x18094bf65: c60508347a0801 mov byte ptr [rip + 0x87a3408], 1
0x18094bf6c: 488b05157a3508 mov rax, qword ptr [rip + 0x8357a15]
0x18094bf73: 4c8b80b8000000 mov r8, qword ptr [rax + 0xb8]
0x18094bf7a: 498b4840 mov rcx, qword ptr [r8 + 0x40]
0x18094bf7e: 4885c9 test rcx, rcx
0x18094bf81: 750d jne 0x18094bf90
0x18094bf83: 32c0 xor al, al
0x18094bf85: 488b5c2430 mov rbx, qword ptr [rsp + 0x30]
0x18094bf8a: 4883c420 add rsp, 0x20
0x18094bf8e: 5f pop rdi
0x18094bf8f: c3 ret
0x18094bf90: 4533c9 xor r9d, r9d
0x18094bf93: 4c8bc3 mov r8, rbx
0x18094bf96: 488bd7 mov rdx, rdi
0x18094bf99: 488b5c2430 mov rbx, qword ptr [rsp + 0x30]
0x18094bf9e: 4883c420 add rsp, 0x20
0x18094bfa2: 5f pop rdi
0x18094bfa3: e9a8beab02 jmp 0x183407e50 ; XLua.DelegateBridge.__Gen_Delegate_Imp29
; Continuation of Torappu.Battle.BounceProjectile.CheckTargetAlreadyHitAndUpdate #73155; VA=0x18094bfa8
0x18094bfa8: cc int3
0x18094bfa9: cc int3
0x18094bfaa: cc int3
0x18094bfab: cc int3
0x18094bfac: cc int3
0x18094bfad: cc int3
0x18094bfae: cc int3
0x18094bfaf: cc int3
