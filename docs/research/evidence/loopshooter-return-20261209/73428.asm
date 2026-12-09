; Torappu.Battle.Projectile.StopMe metadata=73428 VA=0x1809705d0 token=0x6011ed5
0x1809705d0: 4053 push rbx
0x1809705d2: 4883ec20 sub rsp, 0x20
0x1809705d6: 803d5aee770800 cmp byte ptr [rip + 0x877ee5a], 0
0x1809705dd: 488bd9 mov rbx, rcx
0x1809705e0: 7513 jne 0x1809705f5
0x1809705e2: 488d0d4f503908 lea rcx, [rip + 0x839504f]
0x1809705e9: e8d25eb3ff call 0x1804a64c0
0x1809705ee: c60542ee770801 mov byte ptr [rip + 0x877ee42], 1
0x1809705f5: 488b053c503908 mov rax, qword ptr [rip + 0x839503c]
0x1809705fc: 488b90b8000000 mov rdx, qword ptr [rax + 0xb8]
0x180970603: 488b8ab8020000 mov rcx, qword ptr [rdx + 0x2b8]
0x18097060a: 4885c9 test rcx, rcx
0x18097060d: 7544 jne 0x180970653
0x18097060f: 388bac000000 cmp byte ptr [rbx + 0xac], cl
0x180970615: 754c jne 0x180970663
0x180970617: c683ac00000001 mov byte ptr [rbx + 0xac], 1
0x18097061e: 380d4cb87b08 cmp byte ptr [rip + 0x87bb84c], cl
0x180970624: 7608 jbe 0x18097062e
0x180970626: 488b0b mov rcx, qword ptr [rbx]
0x180970629: e8920cafff call 0x1804612c0
0x18097062e: 488b13 mov rdx, qword ptr [rbx]
0x180970631: 488bcb mov rcx, rbx
0x180970634: 488b82a0040000 mov rax, qword ptr [rdx + 0x4a0]
0x18097063b: 488b92a8040000 mov rdx, qword ptr [rdx + 0x4a8]
0x180970642: ffd0 call rax
0x180970644: 33d2 xor edx, edx
0x180970646: 488bcb mov rcx, rbx
0x180970649: 4883c420 add rsp, 0x20
0x18097064d: 5b pop rbx
0x18097064e: e9dd5ad4ff jmp 0x1806b6130 ; Torappu.Battle.BObject.DestroyMe
0x180970653: 4533c0 xor r8d, r8d
0x180970656: 488bd3 mov rdx, rbx
0x180970659: 4883c420 add rsp, 0x20
0x18097065d: 5b pop rbx
0x18097065e: e90d6fa702 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
0x180970663: 4883c420 add rsp, 0x20
0x180970667: 5b pop rbx
0x180970668: c3 ret
; Continuation of Torappu.Battle.Projectile.StopMe #73428; VA=0x180970669
0x180970669: cc int3
0x18097066a: cc int3
0x18097066b: cc int3
0x18097066c: cc int3
0x18097066d: cc int3
0x18097066e: cc int3
0x18097066f: cc int3
