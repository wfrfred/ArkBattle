; Torappu.Battle.BounceProjectile.GetMaxHitNum metadata=73154 VA=0x18094c0b0 token=0x6011dc3
0x18094c0b0: 4053 push rbx
0x18094c0b2: 4883ec20 sub rsp, 0x20
0x18094c0b6: 803db6327a0800 cmp byte ptr [rip + 0x87a32b6], 0
0x18094c0bd: 488bd9 mov rbx, rcx
0x18094c0c0: 7513 jne 0x18094c0d5
0x18094c0c2: 488d0dbf783508 lea rcx, [rip + 0x83578bf]
0x18094c0c9: e8f2a3b5ff call 0x1804a64c0
0x18094c0ce: c6059e327a0801 mov byte ptr [rip + 0x87a329e], 1
0x18094c0d5: 488b05ac783508 mov rax, qword ptr [rip + 0x83578ac]
0x18094c0dc: 488b90b8000000 mov rdx, qword ptr [rax + 0xb8]
0x18094c0e3: 488b4a38 mov rcx, qword ptr [rdx + 0x38]
0x18094c0e7: 4885c9 test rcx, rcx
0x18094c0ea: 750b jne 0x18094c0f7
0x18094c0ec: b880000000 mov eax, 0x80
0x18094c0f1: 4883c420 add rsp, 0x20
0x18094c0f5: 5b pop rbx
0x18094c0f6: c3 ret
0x18094c0f7: 4533c0 xor r8d, r8d
0x18094c0fa: 488bd3 mov rdx, rbx
0x18094c0fd: 4883c420 add rsp, 0x20
0x18094c101: 5b pop rbx
0x18094c102: e9c90fc402 jmp 0x18358d0d0 ; XLua.DelegateBridge.__Gen_Delegate_Imp54
; Continuation of Torappu.Battle.BounceProjectile.GetMaxHitNum #73154; VA=0x18094c107
0x18094c107: cc int3
0x18094c108: cc int3
0x18094c109: cc int3
0x18094c10a: cc int3
0x18094c10b: cc int3
0x18094c10c: cc int3
0x18094c10d: cc int3
0x18094c10e: cc int3
0x18094c10f: cc int3
