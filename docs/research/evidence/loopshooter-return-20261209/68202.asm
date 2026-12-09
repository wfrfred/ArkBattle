; Torappu.Battle.Entity.ApplyModifier metadata=68202 VA=0x180733590 token=0x6010a6b
0x180733590: 48895c2420 mov qword ptr [rsp + 0x20], rbx
0x180733595: 55 push rbp
0x180733596: 57 push rdi
0x180733597: 4154 push r12
0x180733599: 488d6c2490 lea rbp, [rsp - 0x70]
0x18073359e: 4881ec70010000 sub rsp, 0x170
0x1807335a5: 803d2dad9b0800 cmp byte ptr [rip + 0x89bad2d], 0
0x1807335ac: 450fb6e0 movzx r12d, r8b
0x1807335b0: 488bda mov rbx, rdx
0x1807335b3: 488bf9 mov rdi, rcx
0x1807335b6: 7537 jne 0x1807335ef
0x1807335b8: 488d0d79085e08 lea rcx, [rip + 0x85e0879]
0x1807335bf: e8fc2ed7ff call 0x1804a64c0
0x1807335c4: 488d0d7d465108 lea rcx, [rip + 0x851467d]
0x1807335cb: e8f02ed7ff call 0x1804a64c0
0x1807335d0: 488d0de1d65508 lea rcx, [rip + 0x855d6e1]
0x1807335d7: e8e42ed7ff call 0x1804a64c0
0x1807335dc: 488d0da5ac6508 lea rcx, [rip + 0x865aca5]
0x1807335e3: e8d82ed7ff call 0x1804a64c0
0x1807335e8: c605eaac9b0801 mov byte ptr [rip + 0x89bacea], 1
0x1807335ef: 488b0542085e08 mov rax, qword ptr [rip + 0x85e0842]
0x1807335f6: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x1807335fd: 750f jne 0x18073360e
0x1807335ff: 488bc8 mov rcx, rax
0x180733602: e8f930d7ff call 0x1804a6700
0x180733607: 488b052a085e08 mov rax, qword ptr [rip + 0x85e082a]
0x18073360e: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x180733615: 4c8b9078090000 mov r10, qword ptr [rax + 0x978]
0x18073361c: 4d85d2 test r10, r10
0x18073361f: 0f855a090000 jne 0x180733f7f
0x180733625: 44381544889f08 cmp byte ptr [rip + 0x89f8844], r10b
0x18073362c: 7608 jbe 0x180733636
0x18073362e: 488b0f mov rcx, qword ptr [rdi]
0x180733631: e88adcd2ff call 0x1804612c0
0x180733636: 488b17 mov rdx, qword ptr [rdi]
0x180733639: 488bcf mov rcx, rdi
; Continuation of Torappu.Battle.Entity.ApplyModifier #68202; VA=0x18073363c
0x18073363c: 4889b42490010000 mov qword ptr [rsp + 0x190], rsi
0x180733644: 4c89b42498010000 mov qword ptr [rsp + 0x198], r14
0x18073364c: 488b82c0030000 mov rax, qword ptr [rdx + 0x3c0]
0x180733653: 488b92c8030000 mov rdx, qword ptr [rdx + 0x3c8]
0x18073365a: ffd0 call rax
0x18073365c: 84c0 test al, al
0x18073365e: 0f8417090000 je 0x180733f7b
0x180733664: 488b0ddd455108 mov rcx, qword ptr [rip + 0x85145dd]
0x18073366b: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180733672: 7505 jne 0x180733679
0x180733674: e88730d7ff call 0x1804a6700
0x180733679: 33d2 xor edx, edx
0x18073367b: 488bcb mov rcx, rbx
0x18073367e: e89d172200 call 0x180954e20 ; Torappu.Battle.Modifier.get_isCancelled
0x180733683: 84c0 test al, al
0x180733685: 0f85f0080000 jne 0x180733f7b
0x18073368b: 488b0db6455108 mov rcx, qword ptr [rip + 0x85145b6]
0x180733692: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180733699: 7505 jne 0x1807336a0
0x18073369b: e86030d7ff call 0x1804a6700
0x1807336a0: 33d2 xor edx, edx
0x1807336a2: 488bcb mov rcx, rbx
0x1807336a5: e816232200 call 0x1809559c0 ; Torappu.Battle.Modifier.get_source
0x1807336aa: 4533c0 xor r8d, r8d
0x1807336ad: ba80000000 mov edx, 0x80
0x1807336b2: 488bcb mov rcx, rbx
0x1807336b5: 488bf0 mov rsi, rax
0x1807336b8: e8b3e42100 call 0x180951b70 ; Torappu.Battle.Modifier.CheckSharedFlag
0x1807336bd: 84c0 test al, al
0x1807336bf: 0f8456010000 je 0x18073381b
0x1807336c5: 803d10ac9b0800 cmp byte ptr [rip + 0x89bac10], 0
0x1807336cc: 751f jne 0x1807336ed
0x1807336ce: 488d0d63075e08 lea rcx, [rip + 0x85e0763]
0x1807336d5: e8e62dd7ff call 0x1804a64c0
0x1807336da: 488d0d67455108 lea rcx, [rip + 0x8514567]
0x1807336e1: e8da2dd7ff call 0x1804a64c0
0x1807336e6: c605efab9b0801 mov byte ptr [rip + 0x89babef], 1
0x1807336ed: 488b0544075e08 mov rax, qword ptr [rip + 0x85e0744]
0x1807336f4: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x1807336fb: 750f jne 0x18073370c
0x1807336fd: 488bc8 mov rcx, rax
0x180733700: e8fb2fd7ff call 0x1804a6700
0x180733705: 488b052c075e08 mov rax, qword ptr [rip + 0x85e072c]
0x18073370c: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x180733713: 488b8890090000 mov rcx, qword ptr [rax + 0x990]
0x18073371a: 4885c9 test rcx, rcx
0x18073371d: 0f85e5000000 jne 0x180733808
0x180733723: 488b0d1e455108 mov rcx, qword ptr [rip + 0x851451e]
0x18073372a: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180733731: 7505 jne 0x180733738
0x180733733: e8c82fd7ff call 0x1804a6700
0x180733738: 4533c0 xor r8d, r8d
0x18073373b: ba00800000 mov edx, 0x8000
0x180733740: 488bcb mov rcx, rbx
0x180733743: e828e42100 call 0x180951b70 ; Torappu.Battle.Modifier.CheckSharedFlag
0x180733748: 84c0 test al, al
0x18073374a: 0f8492000000 je 0x1807337e2
0x180733750: 807f2600 cmp byte ptr [rdi + 0x26], 0
0x180733754: 756a jne 0x1807337c0
0x180733756: 0f1003 movups xmm0, xmmword ptr [rbx]
0x180733759: 4533c0 xor r8d, r8d
0x18073375c: 488d55d0 lea rdx, [rbp - 0x30]
0x180733760: 0f104b10 movups xmm1, xmmword ptr [rbx + 0x10]
0x180733764: 488bcf mov rcx, rdi
0x180733767: 0f2945d0 movaps xmmword ptr [rbp - 0x30], xmm0
0x18073376b: 0f104320 movups xmm0, xmmword ptr [rbx + 0x20]
0x18073376f: 0f294de0 movaps xmmword ptr [rbp - 0x20], xmm1
0x180733773: 0f104b30 movups xmm1, xmmword ptr [rbx + 0x30]
0x180733777: 0f2945f0 movaps xmmword ptr [rbp - 0x10], xmm0
0x18073377b: 0f104340 movups xmm0, xmmword ptr [rbx + 0x40]
0x18073377f: 0f294d00 movaps xmmword ptr [rbp], xmm1
0x180733783: 0f104b50 movups xmm1, xmmword ptr [rbx + 0x50]
0x180733787: 0f294510 movaps xmmword ptr [rbp + 0x10], xmm0
0x18073378b: 0f104360 movups xmm0, xmmword ptr [rbx + 0x60]
0x18073378f: 0f294d20 movaps xmmword ptr [rbp + 0x20], xmm1
0x180733793: 0f104b70 movups xmm1, xmmword ptr [rbx + 0x70]
0x180733797: 0f294530 movaps xmmword ptr [rbp + 0x30], xmm0
0x18073379b: 0f108380000000 movups xmm0, xmmword ptr [rbx + 0x80]
0x1807337a2: 0f294d40 movaps xmmword ptr [rbp + 0x40], xmm1
0x1807337a6: f20f108b90000000 movsd xmm1, qword ptr [rbx + 0x90]
0x1807337ae: 0f294550 movaps xmmword ptr [rbp + 0x50], xmm0
0x1807337b2: f20f114d60 movsd qword ptr [rbp + 0x60], xmm1
0x1807337b7: e8f4600000 call 0x1807398b0 ; Torappu.Battle.Entity.IsUnhurtableWithModifier
0x1807337bc: 84c0 test al, al
0x1807337be: 7422 je 0x1807337e2
0x1807337c0: 488b0d81445108 mov rcx, qword ptr [rip + 0x8514481]
0x1807337c7: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x1807337ce: 7505 jne 0x1807337d5
0x1807337d0: e82b2fd7ff call 0x1804a6700
0x1807337d5: 4533c0 xor r8d, r8d
0x1807337d8: 33d2 xor edx, edx
0x1807337da: 488bcb mov rcx, rbx
0x1807337dd: e82ede2100 call 0x180951610 ; Torappu.Battle.Modifier.Cancel
0x1807337e2: 33d2 xor edx, edx
0x1807337e4: 488bcf mov rcx, rdi
0x1807337e7: e8c4220100 call 0x180745ab0 ; Torappu.Battle.Entity.get_buffContainer
0x1807337ec: 4885c0 test rax, rax
0x1807337ef: 0f84b7070000 je 0x180733fac
0x1807337f5: 4533c0 xor r8d, r8d
0x1807337f8: 488bd3 mov rdx, rbx
0x1807337fb: 488bc8 mov rcx, rax
0x1807337fe: e85dabfaff call 0x1806de360 ; Torappu.Battle.Buff/BuffContainer.OnApplyingSkippedModifier
0x180733803: e9a8040000 jmp 0x180733cb0
0x180733808: 4533c9 xor r9d, r9d
0x18073380b: 4c8bc3 mov r8, rbx
0x18073380e: 488bd7 mov rdx, rdi
0x180733811: e81a39cb02 call 0x1833e7130 ; XLua.DelegateBridge.__Gen_Delegate_Imp2799
0x180733816: e995040000 jmp 0x180733cb0
0x18073381b: 803db8aa9b0800 cmp byte ptr [rip + 0x89baab8], 0
0x180733822: 7537 jne 0x18073385b
0x180733824: 488d0d0d065e08 lea rcx, [rip + 0x85e060d]
0x18073382b: e8902cd7ff call 0x1804a64c0
0x180733830: 488d0db9066808 lea rcx, [rip + 0x86806b9]
0x180733837: e8842cd7ff call 0x1804a64c0
0x18073383c: 488d0d05445108 lea rcx, [rip + 0x8514405]
0x180733843: e8782cd7ff call 0x1804a64c0
0x180733848: 488d0d39aa6508 lea rcx, [rip + 0x865aa39]
0x18073384f: e86c2cd7ff call 0x1804a64c0
0x180733854: c6057faa9b0801 mov byte ptr [rip + 0x89baa7f], 1
0x18073385b: 488b05d6055e08 mov rax, qword ptr [rip + 0x85e05d6]
0x180733862: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x180733869: 750f jne 0x18073387a
0x18073386b: 488bc8 mov rcx, rax
0x18073386e: e88d2ed7ff call 0x1804a6700
0x180733873: 488b05be055e08 mov rax, qword ptr [rip + 0x85e05be]
0x18073387a: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x180733881: 488b8880090000 mov rcx, qword ptr [rax + 0x980]
0x180733888: 4885c9 test rcx, rcx
0x18073388b: 0f854c010000 jne 0x1807339dd
0x180733891: 33d2 xor edx, edx
0x180733893: 488bcf mov rcx, rdi
0x180733896: e815220100 call 0x180745ab0 ; Torappu.Battle.Entity.get_buffContainer
0x18073389b: 4885c0 test rax, rax
0x18073389e: 0f84f6060000 je 0x180733f9a
0x1807338a4: 4533c0 xor r8d, r8d
0x1807338a7: 488bd3 mov rdx, rbx
0x1807338aa: 488bc8 mov rcx, rax
0x1807338ad: e81eb6faff call 0x1806deed0 ; Torappu.Battle.Buff/BuffContainer.OnBeforeApplyingModifier
0x1807338b2: 0f1003 movups xmm0, xmmword ptr [rbx]
0x1807338b5: 488b0d8c435108 mov rcx, qword ptr [rip + 0x851438c]
0x1807338bc: 488d55d0 lea rdx, [rbp - 0x30]
0x1807338c0: 0f104b10 movups xmm1, xmmword ptr [rbx + 0x10]
0x1807338c4: 0f2945d0 movaps xmmword ptr [rbp - 0x30], xmm0
0x1807338c8: 0f104320 movups xmm0, xmmword ptr [rbx + 0x20]
0x1807338cc: 0f294de0 movaps xmmword ptr [rbp - 0x20], xmm1
0x1807338d0: 0f104b30 movups xmm1, xmmword ptr [rbx + 0x30]
0x1807338d4: 0f2945f0 movaps xmmword ptr [rbp - 0x10], xmm0
0x1807338d8: 0f104340 movups xmm0, xmmword ptr [rbx + 0x40]
0x1807338dc: 0f294d00 movaps xmmword ptr [rbp], xmm1
0x1807338e0: 0f104b50 movups xmm1, xmmword ptr [rbx + 0x50]
0x1807338e4: 0f294510 movaps xmmword ptr [rbp + 0x10], xmm0
0x1807338e8: 0f104360 movups xmm0, xmmword ptr [rbx + 0x60]
0x1807338ec: 0f294d20 movaps xmmword ptr [rbp + 0x20], xmm1
0x1807338f0: 0f104b70 movups xmm1, xmmword ptr [rbx + 0x70]
0x1807338f4: 0f294530 movaps xmmword ptr [rbp + 0x30], xmm0
0x1807338f8: 0f108380000000 movups xmm0, xmmword ptr [rbx + 0x80]
0x1807338ff: 0f294d40 movaps xmmword ptr [rbp + 0x40], xmm1
0x180733903: f20f108b90000000 movsd xmm1, qword ptr [rbx + 0x90]
0x18073390b: 0f294550 movaps xmmword ptr [rbp + 0x50], xmm0
0x18073390f: f20f114d60 movsd qword ptr [rbp + 0x60], xmm1
0x180733914: e86726d7ff call 0x1804a5f80
0x180733919: 4533c9 xor r9d, r9d
0x18073391c: 4c8bc0 mov r8, rax
0x18073391f: ba08000000 mov edx, 8
0x180733924: 488bcf mov rcx, rdi
0x180733927: e844250000 call 0x180735e70 ; Torappu.Battle.Entity.EmitEvent
0x18073392c: 488b0d55a96508 mov rcx, qword ptr [rip + 0x865a955]
0x180733933: e878fcf304 call 0x1856735b0
0x180733938: 4885c0 test rax, rax
0x18073393b: 0f8459060000 je 0x180733f9a
0x180733941: 33d2 xor edx, edx
0x180733943: 488bc8 mov rcx, rax
0x180733946: e85557f4ff call 0x1806790a0 ; Torappu.Battle.BattleController.get_eventPool
0x18073394b: 0f1003 movups xmm0, xmmword ptr [rbx]
0x18073394e: 488b0df3425108 mov rcx, qword ptr [rip + 0x85142f3]
0x180733955: 488d542430 lea rdx, [rsp + 0x30]
0x18073395a: 0f104b10 movups xmm1, xmmword ptr [rbx + 0x10]
0x18073395e: 4c8bf0 mov r14, rax
0x180733961: 0f29442430 movaps xmmword ptr [rsp + 0x30], xmm0
0x180733966: 0f104320 movups xmm0, xmmword ptr [rbx + 0x20]
0x18073396a: 0f294c2440 movaps xmmword ptr [rsp + 0x40], xmm1
0x18073396f: 0f104b30 movups xmm1, xmmword ptr [rbx + 0x30]
0x180733973: 0f29442450 movaps xmmword ptr [rsp + 0x50], xmm0
0x180733978: 0f104340 movups xmm0, xmmword ptr [rbx + 0x40]
0x18073397c: 0f294c2460 movaps xmmword ptr [rsp + 0x60], xmm1
0x180733981: 0f104b50 movups xmm1, xmmword ptr [rbx + 0x50]
0x180733985: 0f29442470 movaps xmmword ptr [rsp + 0x70], xmm0
0x18073398a: 0f104360 movups xmm0, xmmword ptr [rbx + 0x60]
0x18073398e: 0f294d80 movaps xmmword ptr [rbp - 0x80], xmm1
0x180733992: 0f104b70 movups xmm1, xmmword ptr [rbx + 0x70]
0x180733996: 0f294590 movaps xmmword ptr [rbp - 0x70], xmm0
0x18073399a: 0f108380000000 movups xmm0, xmmword ptr [rbx + 0x80]
0x1807339a1: 0f294da0 movaps xmmword ptr [rbp - 0x60], xmm1
0x1807339a5: f20f108b90000000 movsd xmm1, qword ptr [rbx + 0x90]
0x1807339ad: 0f2945b0 movaps xmmword ptr [rbp - 0x50], xmm0
0x1807339b1: f20f114dc0 movsd qword ptr [rbp - 0x40], xmm1
0x1807339b6: e8c525d7ff call 0x1804a5f80
0x1807339bb: 4d85f6 test r14, r14
0x1807339be: 0f84d6050000 je 0x180733f9a
0x1807339c4: 4c8b0d25056808 mov r9, qword ptr [rip + 0x8680525]
0x1807339cb: 4c8bc0 mov r8, rax
0x1807339ce: ba0c000000 mov edx, 0xc
0x1807339d3: 498bce mov rcx, r14
0x1807339d6: e835de4804 call 0x184bc1810
0x1807339db: eb0e jmp 0x1807339eb
0x1807339dd: 4533c9 xor r9d, r9d
0x1807339e0: 4c8bc3 mov r8, rbx
0x1807339e3: 488bd7 mov rdx, rdi
0x1807339e6: e84537cb02 call 0x1833e7130 ; XLua.DelegateBridge.__Gen_Delegate_Imp2799
0x1807339eb: 488b0d56425108 mov rcx, qword ptr [rip + 0x8514256]
0x1807339f2: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x1807339f9: 7505 jne 0x180733a00
0x1807339fb: e8002dd7ff call 0x1804a6700
0x180733a00: 33d2 xor edx, edx
0x180733a02: 488bcb mov rcx, rbx
0x180733a05: e816142200 call 0x180954e20 ; Torappu.Battle.Modifier.get_isCancelled
0x180733a0a: 84c0 test al, al
0x180733a0c: 7428 je 0x180733a36
0x180733a0e: 488b0d33425108 mov rcx, qword ptr [rip + 0x8514233]
0x180733a15: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180733a1c: 7505 jne 0x180733a23
0x180733a1e: e8dd2cd7ff call 0x1804a6700
0x180733a23: 33d2 xor edx, edx
0x180733a25: 488bcb mov rcx, rbx
0x180733a28: e8230e2200 call 0x180954850 ; Torappu.Battle.Modifier.get_cancelReason
0x180733a2d: 83f805 cmp eax, 5
0x180733a30: 0f8445050000 je 0x180733f7b
0x180733a36: 488b0d7bd25508 mov rcx, qword ptr [rip + 0x855d27b]
0x180733a3d: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180733a44: 7505 jne 0x180733a4b
0x180733a46: e8b52cd7ff call 0x1804a6700
0x180733a4b: 4533c0 xor r8d, r8d
0x180733a4e: 33d2 xor edx, edx
0x180733a50: 488bce mov rcx, rsi
0x180733a53: e8d83e7a06 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180733a58: 84c0 test al, al
0x180733a5a: 0f843e020000 je 0x180733c9e
0x180733a60: 4885f6 test rsi, rsi
0x180733a63: 0f8443050000 je 0x180733fac
0x180733a69: 803d6fa89b0800 cmp byte ptr [rip + 0x89ba86f], 0
0x180733a70: 751f jne 0x180733a91
0x180733a72: 488d0dbf035e08 lea rcx, [rip + 0x85e03bf]
0x180733a79: e8422ad7ff call 0x1804a64c0
0x180733a7e: 488d0dc3415108 lea rcx, [rip + 0x85141c3]
0x180733a85: e8362ad7ff call 0x1804a64c0
0x180733a8a: c6054ea89b0801 mov byte ptr [rip + 0x89ba84e], 1
0x180733a91: 488b05a0035e08 mov rax, qword ptr [rip + 0x85e03a0]
0x180733a98: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x180733a9f: 750f jne 0x180733ab0
0x180733aa1: 488bc8 mov rcx, rax
0x180733aa4: e8572cd7ff call 0x1804a6700
0x180733aa9: 488b0588035e08 mov rax, qword ptr [rip + 0x85e0388]
0x180733ab0: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x180733ab7: 488b88a8090000 mov rcx, qword ptr [rax + 0x9a8]
0x180733abe: 4885c9 test rcx, rcx
0x180733ac1: 0f85c9010000 jne 0x180733c90
0x180733ac7: 33d2 xor edx, edx
0x180733ac9: 488bce mov rcx, rsi
0x180733acc: e8df1f0100 call 0x180745ab0 ; Torappu.Battle.Entity.get_buffContainer
0x180733ad1: 4885c0 test rax, rax
0x180733ad4: 0f84cc040000 je 0x180733fa6
0x180733ada: 4533c0 xor r8d, r8d
0x180733add: 488bd3 mov rdx, rbx
0x180733ae0: 488bc8 mov rcx, rax
0x180733ae3: e8a837fbff call 0x1806e7290 ; Torappu.Battle.Buff/BuffContainer.OnOutputModifier
0x180733ae8: 0f1003 movups xmm0, xmmword ptr [rbx]
0x180733aeb: 488b0d56415108 mov rcx, qword ptr [rip + 0x8514156]
0x180733af2: 488d542430 lea rdx, [rsp + 0x30]
0x180733af7: 0f104b10 movups xmm1, xmmword ptr [rbx + 0x10]
0x180733afb: 0f29442430 movaps xmmword ptr [rsp + 0x30], xmm0
0x180733b00: 0f104320 movups xmm0, xmmword ptr [rbx + 0x20]
0x180733b04: 0f294c2440 movaps xmmword ptr [rsp + 0x40], xmm1
0x180733b09: 0f104b30 movups xmm1, xmmword ptr [rbx + 0x30]
0x180733b0d: 0f29442450 movaps xmmword ptr [rsp + 0x50], xmm0
0x180733b12: 0f104340 movups xmm0, xmmword ptr [rbx + 0x40]
0x180733b16: 0f294c2460 movaps xmmword ptr [rsp + 0x60], xmm1
0x180733b1b: 0f104b50 movups xmm1, xmmword ptr [rbx + 0x50]
0x180733b1f: 0f29442470 movaps xmmword ptr [rsp + 0x70], xmm0
0x180733b24: 0f104360 movups xmm0, xmmword ptr [rbx + 0x60]
0x180733b28: 0f294d80 movaps xmmword ptr [rbp - 0x80], xmm1
0x180733b2c: 0f104b70 movups xmm1, xmmword ptr [rbx + 0x70]
0x180733b30: 0f294590 movaps xmmword ptr [rbp - 0x70], xmm0
0x180733b34: 0f108380000000 movups xmm0, xmmword ptr [rbx + 0x80]
0x180733b3b: 0f294da0 movaps xmmword ptr [rbp - 0x60], xmm1
0x180733b3f: f20f108b90000000 movsd xmm1, qword ptr [rbx + 0x90]
0x180733b47: 0f2945b0 movaps xmmword ptr [rbp - 0x50], xmm0
0x180733b4b: f20f114dc0 movsd qword ptr [rbp - 0x40], xmm1
0x180733b50: e82b24d7ff call 0x1804a5f80
0x180733b55: 4533c9 xor r9d, r9d
0x180733b58: 4c8bc0 mov r8, rax
0x180733b5b: ba0b000000 mov edx, 0xb
0x180733b60: 488bce mov rcx, rsi
0x180733b63: e808230000 call 0x180735e70 ; Torappu.Battle.Entity.EmitEvent
0x180733b68: 488b0dd9405108 mov rcx, qword ptr [rip + 0x85140d9]
0x180733b6f: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180733b76: 7505 jne 0x180733b7d
0x180733b78: e8832bd7ff call 0x1804a6700
0x180733b7d: 33d2 xor edx, edx
0x180733b7f: 488bcb mov rcx, rbx
0x180733b82: e869152200 call 0x1809550f0 ; Torappu.Battle.Modifier.get_isDamage
0x180733b87: 84c0 test al, al
0x180733b89: 0f840f010000 je 0x180733c9e
0x180733b8f: 803d48a79b0800 cmp byte ptr [rip + 0x89ba748], 0
0x180733b96: 751f jne 0x180733bb7
0x180733b98: 488d0d99025e08 lea rcx, [rip + 0x85e0299]
0x180733b9f: e81c29d7ff call 0x1804a64c0
0x180733ba4: 488d0d9d405108 lea rcx, [rip + 0x851409d]
0x180733bab: e81029d7ff call 0x1804a64c0
0x180733bb0: c60527a79b0801 mov byte ptr [rip + 0x89ba727], 1
0x180733bb7: 488b057a025e08 mov rax, qword ptr [rip + 0x85e027a]
0x180733bbe: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x180733bc5: 750f jne 0x180733bd6
0x180733bc7: 488bc8 mov rcx, rax
0x180733bca: e8312bd7ff call 0x1804a6700
0x180733bcf: 488b0562025e08 mov rax, qword ptr [rip + 0x85e0262]
0x180733bd6: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x180733bdd: 488b88a0090000 mov rcx, qword ptr [rax + 0x9a0]
0x180733be4: 4885c9 test rcx, rcx
0x180733be7: 0f85a3000000 jne 0x180733c90
0x180733bed: 33d2 xor edx, edx
0x180733bef: 488bce mov rcx, rsi
0x180733bf2: e8b91e0100 call 0x180745ab0 ; Torappu.Battle.Entity.get_buffContainer
0x180733bf7: 4885c0 test rax, rax
0x180733bfa: 0f84a0030000 je 0x180733fa0
0x180733c00: 4533c0 xor r8d, r8d
0x180733c03: 488bd3 mov rdx, rbx
0x180733c06: 488bc8 mov rcx, rax
0x180733c09: e8d232fbff call 0x1806e6ee0 ; Torappu.Battle.Buff/BuffContainer.OnOutputDamage
0x180733c0e: 0f1003 movups xmm0, xmmword ptr [rbx]
0x180733c11: 488b0d30405108 mov rcx, qword ptr [rip + 0x8514030]
0x180733c18: 488d542430 lea rdx, [rsp + 0x30]
0x180733c1d: 0f104b10 movups xmm1, xmmword ptr [rbx + 0x10]
0x180733c21: 0f29442430 movaps xmmword ptr [rsp + 0x30], xmm0
0x180733c26: 0f104320 movups xmm0, xmmword ptr [rbx + 0x20]
0x180733c2a: 0f294c2440 movaps xmmword ptr [rsp + 0x40], xmm1
0x180733c2f: 0f104b30 movups xmm1, xmmword ptr [rbx + 0x30]
0x180733c33: 0f29442450 movaps xmmword ptr [rsp + 0x50], xmm0
0x180733c38: 0f104340 movups xmm0, xmmword ptr [rbx + 0x40]
0x180733c3c: 0f294c2460 movaps xmmword ptr [rsp + 0x60], xmm1
0x180733c41: 0f104b50 movups xmm1, xmmword ptr [rbx + 0x50]
0x180733c45: 0f29442470 movaps xmmword ptr [rsp + 0x70], xmm0
0x180733c4a: 0f104360 movups xmm0, xmmword ptr [rbx + 0x60]
0x180733c4e: 0f294d80 movaps xmmword ptr [rbp - 0x80], xmm1
0x180733c52: 0f104b70 movups xmm1, xmmword ptr [rbx + 0x70]
0x180733c56: 0f294590 movaps xmmword ptr [rbp - 0x70], xmm0
0x180733c5a: 0f108380000000 movups xmm0, xmmword ptr [rbx + 0x80]
0x180733c61: 0f294da0 movaps xmmword ptr [rbp - 0x60], xmm1
0x180733c65: f20f108b90000000 movsd xmm1, qword ptr [rbx + 0x90]
0x180733c6d: 0f2945b0 movaps xmmword ptr [rbp - 0x50], xmm0
0x180733c71: f20f114dc0 movsd qword ptr [rbp - 0x40], xmm1
0x180733c76: e80523d7ff call 0x1804a5f80
0x180733c7b: 4533c9 xor r9d, r9d
0x180733c7e: 4c8bc0 mov r8, rax
0x180733c81: ba0e000000 mov edx, 0xe
0x180733c86: 488bce mov rcx, rsi
0x180733c89: e8e2210000 call 0x180735e70 ; Torappu.Battle.Entity.EmitEvent
0x180733c8e: eb0e jmp 0x180733c9e
0x180733c90: 4533c9 xor r9d, r9d
0x180733c93: 4c8bc3 mov r8, rbx
0x180733c96: 488bd6 mov rdx, rsi
0x180733c99: e89234cb02 call 0x1833e7130 ; XLua.DelegateBridge.__Gen_Delegate_Imp2799
0x180733c9e: 4533c9 xor r9d, r9d
0x180733ca1: 450fb6c4 movzx r8d, r12b
0x180733ca5: 488bd3 mov rdx, rbx
0x180733ca8: 488bcf mov rcx, rdi
0x180733cab: e840fb0000 call 0x1807437f0 ; Torappu.Battle.Entity._OnApplyingModifier
0x180733cb0: 488b0d913f5108 mov rcx, qword ptr [rip + 0x8513f91]
0x180733cb7: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180733cbe: 7505 jne 0x180733cc5
0x180733cc0: e83b2ad7ff call 0x1804a6700
0x180733cc5: 33d2 xor edx, edx
0x180733cc7: 488bcb mov rcx, rbx
0x180733cca: e851112200 call 0x180954e20 ; Torappu.Battle.Modifier.get_isCancelled
0x180733ccf: 84c0 test al, al
0x180733cd1: 0f85a4020000 jne 0x180733f7b
0x180733cd7: 488b0ddacf5508 mov rcx, qword ptr [rip + 0x855cfda]
0x180733cde: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180733ce5: 7505 jne 0x180733cec
0x180733ce7: e8142ad7ff call 0x1804a6700
0x180733cec: 4533c0 xor r8d, r8d
0x180733cef: 33d2 xor edx, edx
0x180733cf1: 488bce mov rcx, rsi
0x180733cf4: e8373c7a06 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180733cf9: 84c0 test al, al
0x180733cfb: 0f8488000000 je 0x180733d89
0x180733d01: 4885f6 test rsi, rsi
0x180733d04: 0f84a2020000 je 0x180733fac
0x180733d0a: 803dcfa59b0800 cmp byte ptr [rip + 0x89ba5cf], 0
0x180733d11: 7513 jne 0x180733d26
0x180733d13: 488d0d1e015e08 lea rcx, [rip + 0x85e011e]
0x180733d1a: e8a127d7ff call 0x1804a64c0
0x180733d1f: c605baa59b0801 mov byte ptr [rip + 0x89ba5ba], 1
0x180733d26: 488b050b015e08 mov rax, qword ptr [rip + 0x85e010b]
0x180733d2d: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x180733d34: 750f jne 0x180733d45
0x180733d36: 488bc8 mov rcx, rax
0x180733d39: e8c229d7ff call 0x1804a6700
0x180733d3e: 488b05f3005e08 mov rax, qword ptr [rip + 0x85e00f3]
0x180733d45: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x180733d4c: 488b88b0090000 mov rcx, qword ptr [rax + 0x9b0]
0x180733d53: 4885c9 test rcx, rcx
0x180733d56: 7523 jne 0x180733d7b
0x180733d58: 33d2 xor edx, edx
0x180733d5a: 488bce mov rcx, rsi
0x180733d5d: e84e1d0100 call 0x180745ab0 ; Torappu.Battle.Entity.get_buffContainer
0x180733d62: 4885c0 test rax, rax
0x180733d65: 0f8441020000 je 0x180733fac
0x180733d6b: 4533c0 xor r8d, r8d
0x180733d6e: 488bd3 mov rdx, rbx
0x180733d71: 488bc8 mov rcx, rax
0x180733d74: e827cbfaff call 0x1806e08a0 ; Torappu.Battle.Buff/BuffContainer.OnBeforeTargetApplyModifier
0x180733d79: eb0e jmp 0x180733d89
0x180733d7b: 4533c9 xor r9d, r9d
0x180733d7e: 4c8bc3 mov r8, rbx
0x180733d81: 488bd6 mov rdx, rsi
0x180733d84: e8a733cb02 call 0x1833e7130 ; XLua.DelegateBridge.__Gen_Delegate_Imp2799
0x180733d89: 488b0df8a46508 mov rcx, qword ptr [rip + 0x865a4f8]
0x180733d90: e81bf8f304 call 0x1856735b0
0x180733d95: 4885c0 test rax, rax
0x180733d98: 0f840e020000 je 0x180733fac
0x180733d9e: 33d2 xor edx, edx
0x180733da0: 488bc8 mov rcx, rax
0x180733da3: e8d855f4ff call 0x180679380 ; Torappu.Battle.BattleController.get_gameMode
0x180733da8: 488bf0 mov rsi, rax
0x180733dab: 4885c0 test rax, rax
0x180733dae: 0f84f8010000 je 0x180733fac
0x180733db4: 488b00 mov rax, qword ptr [rax]
0x180733db7: 8b881c010000 mov ecx, dword ptr [rax + 0x11c]
0x180733dbd: 81c1cdf5ffff add ecx, 0xfffff5cd
0x180733dc3: 83f91a cmp ecx, 0x1a
0x180733dc6: 7776 ja 0x180733e3e
0x180733dc8: 4863c1 movsxd rax, ecx
0x180733dcb: 488d152ec28cff lea rdx, [rip - 0x733dd2]
0x180733dd2: 0fb68402c43f7300 movzx eax, byte ptr [rdx + rax + 0x733fc4]
0x180733dda: 8b8c82b43f7300 mov ecx, dword ptr [rdx + rax*4 + 0x733fb4]
0x180733de1: 4803ca add rcx, rdx
0x180733de4: ffe1 jmp rcx
0x180733de6: 4533c9 xor r9d, r9d
0x180733de9: 4c8bc3 mov r8, rbx
0x180733dec: 488bd7 mov rdx, rdi
0x180733def: 488bce mov rcx, rsi
0x180733df2: e8e93c5b00 call 0x180ce7ae0 ; Torappu.Battle.GameMode.GameModeFactory/DefaultGameMode.OnEntityApplyModifier
0x180733df7: e9c8000000 jmp 0x180733ec4
0x180733dfc: 4533c9 xor r9d, r9d
0x180733dff: 4c8bc3 mov r8, rbx
0x180733e02: 488bd7 mov rdx, rdi
0x180733e05: 488bce mov rcx, rsi
0x180733e08: e853865400 call 0x180c7c460 ; Torappu.Battle.GameMode.GameModeFactory/Act7FunGameMode.OnEntityApplyModifier
0x180733e0d: e9b2000000 jmp 0x180733ec4
0x180733e12: 4533c9 xor r9d, r9d
0x180733e15: 4c8bc3 mov r8, rbx
0x180733e18: 488bd7 mov rdx, rdi
0x180733e1b: 488bce mov rcx, rsi
0x180733e1e: e8ed505500 call 0x180c88f10 ; Torappu.Battle.GameMode.GameModeFactory/ArkDexGameMode.OnEntityApplyModifier
0x180733e23: e99c000000 jmp 0x180733ec4
0x180733e28: 4533c9 xor r9d, r9d
0x180733e2b: 4c8bc3 mov r8, rbx
0x180733e2e: 488bd7 mov rdx, rdi
0x180733e31: 488bce mov rcx, rsi
0x180733e34: e8c7105600 call 0x180c94f00 ; Torappu.Battle.GameMode.GameModeFactory/AutoChessGameMode.OnEntityApplyModifier
0x180733e39: e986000000 jmp 0x180733ec4
0x180733e3e: 803d2b809f0800 cmp byte ptr [rip + 0x89f802b], 0
0x180733e45: 4c8b350c165808 mov r14, qword ptr [rip + 0x858160c]
; Continuation of Torappu.Battle.Entity.ApplyModifier #68202; VA=0x180733e4c
0x180733e4c: 4c89bc24a0010000 mov qword ptr [rsp + 0x1a0], r15
0x180733e54: 4c8b3e mov r15, qword ptr [rsi]
0x180733e57: 7408 je 0x180733e61
0x180733e59: 498bcf mov rcx, r15
0x180733e5c: e85fd4d2ff call 0x1804612c0
0x180733e61: 410fb7972e010000 movzx edx, word ptr [r15 + 0x12e]
0x180733e69: 33c9 xor ecx, ecx
0x180733e6b: 663bca cmp cx, dx
0x180733e6e: 7328 jae 0x180733e98
0x180733e70: 4d8b87b0000000 mov r8, qword ptr [r15 + 0xb0]
0x180733e77: 660f1f840000000000 nop word ptr [rax + rax]
0x180733e80: 0fb7c1 movzx eax, cx
0x180733e83: 4803c0 add rax, rax
0x180733e86: 4d3934c0 cmp qword ptr [r8 + rax*8], r14
0x180733e8a: 0f84cb000000 je 0x180733f5b
0x180733e90: 66ffc1 inc cx
0x180733e93: 663bca cmp cx, dx
0x180733e96: 72e8 jb 0x180733e80
0x180733e98: 41b85b000000 mov r8d, 0x5b
0x180733e9e: 498bd6 mov rdx, r14
0x180733ea1: 488bce mov rcx, rsi
0x180733ea4: e8d7c3d2ff call 0x180460280
0x180733ea9: 4c8b10 mov r10, qword ptr [rax]
0x180733eac: 4c8bc3 mov r8, rbx
0x180733eaf: 4c8b4808 mov r9, qword ptr [rax + 8]
0x180733eb3: 488bd7 mov rdx, rdi
0x180733eb6: 488bce mov rcx, rsi
0x180733eb9: 41ffd2 call r10
0x180733ebc: 4c8bbc24a0010000 mov r15, qword ptr [rsp + 0x1a0]
; Continuation of Torappu.Battle.Entity.ApplyModifier #68202; VA=0x180733ec4
0x180733ec4: 84c0 test al, al
0x180733ec6: 0f84af000000 je 0x180733f7b
0x180733ecc: 803d9d7f9f0800 cmp byte ptr [rip + 0x89f7f9d], 0
0x180733ed3: 7608 jbe 0x180733edd
0x180733ed5: 488b0f mov rcx, qword ptr [rdi]
0x180733ed8: e8e3d3d2ff call 0x1804612c0
0x180733edd: 4c8b0f mov r9, qword ptr [rdi]
0x180733ee0: 450fb6c4 movzx r8d, r12b
0x180733ee4: 488bd3 mov rdx, rbx
0x180733ee7: 488bcf mov rcx, rdi
0x180733eea: 498b8100090000 mov rax, qword ptr [r9 + 0x900]
0x180733ef1: 4d8b8908090000 mov r9, qword ptr [r9 + 0x908]
0x180733ef8: ffd0 call rax
0x180733efa: 84c0 test al, al
0x180733efc: 747d je 0x180733f7b
0x180733efe: 488b0d433d5108 mov rcx, qword ptr [rip + 0x8513d43]
0x180733f05: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180733f0c: 7505 jne 0x180733f13
0x180733f0e: e8ed27d7ff call 0x1804a6700
0x180733f13: 4533c0 xor r8d, r8d
0x180733f16: ba80000000 mov edx, 0x80
0x180733f1b: 488bcb mov rcx, rbx
0x180733f1e: e84ddc2100 call 0x180951b70 ; Torappu.Battle.Modifier.CheckSharedFlag
0x180733f23: 84c0 test al, al
0x180733f25: 750e jne 0x180733f35
0x180733f27: 4533c0 xor r8d, r8d
0x180733f2a: 488bd3 mov rdx, rbx
0x180733f2d: 488bcf mov rcx, rdi
0x180733f30: e8eb610000 call 0x18073a120 ; Torappu.Battle.Entity.OnAppliedModifier
0x180733f35: b001 mov al, 1
0x180733f37: 488bb42490010000 mov rsi, qword ptr [rsp + 0x190]
0x180733f3f: 4c8bb42498010000 mov r14, qword ptr [rsp + 0x198]
; Continuation of Torappu.Battle.Entity.ApplyModifier #68202; VA=0x180733f47
0x180733f47: 488b9c24a8010000 mov rbx, qword ptr [rsp + 0x1a8]
0x180733f4f: 4881c470010000 add rsp, 0x170
0x180733f56: 415c pop r12
0x180733f58: 5f pop rdi
0x180733f59: 5d pop rbp
0x180733f5a: c3 ret
; Continuation of Torappu.Battle.Entity.ApplyModifier #68202; VA=0x180733f5b
0x180733f5b: 0fb7c9 movzx ecx, cx
0x180733f5e: 4803c9 add rcx, rcx
0x180733f61: 418b44c808 mov eax, dword ptr [r8 + rcx*8 + 8]
0x180733f66: 83c05b add eax, 0x5b
0x180733f69: 4898 cdqe
0x180733f6b: 4883c014 add rax, 0x14
0x180733f6f: 48c1e004 shl rax, 4
0x180733f73: 4903c7 add rax, r15
0x180733f76: e92effffff jmp 0x180733ea9
; Continuation of Torappu.Battle.Entity.ApplyModifier #68202; VA=0x180733f7b
0x180733f7b: 32c0 xor al, al
0x180733f7d: ebb8 jmp 0x180733f37
; Continuation of Torappu.Battle.Entity.ApplyModifier #68202; VA=0x180733f7f
0x180733f7f: 33c9 xor ecx, ecx
0x180733f81: 450fb6cc movzx r9d, r12b
0x180733f85: 48894c2420 mov qword ptr [rsp + 0x20], rcx
0x180733f8a: 4c8bc3 mov r8, rbx
0x180733f8d: 498bca mov rcx, r10
0x180733f90: 488bd7 mov rdx, rdi
0x180733f93: e8181dcf02 call 0x183425cb0 ; XLua.DelegateBridge.__Gen_Delegate_Imp3197
0x180733f98: ebad jmp 0x180733f47
; Continuation of Torappu.Battle.Entity.ApplyModifier #68202; VA=0x180733f9a
0x180733f9a: e8d126d7ff call 0x1804a6670
0x180733f9f: cc int3
0x180733fa0: e8cb26d7ff call 0x1804a6670
0x180733fa5: cc int3
0x180733fa6: e8c526d7ff call 0x1804a6670
0x180733fab: cc int3
0x180733fac: e8bf26d7ff call 0x1804a6670
0x180733fb1: cc int3
0x180733fb2: 6690 nop
0x180733fb4: e63d out 0x3d, al
0x180733fb6: 7300 jae 0x180733fb8
0x180733fb8: fc cld
0x180733fb9: 3d7300123e cmp eax, 0x3e120073
0x180733fbe: 7300 jae 0x180733fc0
0x180733fc0: 283e sub byte ptr [rsi], bh
0x180733fc2: 7300 jae 0x180733fc4
0x180733fc4: 0000 add byte ptr [rax], al
0x180733fc6: 0000 add byte ptr [rax], al
0x180733fc8: 0100 add dword ptr [rax], eax
0x180733fca: 0203 add al, byte ptr [rbx]
0x180733fcc: 0000 add byte ptr [rax], al
0x180733fce: 0000 add byte ptr [rax], al
0x180733fd0: 0000 add byte ptr [rax], al
0x180733fd2: 0000 add byte ptr [rax], al
0x180733fd4: 0000 add byte ptr [rax], al
0x180733fd6: 0000 add byte ptr [rax], al
0x180733fd8: 0000 add byte ptr [rax], al
0x180733fda: 0000 add byte ptr [rax], al
0x180733fdc: 0000 add byte ptr [rax], al
; Continuation of Torappu.Battle.Entity.ApplyModifier #68202; VA=0x180733fdf
0x180733fdf: cc int3
