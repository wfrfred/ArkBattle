; Torappu.Battle.Abilities.BoomberangTrait.OnAttackCastStart metadata=96394 VA=0x181012dc0 token=0x601788b
0x181012dc0: 4057 push rdi
0x181012dc2: 4883ec20 sub rsp, 0x20
0x181012dc6: 803d710b0e0800 cmp byte ptr [rip + 0x80e0b71], 0
0x181012dcd: 488bf9 mov rdi, rcx
0x181012dd0: 751f jne 0x181012df1
0x181012dd2: 488d0dc733c807 lea rcx, [rip + 0x7c833c7]
0x181012dd9: e8e23649ff call 0x1804a64c0
0x181012dde: 488d0d032ace07 lea rcx, [rip + 0x7ce2a03]
0x181012de5: e8d63649ff call 0x1804a64c0
0x181012dea: c6054d0b0e0801 mov byte ptr [rip + 0x80e0b4d], 1
0x181012df1: 488b05a833c807 mov rax, qword ptr [rip + 0x7c833a8]
0x181012df8: 488b90b8000000 mov rdx, qword ptr [rax + 0xb8]
0x181012dff: 488b4a38 mov rcx, qword ptr [rdx + 0x38]
0x181012e03: 4885c9 test rcx, rcx
0x181012e06: 0f8509010000 jne 0x181012f15
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnAttackCastStart #96394; VA=0x181012e0c
0x181012e0c: 48895c2430 mov qword ptr [rsp + 0x30], rbx
0x181012e11: 48896c2438 mov qword ptr [rsp + 0x38], rbp
0x181012e16: 4889742440 mov qword ptr [rsp + 0x40], rsi
0x181012e1b: 8b8750010000 mov eax, dword ptr [rdi + 0x150]
0x181012e21: 33db xor ebx, ebx
0x181012e23: 33d2 xor edx, edx
0x181012e25: 899f5c010000 mov dword ptr [rdi + 0x15c], ebx
0x181012e2b: 488bcf mov rcx, rdi
0x181012e2e: 898760010000 mov dword ptr [rdi + 0x160], eax
0x181012e34: e897b15fff call 0x18060dfd0 ; Torappu.Battle.Ability.get_owner
0x181012e39: 488baf40010000 mov rbp, qword ptr [rdi + 0x140]
0x181012e40: 488bf0 mov rsi, rax
0x181012e43: 488b159e29ce07 mov rdx, qword ptr [rip + 0x7ce299e]
0x181012e4a: 4885c0 test rax, rax
0x181012e4d: 0f84d2000000 je 0x181012f25
0x181012e53: 440fb60d15901108 movzx r9d, byte ptr [rip + 0x8119015]
0x181012e5b: bf01000000 mov edi, 1
0x181012e60: 4c8b00 mov r8, qword ptr [rax]
0x181012e63: 4584c9 test r9b, r9b
0x181012e66: 741b je 0x181012e83
0x181012e68: 498bc8 mov rcx, r8
0x181012e6b: e830db44ff call 0x1804609a0
0x181012e70: 488b157129ce07 mov rdx, qword ptr [rip + 0x7ce2971]
0x181012e77: 84c0 test al, al
0x181012e79: 440fb60def8f1108 movzx r9d, byte ptr [rip + 0x8118fef]
0x181012e81: eb27 jmp 0x181012eaa
0x181012e83: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x181012e8a: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x181012e91: 7213 jb 0x181012ea6
0x181012e93: 0fb6c8 movzx ecx, al
0x181012e96: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x181012e9d: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x181012ea2: 8bc7 mov eax, edi
0x181012ea4: 7402 je 0x181012ea8
0x181012ea6: 8bc3 mov eax, ebx
0x181012ea8: 85c0 test eax, eax
0x181012eaa: 488bcb mov rcx, rbx
0x181012ead: 480f45ce cmovne rcx, rsi
0x181012eb1: 4885c9 test rcx, rcx
0x181012eb4: 746f je 0x181012f25
0x181012eb6: 4c8b06 mov r8, qword ptr [rsi]
0x181012eb9: 4584c9 test r9b, r9b
0x181012ebc: 740c je 0x181012eca
0x181012ebe: 498bc8 mov rcx, r8
0x181012ec1: e8dada44ff call 0x1804609a0
0x181012ec6: 84c0 test al, al
0x181012ec8: eb25 jmp 0x181012eef
0x181012eca: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x181012ed1: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x181012ed8: 7211 jb 0x181012eeb
0x181012eda: 0fb6c8 movzx ecx, al
0x181012edd: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x181012ee4: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x181012ee9: 7402 je 0x181012eed
0x181012eeb: 8bfb mov edi, ebx
0x181012eed: 85ff test edi, edi
0x181012eef: 480f45de cmovne rbx, rsi
0x181012ef3: 488bd5 mov rdx, rbp
0x181012ef6: 488bcb mov rcx, rbx
0x181012ef9: 4533c0 xor r8d, r8d
0x181012efc: 488b6c2438 mov rbp, qword ptr [rsp + 0x38]
0x181012f01: 488b5c2430 mov rbx, qword ptr [rsp + 0x30]
0x181012f06: 488b742440 mov rsi, qword ptr [rsp + 0x40]
0x181012f0b: 4883c420 add rsp, 0x20
0x181012f0f: 5f pop rdi
0x181012f10: e9eb65b3ff jmp 0x180b49500 ; Torappu.Battle.Unit.SetSpineSkin
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnAttackCastStart #96394; VA=0x181012f15
0x181012f15: 4533c0 xor r8d, r8d
0x181012f18: 488bd7 mov rdx, rdi
0x181012f1b: 4883c420 add rsp, 0x20
0x181012f1f: 5f pop rdi
0x181012f20: e94b463d02 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnAttackCastStart #96394; VA=0x181012f25
0x181012f25: e8463749ff call 0x1804a6670
0x181012f2a: cc int3
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnAttackCastStart #96394; VA=0x181012f2b
0x181012f2b: cc int3
0x181012f2c: cc int3
0x181012f2d: cc int3
0x181012f2e: cc int3
0x181012f2f: cc int3
