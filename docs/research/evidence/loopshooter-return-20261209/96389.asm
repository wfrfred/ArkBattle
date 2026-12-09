; Torappu.Battle.Abilities.BoomberangTrait.get_hasValidProjectile metadata=96389 VA=0x181013690 token=0x6017886
0x181013690: 4053 push rbx
0x181013692: 4883ec20 sub rsp, 0x20
0x181013696: 803d9c020e0800 cmp byte ptr [rip + 0x80e029c], 0
0x18101369d: 488bd9 mov rbx, rcx
0x1810136a0: 7513 jne 0x1810136b5
0x1810136a2: 488d0df72ac807 lea rcx, [rip + 0x7c82af7]
0x1810136a9: e8122e49ff call 0x1804a64c0
0x1810136ae: c60584020e0801 mov byte ptr [rip + 0x80e0284], 1
0x1810136b5: 488b05e42ac807 mov rax, qword ptr [rip + 0x7c82ae4]
0x1810136bc: 488b90b8000000 mov rdx, qword ptr [rax + 0xb8]
0x1810136c3: 488b4a10 mov rcx, qword ptr [rdx + 0x10]
0x1810136c7: 4885c9 test rcx, rcx
0x1810136ca: 750f jne 0x1810136db
0x1810136cc: 398b58010000 cmp dword ptr [rbx + 0x158], ecx
0x1810136d2: 0f94c0 sete al
0x1810136d5: 4883c420 add rsp, 0x20
0x1810136d9: 5b pop rbx
0x1810136da: c3 ret
0x1810136db: 4533c0 xor r8d, r8d
0x1810136de: 488bd3 mov rdx, rbx
0x1810136e1: 4883c420 add rsp, 0x20
0x1810136e5: 5b pop rbx
0x1810136e6: e995803702 jmp 0x18338b780 ; XLua.DelegateBridge.__Gen_Delegate_Imp21
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.get_hasValidProjectile #96389; VA=0x1810136eb
0x1810136eb: cc int3
0x1810136ec: cc int3
0x1810136ed: cc int3
0x1810136ee: cc int3
0x1810136ef: cc int3
