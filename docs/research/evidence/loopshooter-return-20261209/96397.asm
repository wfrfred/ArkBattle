; Torappu.Battle.Abilities.BoomberangTrait._OnProjectileComeBack metadata=96397 VA=0x1810132e0 token=0x601788e
0x1810132e0: 4053 push rbx
0x1810132e2: 57 push rdi
0x1810132e3: 4883ec58 sub rsp, 0x58
0x1810132e7: 803d53060e0800 cmp byte ptr [rip + 0x80e0653], 0
0x1810132ee: 488bfa mov rdi, rdx
0x1810132f1: 488bd9 mov rbx, rcx
0x1810132f4: 7537 jne 0x18101332d
0x1810132f6: 488d0da32ec807 lea rcx, [rip + 0x7c82ea3]
0x1810132fd: e8be3149ff call 0x1804a64c0
0x181013302: 488d0d6fa5d907 lea rcx, [rip + 0x7d9a56f]
0x181013309: e8b23149ff call 0x1804a64c0
0x18101330e: 488d0d7312c807 lea rcx, [rip + 0x7c81273]
0x181013315: e8a63149ff call 0x1804a64c0
0x18101331a: 488d0dc724ce07 lea rcx, [rip + 0x7ce24c7]
0x181013321: e89a3149ff call 0x1804a64c0
0x181013326: c60514060e0801 mov byte ptr [rip + 0x80e0614], 1
0x18101332d: 488b056c2ec807 mov rax, qword ptr [rip + 0x7c82e6c]
0x181013334: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18101333b: 488b4950 mov rcx, qword ptr [rcx + 0x50]
0x18101333f: 4885c9 test rcx, rcx
0x181013342: 0f8523020000 jne 0x18101356b
; Continuation of Torappu.Battle.Abilities.BoomberangTrait._OnProjectileComeBack #96397; VA=0x181013348
0x181013348: 48896c2470 mov qword ptr [rsp + 0x70], rbp
0x18101334d: 4889742478 mov qword ptr [rsp + 0x78], rsi
0x181013352: 4c89a42480000000 mov qword ptr [rsp + 0x80], r12
0x18101335a: 4c89b42488000000 mov qword ptr [rsp + 0x88], r14
0x181013362: 4c897c2450 mov qword ptr [rsp + 0x50], r15
0x181013367: 488b8b68010000 mov rcx, qword ptr [rbx + 0x168]
0x18101336e: 4885c9 test rcx, rcx
0x181013371: 0f840e020000 je 0x181013585
0x181013377: 4c8b050a12c807 mov r8, qword ptr [rip + 0x7c8120a]
0x18101337e: 488bd7 mov rdx, rdi
0x181013381: e84a39c303 call 0x184c46cd0
0x181013386: 84c0 test al, al
0x181013388: 0f84b7010000 je 0x181013545
0x18101338e: ff8b58010000 dec dword ptr [rbx + 0x158]
0x181013394: 33d2 xor edx, edx
0x181013396: ff8360010000 inc dword ptr [rbx + 0x160]
0x18101339c: 488bcb mov rcx, rbx
0x18101339f: e82cac5fff call 0x18060dfd0 ; Torappu.Battle.Ability.get_owner
0x1810133a4: 488b153d24ce07 mov rdx, qword ptr [rip + 0x7ce243d]
0x1810133ab: 488bf0 mov rsi, rax
0x1810133ae: 4885c0 test rax, rax
0x1810133b1: 7506 jne 0x1810133b9
0x1810133b3: 33ff xor edi, edi
0x1810133b5: 8bcf mov ecx, edi
0x1810133b7: eb4d jmp 0x181013406
0x1810133b9: 803db08a110800 cmp byte ptr [rip + 0x8118ab0], 0
0x1810133c0: 4c8b00 mov r8, qword ptr [rax]
0x1810133c3: 760e jbe 0x1810133d3
0x1810133c5: 498bc8 mov rcx, r8
0x1810133c8: e8d3d544ff call 0x1804609a0
0x1810133cd: 33ff xor edi, edi
0x1810133cf: 84c0 test al, al
0x1810133d1: eb2c jmp 0x1810133ff
0x1810133d3: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x1810133da: 33ff xor edi, edi
0x1810133dc: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x1810133e3: 7216 jb 0x1810133fb
0x1810133e5: 0fb6c8 movzx ecx, al
0x1810133e8: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x1810133ef: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x1810133f4: b801000000 mov eax, 1
0x1810133f9: 7402 je 0x1810133fd
0x1810133fb: 8bc7 mov eax, edi
0x1810133fd: 85c0 test eax, eax
0x1810133ff: 488bcf mov rcx, rdi
0x181013402: 480f45ce cmovne rcx, rsi
0x181013406: 8b8350010000 mov eax, dword ptr [rbx + 0x150]
0x18101340c: 398360010000 cmp dword ptr [rbx + 0x160], eax
0x181013412: 7520 jne 0x181013434
0x181013414: 39835c010000 cmp dword ptr [rbx + 0x15c], eax
0x18101341a: 7518 jne 0x181013434
0x18101341c: 4885c9 test rcx, rcx
0x18101341f: 0f8460010000 je 0x181013585
0x181013425: 488b9340010000 mov rdx, qword ptr [rbx + 0x140]
0x18101342c: 4533c0 xor r8d, r8d
0x18101342f: e8cc60b3ff call 0x180b49500 ; Torappu.Battle.Unit.SetSpineSkin
0x181013434: 803dfe040e0800 cmp byte ptr [rip + 0x80e04fe], 0
0x18101343b: 7513 jne 0x181013450
0x18101343d: 488d0d5c2dc807 lea rcx, [rip + 0x7c82d5c]
0x181013444: e8773049ff call 0x1804a64c0
0x181013449: c605e9040e0801 mov byte ptr [rip + 0x80e04e9], 1
0x181013450: 488b05492dc807 mov rax, qword ptr [rip + 0x7c82d49]
0x181013457: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x18101345e: 488b4910 mov rcx, qword ptr [rcx + 0x10]
0x181013462: 4885c9 test rcx, rcx
0x181013465: 750b jne 0x181013472
0x181013467: 398b58010000 cmp dword ptr [rbx + 0x158], ecx
0x18101346d: 0f94c0 sete al
0x181013470: eb0b jmp 0x18101347d
0x181013472: 4533c0 xor r8d, r8d
0x181013475: 488bd3 mov rdx, rbx
0x181013478: e803833702 call 0x18338b780 ; XLua.DelegateBridge.__Gen_Delegate_Imp21
0x18101347d: 84c0 test al, al
0x18101347f: 0f84c0000000 je 0x181013545
0x181013485: 488b15eca3d907 mov rdx, qword ptr [rip + 0x7d9a3ec]
0x18101348c: 8bf7 mov esi, edi
0x18101348e: 488b8b48010000 mov rcx, qword ptr [rbx + 0x148]
0x181013495: e8f6bd7403 call 0x18475f290
0x18101349a: 85c0 test eax, eax
0x18101349c: 0f8ea3000000 jle 0x181013545
0x1810134a2: 41be20000000 mov r14d, 0x20
0x1810134a8: 0f1f840000000000 nop dword ptr [rax + rax]
0x1810134b0: 33d2 xor edx, edx
0x1810134b2: 488bcb mov rcx, rbx
0x1810134b5: e816ab5fff call 0x18060dfd0 ; Torappu.Battle.Ability.get_owner
0x1810134ba: 488b8b48010000 mov rcx, qword ptr [rbx + 0x148]
0x1810134c1: 488be8 mov rbp, rax
0x1810134c4: 4885c9 test rcx, rcx
0x1810134c7: 0f84b8000000 je 0x181013585
0x1810134cd: 3b7118 cmp esi, dword ptr [rcx + 0x18]
0x1810134d0: 0f83a9000000 jae 0x18101357f
0x1810134d6: 4d8b3c0e mov r15, qword ptr [r14 + rcx]
0x1810134da: 33d2 xor edx, edx
0x1810134dc: 488bcb mov rcx, rbx
0x1810134df: e8ecaa5fff call 0x18060dfd0 ; Torappu.Battle.Ability.get_owner
0x1810134e4: 33d2 xor edx, edx
0x1810134e6: 488bcb mov rcx, rbx
0x1810134e9: 4c8be0 mov r12, rax
0x1810134ec: e85fa05fff call 0x18060d550 ; Torappu.Battle.Ability.get_blackboard
0x1810134f1: 4885ed test rbp, rbp
0x1810134f4: 0f848b000000 je 0x181013585
0x1810134fa: 48897c2440 mov qword ptr [rsp + 0x40], rdi
0x1810134ff: 4c8bcb mov r9, rbx
0x181013502: 48897c2438 mov qword ptr [rsp + 0x38], rdi
0x181013507: 4d8bc4 mov r8, r12
0x18101350a: 48897c2430 mov qword ptr [rsp + 0x30], rdi
0x18101350f: 498bd7 mov rdx, r15
0x181013512: 48897c2428 mov qword ptr [rsp + 0x28], rdi
0x181013517: 488bcd mov rcx, rbp
0x18101351a: 4889442420 mov qword ptr [rsp + 0x20], rax
0x18101351f: e88cf771ff call 0x180732cb0 ; Torappu.Battle.Entity.AddBuff
0x181013524: 488b154da3d907 mov rdx, qword ptr [rip + 0x7d9a34d]
0x18101352b: ffc6 inc esi
0x18101352d: 488b8b48010000 mov rcx, qword ptr [rbx + 0x148]
0x181013534: 4983c608 add r14, 8
0x181013538: e853bd7403 call 0x18475f290
0x18101353d: 3bf0 cmp esi, eax
0x18101353f: 0f8c6bffffff jl 0x1810134b0
0x181013545: 4c8bb42488000000 mov r14, qword ptr [rsp + 0x88]
0x18101354d: 4c8ba42480000000 mov r12, qword ptr [rsp + 0x80]
0x181013555: 488b742478 mov rsi, qword ptr [rsp + 0x78]
0x18101355a: 488b6c2470 mov rbp, qword ptr [rsp + 0x70]
0x18101355f: 4c8b7c2450 mov r15, qword ptr [rsp + 0x50]
; Continuation of Torappu.Battle.Abilities.BoomberangTrait._OnProjectileComeBack #96397; VA=0x181013564
0x181013564: 4883c458 add rsp, 0x58
0x181013568: 5f pop rdi
0x181013569: 5b pop rbx
0x18101356a: c3 ret
0x18101356b: 4533c9 xor r9d, r9d
0x18101356e: 4c8bc7 mov r8, rdi
0x181013571: 488bd3 mov rdx, rbx
0x181013574: 4883c458 add rsp, 0x58
0x181013578: 5f pop rdi
0x181013579: 5b pop rbx
0x18101357a: e9e16a3902 jmp 0x1833aa060 ; XLua.DelegateBridge.__Gen_Delegate_Imp23
; Continuation of Torappu.Battle.Abilities.BoomberangTrait._OnProjectileComeBack #96397; VA=0x18101357f
0x18101357f: e8dc3049ff call 0x1804a6660
0x181013584: cc int3
0x181013585: e8e63049ff call 0x1804a6670
0x18101358a: cc int3
; Continuation of Torappu.Battle.Abilities.BoomberangTrait._OnProjectileComeBack #96397; VA=0x18101358b
0x18101358b: cc int3
0x18101358c: cc int3
0x18101358d: cc int3
0x18101358e: cc int3
0x18101358f: cc int3
