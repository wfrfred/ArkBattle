; Torappu.Battle.BasicMovement.OnProjectileStop metadata=73264 VA=0x180946e00 token=0x6011e31
0x180946e00: 4053 push rbx
0x180946e02: 4883ec20 sub rsp, 0x20
0x180946e06: 803daa857a0800 cmp byte ptr [rip + 0x87a85aa], 0
0x180946e0d: 488bd9 mov rbx, rcx
0x180946e10: 752b jne 0x180946e3d
0x180946e12: 488d0dbf9e3208 lea rcx, [rip + 0x8329ebf]
0x180946e19: e8a2f6b5ff call 0x1804a64c0
0x180946e1e: 488d0d4b693a08 lea rcx, [rip + 0x83a694b]
0x180946e25: e896f6b5ff call 0x1804a64c0
0x180946e2a: 488d0d2ff62e08 lea rcx, [rip + 0x82ef62f]
0x180946e31: e88af6b5ff call 0x1804a64c0
0x180946e36: c6057a857a0801 mov byte ptr [rip + 0x87a857a], 1
0x180946e3d: 488b05949e3208 mov rax, qword ptr [rip + 0x8329e94]
0x180946e44: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180946e4b: 488b8998000000 mov rcx, qword ptr [rcx + 0x98]
0x180946e52: 4885c9 test rcx, rcx
0x180946e55: 757f jne 0x180946ed6
0x180946e57: 33d2 xor edx, edx
0x180946e59: 488bcb mov rcx, rbx
0x180946e5c: e8ef330200 call 0x18096a250 ; Torappu.Battle.Projectile/Behaviour.get_projectile
0x180946e61: 4885c0 test rax, rax
0x180946e64: 0f8482000000 je 0x180946eec
0x180946e6a: 33d2 xor edx, edx
0x180946e6c: 488bc8 mov rcx, rax
0x180946e6f: e8ccba0200 call 0x180972940 ; Torappu.Battle.Projectile.get_isEliminated
0x180946e74: 84c0 test al, al
0x180946e76: 752b jne 0x180946ea3
0x180946e78: 384329 cmp byte ptr [rbx + 0x29], al
0x180946e7b: 7426 je 0x180946ea3
0x180946e7d: 3805ed4f7e08 cmp byte ptr [rip + 0x87e4fed], al
0x180946e83: 7608 jbe 0x180946e8d
0x180946e85: 488b0b mov rcx, qword ptr [rbx]
0x180946e88: e833a4b1ff call 0x1804612c0
0x180946e8d: 488b13 mov rdx, qword ptr [rbx]
0x180946e90: 488bcb mov rcx, rbx
0x180946e93: 488b82a0020000 mov rax, qword ptr [rdx + 0x2a0]
0x180946e9a: 488b92a8020000 mov rdx, qword ptr [rdx + 0x2a8]
0x180946ea1: ffd0 call rax
0x180946ea3: 488b15c6683a08 mov rdx, qword ptr [rip + 0x83a68c6]
0x180946eaa: 488b8b90000000 mov rcx, qword ptr [rbx + 0x90]
0x180946eb1: e85a51e103 call 0x18475c010
0x180946eb6: 84c0 test al, al
0x180946eb8: 752c jne 0x180946ee6
0x180946eba: 488b8b90000000 mov rcx, qword ptr [rbx + 0x90]
0x180946ec1: 4885c9 test rcx, rcx
0x180946ec4: 7426 je 0x180946eec
0x180946ec6: ff411c inc dword ptr [rcx + 0x1c]
0x180946ec9: c7411800000000 mov dword ptr [rcx + 0x18], 0
0x180946ed0: 4883c420 add rsp, 0x20
0x180946ed4: 5b pop rbx
0x180946ed5: c3 ret
0x180946ed6: 4533c0 xor r8d, r8d
0x180946ed9: 488bd3 mov rdx, rbx
0x180946edc: 4883c420 add rsp, 0x20
0x180946ee0: 5b pop rbx
0x180946ee1: e98a06aa02 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
0x180946ee6: 4883c420 add rsp, 0x20
0x180946eea: 5b pop rbx
0x180946eeb: c3 ret
0x180946eec: e87ff7b5ff call 0x1804a6670
0x180946ef1: cc int3
; Continuation of Torappu.Battle.BasicMovement.OnProjectileStop #73264; VA=0x180946ef2
0x180946ef2: cc int3
0x180946ef3: cc int3
0x180946ef4: cc int3
0x180946ef5: cc int3
0x180946ef6: cc int3
0x180946ef7: cc int3
0x180946ef8: cc int3
0x180946ef9: cc int3
0x180946efa: cc int3
0x180946efb: cc int3
0x180946efc: cc int3
0x180946efd: cc int3
0x180946efe: cc int3
0x180946eff: cc int3
