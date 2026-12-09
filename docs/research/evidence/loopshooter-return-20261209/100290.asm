; Torappu.Battle.Action.Nodes/AdvancedApplyDamage.Execute metadata=100290 VA=0x181152240 token=0x60187c3
0x181152240: 48895c2418 mov qword ptr [rsp + 0x18], rbx
0x181152245: 55 push rbp
0x181152246: 56 push rsi
0x181152247: 57 push rdi
0x181152248: 4155 push r13
0x18115224a: 4157 push r15
0x18115224c: 488dac2410ffffff lea rbp, [rsp - 0xf0]
0x181152254: 4881ecf0010000 sub rsp, 0x1f0
0x18115225b: 803d3f26fa0700 cmp byte ptr [rip + 0x7fa263f], 0
0x181152262: 498bd9 mov rbx, r9
0x181152265: 418bf0 mov esi, r8d
0x181152268: 4c8bfa mov r15, rdx
0x18115226b: 488bf9 mov rdi, rcx
0x18115226e: 755b jne 0x1811522cb
0x181152270: 488d0dc9a1bd07 lea rcx, [rip + 0x7bda1c9]
0x181152277: e8444235ff call 0x1804a64c0
0x18115227c: 488d0d7dc0bd07 lea rcx, [rip + 0x7bdc07d]
0x181152283: e8384235ff call 0x1804a64c0
0x181152288: 488d0db959af07 lea rcx, [rip + 0x7af59b9]
0x18115228f: e82c4235ff call 0x1804a64c0
0x181152294: 488d0ddd92b007 lea rcx, [rip + 0x7b092dd]
0x18115229b: e8204235ff call 0x1804a64c0
0x1811522a0: 488d0d11eab307 lea rcx, [rip + 0x7b3ea11]
0x1811522a7: e8144235ff call 0x1804a64c0
0x1811522ac: 488d0dfdc1c207 lea rcx, [rip + 0x7c2c1fd]
0x1811522b3: e8084235ff call 0x1804a64c0
0x1811522b8: 488d0db9fbc507 lea rcx, [rip + 0x7c5fbb9]
0x1811522bf: e8fc4135ff call 0x1804a64c0
0x1811522c4: c605d625fa0701 mov byte ptr [rip + 0x7fa25d6], 1
0x1811522cb: 0f57c0 xorps xmm0, xmm0
0x1811522ce: 33c0 xor eax, eax
0x1811522d0: 488945f0 mov qword ptr [rbp - 0x10], rax
0x1811522d4: 4533ed xor r13d, r13d
0x1811522d7: 488b0562a1bd07 mov rax, qword ptr [rip + 0x7bda162]
0x1811522de: 0f11442460 movups xmmword ptr [rsp + 0x60], xmm0
0x1811522e3: 4c896c2450 mov qword ptr [rsp + 0x50], r13
0x1811522e8: 0f11442470 movups xmmword ptr [rsp + 0x70], xmm0
0x1811522ed: 0f114580 movups xmmword ptr [rbp - 0x80], xmm0
0x1811522f1: 0f114590 movups xmmword ptr [rbp - 0x70], xmm0
0x1811522f5: 0f1145a0 movups xmmword ptr [rbp - 0x60], xmm0
0x1811522f9: 0f1145b0 movups xmmword ptr [rbp - 0x50], xmm0
0x1811522fd: 0f1145c0 movups xmmword ptr [rbp - 0x40], xmm0
0x181152301: 0f1145d0 movups xmmword ptr [rbp - 0x30], xmm0
0x181152305: 0f1145e0 movups xmmword ptr [rbp - 0x20], xmm0
0x181152309: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x181152310: 488b4910 mov rcx, qword ptr [rcx + 0x10]
0x181152314: 4885c9 test rcx, rcx
0x181152317: 0f85a7080000 jne 0x181152bc4
; Continuation of Torappu.Battle.Action.Nodes/AdvancedApplyDamage.Execute #100290; VA=0x18115231d
0x18115231d: 4c89a42420020000 mov qword ptr [rsp + 0x220], r12
0x181152325: 4c89b42428020000 mov qword ptr [rsp + 0x228], r14
0x18115232d: 0f29b424e0010000 movaps xmmword ptr [rsp + 0x1e0], xmm6
0x181152335: 0f29bc24d0010000 movaps xmmword ptr [rsp + 0x1d0], xmm7
0x18115233d: 440f298424c0010000 movaps xmmword ptr [rsp + 0x1c0], xmm8
0x181152346: 440f298c24b0010000 movaps xmmword ptr [rsp + 0x1b0], xmm9
0x18115234f: 8b5710 mov edx, dword ptr [rdi + 0x10]
0x181152352: 4533c0 xor r8d, r8d
0x181152355: 488bcb mov rcx, rbx
0x181152358: e8c3b3f4ff call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x18115235d: 8b5714 mov edx, dword ptr [rdi + 0x14]
0x181152360: 4533c0 xor r8d, r8d
0x181152363: 488bcb mov rcx, rbx
0x181152366: 488bf0 mov rsi, rax
0x181152369: e8b2b3f4ff call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x18115236e: 4c8be0 mov r12, rax
0x181152371: 44386f38 cmp byte ptr [rdi + 0x38], r13b
0x181152375: 742b je 0x1811523a2
0x181152377: 44386f55 cmp byte ptr [rdi + 0x55], r13b
0x18115237b: 7425 je 0x1811523a2
0x18115237d: 4d85ff test r15, r15
0x181152380: 0f845b080000 je 0x181152be1
0x181152386: 4c8b4768 mov r8, qword ptr [rdi + 0x68]
0x18115238a: 41b101 mov r9b, 1
0x18115238d: 488b5758 mov rdx, qword ptr [rdi + 0x58]
0x181152391: 498bcf mov rcx, r15
0x181152394: 4c896c2420 mov qword ptr [rsp + 0x20], r13
0x181152399: e8c27a2201 call 0x182379e60 ; Torappu.Blackboard.GetFpOrDefault
0x18115239e: 48894768 mov qword ptr [rdi + 0x68], rax
0x1811523a2: 488b0d0fe9b307 mov rcx, qword ptr [rip + 0x7b3e90f]
0x1811523a9: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x1811523b0: 7505 jne 0x1811523b7
0x1811523b2: e8494335ff call 0x1804a6700
0x1811523b7: 4533c0 xor r8d, r8d
0x1811523ba: 33d2 xor edx, edx
0x1811523bc: 498bcc mov rcx, r12
0x1811523bf: e8cc53d805 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x1811523c4: 84c0 test al, al
0x1811523c6: 0f854d050000 jne 0x181152919
0x1811523cc: 488b0de5e8b307 mov rcx, qword ptr [rip + 0x7b3e8e5]
0x1811523d3: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x1811523da: 7505 jne 0x1811523e1
0x1811523dc: e81f4335ff call 0x1804a6700
0x1811523e1: 4533c0 xor r8d, r8d
0x1811523e4: 33d2 xor edx, edx
0x1811523e6: 488bce mov rcx, rsi
0x1811523e9: e8a253d805 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x1811523ee: 84c0 test al, al
0x1811523f0: 7438 je 0x18115242a
0x1811523f2: 488b0d07bfbd07 mov rcx, qword ptr [rip + 0x7bdbf07]
0x1811523f9: 488b5f68 mov rbx, qword ptr [rdi + 0x68]
0x1811523fd: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x181152404: 7505 jne 0x18115240b
0x181152406: e8f54235ff call 0x1804a6700
0x18115240b: 33d2 xor edx, edx
0x18115240d: 33c9 xor ecx, ecx
0x18115240f: e80c9d9005 call 0x186a5c120 ; Torappu.FP.op_Implicit
0x181152414: 4533c0 xor r8d, r8d
0x181152417: 488bd0 mov rdx, rax
0x18115241a: 488bcb mov rcx, rbx
0x18115241d: e83e280e05 call 0x186234c60 ; Torappu.FP.op_LessThan, System.TimeSpan.op_LessThan, UnityEngine.Timeline.DiscreteTime.op_LessThan
0x181152422: 84c0 test al, al
0x181152424: 0f85ef040000 jne 0x181152919
0x18115242a: 44382d3f9afd07 cmp byte ptr [rip + 0x7fd9a3f], r13b
0x181152431: 7608 jbe 0x18115243b
0x181152433: 488b0f mov rcx, qword ptr [rdi]
0x181152436: e885ee30ff call 0x1804612c0
0x18115243b: 4c8b0f mov r9, qword ptr [rdi]
0x18115243e: 4c8bc6 mov r8, rsi
0x181152441: 498bd7 mov rdx, r15
0x181152444: 488bcf mov rcx, rdi
0x181152447: 498b81d0010000 mov rax, qword ptr [r9 + 0x1d0]
0x18115244e: 4d8b89d8010000 mov r9, qword ptr [r9 + 0x1d8]
0x181152455: ffd0 call rax
0x181152457: 488bd8 mov rbx, rax
0x18115245a: 44386f30 cmp byte ptr [rdi + 0x30], r13b
0x18115245e: 0f857b030000 jne 0x1811527df
0x181152464: 44386f53 cmp byte ptr [rdi + 0x53], r13b
0x181152468: 0f84a6000000 je 0x181152514
0x18115246e: 44386f54 cmp byte ptr [rdi + 0x54], r13b
0x181152472: 0f859c000000 jne 0x181152514
0x181152478: 4885f6 test rsi, rsi
0x18115247b: 0f8460070000 je 0x181152be1
0x181152481: 33d2 xor edx, edx
0x181152483: 488bce mov rcx, rsi
0x181152486: e855305fff call 0x1807454e0 ; Torappu.Battle.Entity.get_atk
0x18115248b: 8b4f34 mov ecx, dword ptr [rdi + 0x34]
0x18115248e: 4d8bc4 mov r8, r12
0x181152491: 448b4f18 mov r9d, dword ptr [rdi + 0x18]
0x181152495: 488bd0 mov rdx, rax
0x181152498: 4c896c2438 mov qword ptr [rsp + 0x38], r13
0x18115249d: 894c2430 mov dword ptr [rsp + 0x30], ecx
0x1811524a1: 8b4f2c mov ecx, dword ptr [rdi + 0x2c]
0x1811524a4: 48895c2428 mov qword ptr [rsp + 0x28], rbx
0x1811524a9: 894c2420 mov dword ptr [rsp + 0x20], ecx
0x1811524ad: 488d4d10 lea rcx, [rbp + 0x10]
0x1811524b1: e87aaaa1ff call 0x180b6cf30 ; Torappu.Battle.BattleUtil.CalculateDamageByAtkNoSource
0x1811524b6: 0f1000 movups xmm0, xmmword ptr [rax]
0x1811524b9: 0f29442460 movaps xmmword ptr [rsp + 0x60], xmm0
0x1811524be: 0f104810 movups xmm1, xmmword ptr [rax + 0x10]
0x1811524c2: 0f294c2470 movaps xmmword ptr [rsp + 0x70], xmm1
0x1811524c7: 0f104020 movups xmm0, xmmword ptr [rax + 0x20]
0x1811524cb: 0f294580 movaps xmmword ptr [rbp - 0x80], xmm0
0x1811524cf: 0f104830 movups xmm1, xmmword ptr [rax + 0x30]
0x1811524d3: 0f294d90 movaps xmmword ptr [rbp - 0x70], xmm1
0x1811524d7: 0f104040 movups xmm0, xmmword ptr [rax + 0x40]
0x1811524db: 0f2945a0 movaps xmmword ptr [rbp - 0x60], xmm0
0x1811524df: 0f104850 movups xmm1, xmmword ptr [rax + 0x50]
0x1811524e3: 0f294db0 movaps xmmword ptr [rbp - 0x50], xmm1
0x1811524e7: 0f104060 movups xmm0, xmmword ptr [rax + 0x60]
0x1811524eb: 0f2945c0 movaps xmmword ptr [rbp - 0x40], xmm0
0x1811524ef: 0f104870 movups xmm1, xmmword ptr [rax + 0x70]
0x1811524f3: 0f294dd0 movaps xmmword ptr [rbp - 0x30], xmm1
0x1811524f7: 0f108080000000 movups xmm0, xmmword ptr [rax + 0x80]
0x1811524fe: 0f2945e0 movaps xmmword ptr [rbp - 0x20], xmm0
0x181152502: f20f108890000000 movsd xmm1, qword ptr [rax + 0x90]
0x18115250a: f20f114df0 movsd qword ptr [rbp - 0x10], xmm1
0x18115250f: e9b0010000 jmp 0x1811526c4
0x181152514: 44386f38 cmp byte ptr [rdi + 0x38], r13b
0x181152518: 0f84c4000000 je 0x1811525e2
0x18115251e: 44386f60 cmp byte ptr [rdi + 0x60], r13b
0x181152522: 0f84ba000000 je 0x1811525e2
0x181152528: 488b0d89e7b307 mov rcx, qword ptr [rip + 0x7b3e789]
0x18115252f: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x181152536: 7505 jne 0x18115253d
0x181152538: e8c34135ff call 0x1804a6700
0x18115253d: 4533c0 xor r8d, r8d
0x181152540: 33d2 xor edx, edx
0x181152542: 488bce mov rcx, rsi
0x181152545: e8e653d805 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x18115254a: 84c0 test al, al
0x18115254c: 0f8490000000 je 0x1811525e2
0x181152552: 8b4734 mov eax, dword ptr [rdi + 0x34]
0x181152555: 488d4d10 lea rcx, [rbp + 0x10]
0x181152559: 488b5768 mov rdx, qword ptr [rdi + 0x68]
0x18115255d: 4d8bcc mov r9, r12
0x181152560: 4c896c2440 mov qword ptr [rsp + 0x40], r13
0x181152565: 4c8bc6 mov r8, rsi
0x181152568: 89442438 mov dword ptr [rsp + 0x38], eax
0x18115256c: 8b472c mov eax, dword ptr [rdi + 0x2c]
0x18115256f: 48895c2430 mov qword ptr [rsp + 0x30], rbx
0x181152574: 89442428 mov dword ptr [rsp + 0x28], eax
0x181152578: 8b4718 mov eax, dword ptr [rdi + 0x18]
0x18115257b: 89442420 mov dword ptr [rsp + 0x20], eax
0x18115257f: e8ecada1ff call 0x180b6d370 ; Torappu.Battle.BattleUtil.CalculateDamageByAtkWithSourceOnCalDmg
0x181152584: 0f1000 movups xmm0, xmmword ptr [rax]
0x181152587: 0f29442460 movaps xmmword ptr [rsp + 0x60], xmm0
0x18115258c: 0f104810 movups xmm1, xmmword ptr [rax + 0x10]
0x181152590: 0f294c2470 movaps xmmword ptr [rsp + 0x70], xmm1
0x181152595: 0f104020 movups xmm0, xmmword ptr [rax + 0x20]
0x181152599: 0f294580 movaps xmmword ptr [rbp - 0x80], xmm0
0x18115259d: 0f104830 movups xmm1, xmmword ptr [rax + 0x30]
0x1811525a1: 0f294d90 movaps xmmword ptr [rbp - 0x70], xmm1
0x1811525a5: 0f104040 movups xmm0, xmmword ptr [rax + 0x40]
0x1811525a9: 0f2945a0 movaps xmmword ptr [rbp - 0x60], xmm0
0x1811525ad: 0f104850 movups xmm1, xmmword ptr [rax + 0x50]
0x1811525b1: 0f294db0 movaps xmmword ptr [rbp - 0x50], xmm1
0x1811525b5: 0f104060 movups xmm0, xmmword ptr [rax + 0x60]
0x1811525b9: 0f2945c0 movaps xmmword ptr [rbp - 0x40], xmm0
0x1811525bd: 0f104870 movups xmm1, xmmword ptr [rax + 0x70]
0x1811525c1: 0f294dd0 movaps xmmword ptr [rbp - 0x30], xmm1
0x1811525c5: 0f108080000000 movups xmm0, xmmword ptr [rax + 0x80]
0x1811525cc: 0f2945e0 movaps xmmword ptr [rbp - 0x20], xmm0
0x1811525d0: f20f108890000000 movsd xmm1, qword ptr [rax + 0x90]
0x1811525d8: f20f114df0 movsd qword ptr [rbp - 0x10], xmm1
0x1811525dd: e9e2000000 jmp 0x1811526c4
0x1811525e2: 488b0dcfe6b307 mov rcx, qword ptr [rip + 0x7b3e6cf]
0x1811525e9: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x1811525f0: 7505 jne 0x1811525f7
0x1811525f2: e8094135ff call 0x1804a6700
0x1811525f7: 4533c0 xor r8d, r8d
0x1811525fa: 33d2 xor edx, edx
0x1811525fc: 488bce mov rcx, rsi
0x1811525ff: e88c51d805 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x181152604: 84c0 test al, al
0x181152606: 7533 jne 0x18115263b
0x181152608: 44386f38 cmp byte ptr [rdi + 0x38], r13b
0x18115260c: 752d jne 0x18115263b
0x18115260e: 8b4734 mov eax, dword ptr [rdi + 0x34]
0x181152611: 488d4d10 lea rcx, [rbp + 0x10]
0x181152615: 448b4f18 mov r9d, dword ptr [rdi + 0x18]
0x181152619: 4d8bc4 mov r8, r12
0x18115261c: 4c896c2438 mov qword ptr [rsp + 0x38], r13
0x181152621: 488bd6 mov rdx, rsi
0x181152624: 89442430 mov dword ptr [rsp + 0x30], eax
0x181152628: 8b472c mov eax, dword ptr [rdi + 0x2c]
0x18115262b: 48895c2428 mov qword ptr [rsp + 0x28], rbx
0x181152630: 89442420 mov dword ptr [rsp + 0x20], eax
0x181152634: e867afa1ff call 0x180b6d5a0 ; Torappu.Battle.BattleUtil.CalculateDamageBySource
0x181152639: eb2c jmp 0x181152667
0x18115263b: 8b4734 mov eax, dword ptr [rdi + 0x34]
0x18115263e: 488d4d10 lea rcx, [rbp + 0x10]
0x181152642: 448b4f18 mov r9d, dword ptr [rdi + 0x18]
0x181152646: 4d8bc4 mov r8, r12
0x181152649: 488b5768 mov rdx, qword ptr [rdi + 0x68]
0x18115264d: 4c896c2438 mov qword ptr [rsp + 0x38], r13
0x181152652: 89442430 mov dword ptr [rsp + 0x30], eax
0x181152656: 8b472c mov eax, dword ptr [rdi + 0x2c]
0x181152659: 48895c2428 mov qword ptr [rsp + 0x28], rbx
0x18115265e: 89442420 mov dword ptr [rsp + 0x20], eax
0x181152662: e8c9a8a1ff call 0x180b6cf30 ; Torappu.Battle.BattleUtil.CalculateDamageByAtkNoSource
0x181152667: f2440f108890000000 movsd xmm9, qword ptr [rax + 0x90]
0x181152670: 440f108080000000 movups xmm8, xmmword ptr [rax + 0x80]
0x181152678: 0f107870 movups xmm7, xmmword ptr [rax + 0x70]
0x18115267c: 0f107060 movups xmm6, xmmword ptr [rax + 0x60]
0x181152680: 0f106850 movups xmm5, xmmword ptr [rax + 0x50]
0x181152684: 0f106040 movups xmm4, xmmword ptr [rax + 0x40]
0x181152688: 0f105830 movups xmm3, xmmword ptr [rax + 0x30]
0x18115268c: 0f105020 movups xmm2, xmmword ptr [rax + 0x20]
0x181152690: 0f104810 movups xmm1, xmmword ptr [rax + 0x10]
0x181152694: 0f1000 movups xmm0, xmmword ptr [rax]
0x181152697: 0f29442460 movaps xmmword ptr [rsp + 0x60], xmm0
0x18115269c: 0f294c2470 movaps xmmword ptr [rsp + 0x70], xmm1
0x1811526a1: 0f295580 movaps xmmword ptr [rbp - 0x80], xmm2
0x1811526a5: 0f295d90 movaps xmmword ptr [rbp - 0x70], xmm3
0x1811526a9: 0f2965a0 movaps xmmword ptr [rbp - 0x60], xmm4
0x1811526ad: 0f296db0 movaps xmmword ptr [rbp - 0x50], xmm5
0x1811526b1: 0f2975c0 movaps xmmword ptr [rbp - 0x40], xmm6
0x1811526b5: 0f297dd0 movaps xmmword ptr [rbp - 0x30], xmm7
0x1811526b9: 440f2945e0 movaps xmmword ptr [rbp - 0x20], xmm8
0x1811526be: f2440f114df0 movsd qword ptr [rbp - 0x10], xmm9
0x1811526c4: 488b0d7d55af07 mov rcx, qword ptr [rip + 0x7af557d]
0x1811526cb: 0fb64739 movzx eax, byte ptr [rdi + 0x39]
0x1811526cf: 8b5f3c mov ebx, dword ptr [rdi + 0x3c]
0x1811526d2: 884598 mov byte ptr [rbp - 0x68], al
0x1811526d5: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x1811526dc: 7505 jne 0x1811526e3
0x1811526de: e81d4035ff call 0x1804a6700
0x1811526e3: 4533c9 xor r9d, r9d
0x1811526e6: 488d4c2460 lea rcx, [rsp + 0x60]
0x1811526eb: 41b001 mov r8b, 1
0x1811526ee: 8bd3 mov edx, ebx
0x1811526f0: e80b1380ff call 0x180953a00 ; Torappu.Battle.Modifier.SetIgnoreMissFlag
0x1811526f5: 8b5740 mov edx, dword ptr [rdi + 0x40]
0x1811526f8: 488d4c2460 lea rcx, [rsp + 0x60]
0x1811526fd: 4533c0 xor r8d, r8d
0x181152700: e8eb1180ff call 0x1809538f0 ; Torappu.Battle.Modifier.SetIgnoreCancelReasonMask
0x181152705: 488b5748 mov rdx, qword ptr [rdi + 0x48]
0x181152709: 488d4c2460 lea rcx, [rsp + 0x60]
0x18115270e: 4533c0 xor r8d, r8d
0x181152711: e89ae87fff call 0x180950fb0 ; Torappu.Battle.Modifier.AddCustomKey
0x181152716: 4533c9 xor r9d, r9d
0x181152719: 488d4c2460 lea rcx, [rsp + 0x60]
0x18115271e: 4533c0 xor r8d, r8d
0x181152721: 498bd7 mov rdx, r15
0x181152724: e837a4a1ff call 0x180b6cb60 ; Torappu.Battle.BattleUtil.AddCustomKeyFromBlackboard
0x181152729: 44386f52 cmp byte ptr [rdi + 0x52], r13b
0x18115272d: 7427 je 0x181152756
0x18115272f: 488b0d1255af07 mov rcx, qword ptr [rip + 0x7af5512]
0x181152736: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x18115273d: 7505 jne 0x181152744
0x18115273f: e8bc3f35ff call 0x1804a6700
0x181152744: ba07000000 mov edx, 7
0x181152749: 488d4c2460 lea rcx, [rsp + 0x60]
0x18115274e: 4533c0 xor r8d, r8d
0x181152751: e8da1480ff call 0x180953c30 ; Torappu.Battle.Modifier.SetSharedFlag
0x181152756: 44386f61 cmp byte ptr [rdi + 0x61], r13b
0x18115275a: 7429 je 0x181152785
0x18115275c: 488b0de554af07 mov rcx, qword ptr [rip + 0x7af54e5]
0x181152763: 0fb75f62 movzx ebx, word ptr [rdi + 0x62]
0x181152767: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x18115276e: 7505 jne 0x181152775
0x181152770: e88b3f35ff call 0x1804a6700
0x181152775: 4533c0 xor r8d, r8d
0x181152778: 488d4c2460 lea rcx, [rsp + 0x60]
0x18115277d: 0fb7d3 movzx edx, bx
0x181152780: e8ab1480ff call 0x180953c30 ; Torappu.Battle.Modifier.SetSharedFlag
0x181152785: 44386f53 cmp byte ptr [rdi + 0x53], r13b
0x181152789: 0f8467030000 je 0x181152af6
0x18115278f: 44386f54 cmp byte ptr [rdi + 0x54], r13b
0x181152793: 0f845d030000 je 0x181152af6
0x181152799: 4c8b05d88db007 mov r8, qword ptr [rip + 0x7b08dd8]
0x1811527a0: 488d4d00 lea rcx, [rbp]
0x1811527a4: 33d2 xor edx, edx
0x1811527a6: e825813304 call 0x18548a8d0
0x1811527ab: 488b0d9654af07 mov rcx, qword ptr [rip + 0x7af5496]
0x1811527b2: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x1811527b9: 7505 jne 0x1811527c0
0x1811527bb: e8403f35ff call 0x1804a6700
0x1811527c0: 0f284500 movaps xmm0, xmmword ptr [rbp]
0x1811527c4: 488d5500 lea rdx, [rbp]
0x1811527c8: 4533c0 xor r8d, r8d
0x1811527cb: 660f7f4500 movdqa xmmword ptr [rbp], xmm0
0x1811527d0: 488d4c2460 lea rcx, [rsp + 0x60]
0x1811527d5: e8c6ea7fff call 0x1809512a0 ; Torappu.Battle.Modifier.AssignSource
0x1811527da: e917030000 jmp 0x181152af6
0x1811527df: 488b0d1abbbd07 mov rcx, qword ptr [rip + 0x7bdbb1a]
0x1811527e6: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x1811527ed: 7505 jne 0x1811527f4
0x1811527ef: e80c3f35ff call 0x1804a6700
0x1811527f4: 33d2 xor edx, edx
0x1811527f6: 0f57c0 xorps xmm0, xmm0
0x1811527f9: e832999005 call 0x186a5c130 ; Torappu.FP.op_Implicit
0x1811527fe: 44382d9f20fa07 cmp byte ptr [rip + 0x7fa209f], r13b
0x181152805: 4889442450 mov qword ptr [rsp + 0x50], rax
0x18115280a: 7537 jne 0x181152843
0x18115280c: 488d0d2d9cbd07 lea rcx, [rip + 0x7bd9c2d]
0x181152813: e8a83c35ff call 0x1804a64c0
0x181152818: 488d0d19b6be07 lea rcx, [rip + 0x7beb619]
0x18115281f: e89c3c35ff call 0x1804a64c0
0x181152824: 488d0dd5babd07 lea rcx, [rip + 0x7bdbad5]
0x18115282b: e8903c35ff call 0x1804a64c0
0x181152830: 488d0d81e4b307 lea rcx, [rip + 0x7b3e481]
0x181152837: e8843c35ff call 0x1804a64c0
0x18115283c: c6056120fa0701 mov byte ptr [rip + 0x7fa2061], 1
0x181152843: 488b05f69bbd07 mov rax, qword ptr [rip + 0x7bd9bf6]
0x18115284a: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x181152851: 488b4928 mov rcx, qword ptr [rcx + 0x28]
0x181152855: 4885c9 test rcx, rcx
0x181152858: 0f8506010000 jne 0x181152964
0x18115285e: 488b15d3b5be07 mov rdx, qword ptr [rip + 0x7beb5d3]
0x181152865: 4885f6 test rsi, rsi
0x181152868: 7505 jne 0x18115286f
0x18115286a: 4d8bf5 mov r14, r13
0x18115286d: eb4a jmp 0x1811528b9
0x18115286f: 44382dfa95fd07 cmp byte ptr [rip + 0x7fd95fa], r13b
0x181152876: 4c8b06 mov r8, qword ptr [rsi]
0x181152879: 760c jbe 0x181152887
0x18115287b: 498bc8 mov rcx, r8
0x18115287e: e81de130ff call 0x1804609a0
0x181152883: 84c0 test al, al
0x181152885: eb2b jmp 0x1811528b2
0x181152887: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x18115288e: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x181152895: 7216 jb 0x1811528ad
0x181152897: 0fb6c8 movzx ecx, al
0x18115289a: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x1811528a1: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x1811528a6: b801000000 mov eax, 1
0x1811528ab: 7403 je 0x1811528b0
0x1811528ad: 418bc5 mov eax, r13d
0x1811528b0: 85c0 test eax, eax
0x1811528b2: 4d8bf5 mov r14, r13
0x1811528b5: 4c0f45f6 cmovne r14, rsi
0x1811528b9: 488b0df8e3b307 mov rcx, qword ptr [rip + 0x7b3e3f8]
0x1811528c0: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x1811528c7: 7505 jne 0x1811528ce
0x1811528c9: e8323e35ff call 0x1804a6700
0x1811528ce: 4533c0 xor r8d, r8d
0x1811528d1: 33d2 xor edx, edx
0x1811528d3: 498bce mov rcx, r14
0x1811528d6: e8b54ed805 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x1811528db: 84c0 test al, al
0x1811528dd: 751b jne 0x1811528fa
0x1811528df: 4d85f6 test r14, r14
0x1811528e2: 0f84f9020000 je 0x181152be1
0x1811528e8: 4533c0 xor r8d, r8d
0x1811528eb: 488d542450 lea rdx, [rsp + 0x50]
0x1811528f0: 498bce mov rcx, r14
0x1811528f3: e8f80897ff call 0x180ac31f0 ; Torappu.Battle.Character.TryGetAtkAsHostBased
0x1811528f8: eb7f jmp 0x181152979
0x1811528fa: 488b0dffb9bd07 mov rcx, qword ptr [rip + 0x7bdb9ff]
0x181152901: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x181152908: 7505 jne 0x18115290f
0x18115290a: e8f13d35ff call 0x1804a6700
0x18115290f: 33d2 xor edx, edx
0x181152911: 0f57c0 xorps xmm0, xmm0
0x181152914: e817989005 call 0x186a5c130 ; Torappu.FP.op_Implicit
0x181152919: 32c0 xor al, al
0x18115291b: 440f288424c0010000 movaps xmm8, xmmword ptr [rsp + 0x1c0]
0x181152924: 0f28bc24d0010000 movaps xmm7, xmmword ptr [rsp + 0x1d0]
0x18115292c: 0f28b424e0010000 movaps xmm6, xmmword ptr [rsp + 0x1e0]
0x181152934: 4c8bb42428020000 mov r14, qword ptr [rsp + 0x228]
0x18115293c: 440f288c24b0010000 movaps xmm9, xmmword ptr [rsp + 0x1b0]
0x181152945: 4c8ba42420020000 mov r12, qword ptr [rsp + 0x220]
; Continuation of Torappu.Battle.Action.Nodes/AdvancedApplyDamage.Execute #100290; VA=0x18115294d
0x18115294d: 488b9c2430020000 mov rbx, qword ptr [rsp + 0x230]
0x181152955: 4881c4f0010000 add rsp, 0x1f0
0x18115295c: 415f pop r15
0x18115295e: 415d pop r13
0x181152960: 5f pop rdi
0x181152961: 5e pop rsi
0x181152962: 5d pop rbp
0x181152963: c3 ret
; Continuation of Torappu.Battle.Action.Nodes/AdvancedApplyDamage.Execute #100290; VA=0x181152964
0x181152964: 4c8d4c2450 lea r9, [rsp + 0x50]
0x181152969: 4c896c2420 mov qword ptr [rsp + 0x20], r13
0x18115296e: 4c8bc6 mov r8, rsi
0x181152971: 488bd7 mov rdx, rdi
0x181152974: e8071df901 call 0x1830e4680 ; XLua.DelegateBridge.__Gen_Delegate_Imp1004
0x181152979: 84c0 test al, al
0x18115297b: 749c je 0x181152919
0x18115297d: 448b4f18 mov r9d, dword ptr [rdi + 0x18]
0x181152981: 8b472c mov eax, dword ptr [rdi + 0x2c]
0x181152984: 8b4f34 mov ecx, dword ptr [rdi + 0x34]
0x181152987: 488b542450 mov rdx, qword ptr [rsp + 0x50]
0x18115298c: 44386f31 cmp byte ptr [rdi + 0x31], r13b
0x181152990: 7428 je 0x1811529ba
0x181152992: 4c896c2440 mov qword ptr [rsp + 0x40], r13
0x181152997: 4c8bc6 mov r8, rsi
0x18115299a: 894c2438 mov dword ptr [rsp + 0x38], ecx
0x18115299e: 488d4d10 lea rcx, [rbp + 0x10]
0x1811529a2: 48895c2430 mov qword ptr [rsp + 0x30], rbx
0x1811529a7: 89442428 mov dword ptr [rsp + 0x28], eax
0x1811529ab: 44894c2420 mov dword ptr [rsp + 0x20], r9d
0x1811529b0: 4d8bcc mov r9, r12
0x1811529b3: e8b8a9a1ff call 0x180b6d370 ; Torappu.Battle.BattleUtil.CalculateDamageByAtkWithSourceOnCalDmg
0x1811529b8: eb1e jmp 0x1811529d8
0x1811529ba: 4c896c2438 mov qword ptr [rsp + 0x38], r13
0x1811529bf: 4d8bc4 mov r8, r12
0x1811529c2: 894c2430 mov dword ptr [rsp + 0x30], ecx
0x1811529c6: 488d4d10 lea rcx, [rbp + 0x10]
0x1811529ca: 48895c2428 mov qword ptr [rsp + 0x28], rbx
0x1811529cf: 89442420 mov dword ptr [rsp + 0x20], eax
0x1811529d3: e858a5a1ff call 0x180b6cf30 ; Torappu.Battle.BattleUtil.CalculateDamageByAtkNoSource
0x1811529d8: f2440f108890000000 movsd xmm9, qword ptr [rax + 0x90]
0x1811529e1: 440f108080000000 movups xmm8, xmmword ptr [rax + 0x80]
0x1811529e9: 0f107870 movups xmm7, xmmword ptr [rax + 0x70]
0x1811529ed: 0f107060 movups xmm6, xmmword ptr [rax + 0x60]
0x1811529f1: 0f106850 movups xmm5, xmmword ptr [rax + 0x50]
0x1811529f5: 0f106040 movups xmm4, xmmword ptr [rax + 0x40]
0x1811529f9: 0f105830 movups xmm3, xmmword ptr [rax + 0x30]
0x1811529fd: 0f105020 movups xmm2, xmmword ptr [rax + 0x20]
0x181152a01: 0f104810 movups xmm1, xmmword ptr [rax + 0x10]
0x181152a05: 0f1000 movups xmm0, xmmword ptr [rax]
0x181152a08: 488b0d3952af07 mov rcx, qword ptr [rip + 0x7af5239]
0x181152a0f: 0fb64739 movzx eax, byte ptr [rdi + 0x39]
0x181152a13: 8b5f3c mov ebx, dword ptr [rdi + 0x3c]
0x181152a16: 0f295d90 movaps xmmword ptr [rbp - 0x70], xmm3
0x181152a1a: 0f29442460 movaps xmmword ptr [rsp + 0x60], xmm0
0x181152a1f: 0f294c2470 movaps xmmword ptr [rsp + 0x70], xmm1
0x181152a24: 0f295580 movaps xmmword ptr [rbp - 0x80], xmm2
0x181152a28: 0f2965a0 movaps xmmword ptr [rbp - 0x60], xmm4
0x181152a2c: 0f296db0 movaps xmmword ptr [rbp - 0x50], xmm5
0x181152a30: 0f2975c0 movaps xmmword ptr [rbp - 0x40], xmm6
0x181152a34: 0f297dd0 movaps xmmword ptr [rbp - 0x30], xmm7
0x181152a38: 440f2945e0 movaps xmmword ptr [rbp - 0x20], xmm8
0x181152a3d: f2440f114df0 movsd qword ptr [rbp - 0x10], xmm9
0x181152a43: 884598 mov byte ptr [rbp - 0x68], al
0x181152a46: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x181152a4d: 7505 jne 0x181152a54
0x181152a4f: e8ac3c35ff call 0x1804a6700
0x181152a54: 4533c9 xor r9d, r9d
0x181152a57: 488d4c2460 lea rcx, [rsp + 0x60]
0x181152a5c: 41b001 mov r8b, 1
0x181152a5f: 8bd3 mov edx, ebx
0x181152a61: e89a0f80ff call 0x180953a00 ; Torappu.Battle.Modifier.SetIgnoreMissFlag
0x181152a66: 8b5740 mov edx, dword ptr [rdi + 0x40]
0x181152a69: 488d4c2460 lea rcx, [rsp + 0x60]
0x181152a6e: 4533c0 xor r8d, r8d
0x181152a71: e87a0e80ff call 0x1809538f0 ; Torappu.Battle.Modifier.SetIgnoreCancelReasonMask
0x181152a76: 488b5748 mov rdx, qword ptr [rdi + 0x48]
0x181152a7a: 488d4c2460 lea rcx, [rsp + 0x60]
0x181152a7f: 4533c0 xor r8d, r8d
0x181152a82: e829e57fff call 0x180950fb0 ; Torappu.Battle.Modifier.AddCustomKey
0x181152a87: 4533c9 xor r9d, r9d
0x181152a8a: 488d4c2460 lea rcx, [rsp + 0x60]
0x181152a8f: 4533c0 xor r8d, r8d
0x181152a92: 498bd7 mov rdx, r15
0x181152a95: e8c6a0a1ff call 0x180b6cb60 ; Torappu.Battle.BattleUtil.AddCustomKeyFromBlackboard
0x181152a9a: 44386f52 cmp byte ptr [rdi + 0x52], r13b
0x181152a9e: 7427 je 0x181152ac7
0x181152aa0: 488b0da151af07 mov rcx, qword ptr [rip + 0x7af51a1]
0x181152aa7: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x181152aae: 7505 jne 0x181152ab5
0x181152ab0: e84b3c35ff call 0x1804a6700
0x181152ab5: ba07000000 mov edx, 7
0x181152aba: 488d4c2460 lea rcx, [rsp + 0x60]
0x181152abf: 4533c0 xor r8d, r8d
0x181152ac2: e8691180ff call 0x180953c30 ; Torappu.Battle.Modifier.SetSharedFlag
0x181152ac7: 44386f61 cmp byte ptr [rdi + 0x61], r13b
0x181152acb: 7429 je 0x181152af6
0x181152acd: 488b0d7451af07 mov rcx, qword ptr [rip + 0x7af5174]
0x181152ad4: 0fb75f62 movzx ebx, word ptr [rdi + 0x62]
0x181152ad8: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x181152adf: 7505 jne 0x181152ae6
0x181152ae1: e81a3c35ff call 0x1804a6700
0x181152ae6: 4533c0 xor r8d, r8d
0x181152ae9: 488d4c2460 lea rcx, [rsp + 0x60]
0x181152aee: 0fb7d3 movzx edx, bx
0x181152af1: e83a1180ff call 0x180953c30 ; Torappu.Battle.Modifier.SetSharedFlag
0x181152af6: 4d85e4 test r12, r12
0x181152af9: 0f84e2000000 je 0x181152be1
0x181152aff: 4533c9 xor r9d, r9d
0x181152b02: 488d542460 lea rdx, [rsp + 0x60]
0x181152b07: 4533c0 xor r8d, r8d
0x181152b0a: 498bcc mov rcx, r12
0x181152b0d: e87e0a5eff call 0x180733590 ; Torappu.Battle.Entity.ApplyModifier
0x181152b12: 0fb6f0 movzx esi, al
0x181152b15: 44386f50 cmp byte ptr [rdi + 0x50], r13b
0x181152b19: 743d je 0x181152b58
0x181152b1b: 4d85ff test r15, r15
0x181152b1e: 7438 je 0x181152b58
0x181152b20: 488b0d89b9c207 mov rcx, qword ptr [rip + 0x7c2b989]
0x181152b27: 488b5da8 mov rbx, qword ptr [rbp - 0x58]
0x181152b2b: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x181152b32: 7505 jne 0x181152b39
0x181152b34: e8c73b35ff call 0x1804a6700
0x181152b39: 33d2 xor edx, edx
0x181152b3b: 488bcb mov rcx, rbx
0x181152b3e: e86da89005 call 0x186a5d3b0 ; Torappu.TSMath.Abs
0x181152b43: 488b152ef3c507 mov rdx, qword ptr [rip + 0x7c5f32e]
0x181152b4a: 4533c9 xor r9d, r9d
0x181152b4d: 4c8bc0 mov r8, rax
0x181152b50: 498bcf mov rcx, r15
0x181152b53: e8885e2201 call 0x1823789e0 ; Torappu.Blackboard.Assign
0x181152b58: 44386f51 cmp byte ptr [rdi + 0x51], r13b
0x181152b5c: 745d je 0x181152bbb
0x181152b5e: 4d85ff test r15, r15
0x181152b61: 7458 je 0x181152bbb
0x181152b63: 488b0dde50af07 mov rcx, qword ptr [rip + 0x7af50de]
0x181152b6a: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x181152b71: 7505 jne 0x181152b78
0x181152b73: e8883b35ff call 0x1804a6700
0x181152b78: 33d2 xor edx, edx
0x181152b7a: 488d4c2460 lea rcx, [rsp + 0x60]
0x181152b7f: e88c2080ff call 0x180954c10 ; Torappu.Battle.Modifier.get_finalDelta
0x181152b84: 488b0d25b9c207 mov rcx, qword ptr [rip + 0x7c2b925]
0x181152b8b: 488bd8 mov rbx, rax
0x181152b8e: 4439a9e0000000 cmp dword ptr [rcx + 0xe0], r13d
0x181152b95: 7505 jne 0x181152b9c
0x181152b97: e8643b35ff call 0x1804a6700
0x181152b9c: 33d2 xor edx, edx
0x181152b9e: 488bcb mov rcx, rbx
0x181152ba1: e80aa89005 call 0x186a5d3b0 ; Torappu.TSMath.Abs
0x181152ba6: 488b15cbf2c507 mov rdx, qword ptr [rip + 0x7c5f2cb]
0x181152bad: 4533c9 xor r9d, r9d
0x181152bb0: 4c8bc0 mov r8, rax
0x181152bb3: 498bcf mov rcx, r15
0x181152bb6: e8255e2201 call 0x1823789e0 ; Torappu.Blackboard.Assign
0x181152bbb: 400fb6c6 movzx eax, sil
0x181152bbf: e957fdffff jmp 0x18115291b
; Continuation of Torappu.Battle.Action.Nodes/AdvancedApplyDamage.Execute #100290; VA=0x181152bc4
0x181152bc4: 4c896c2428 mov qword ptr [rsp + 0x28], r13
0x181152bc9: 448bce mov r9d, esi
0x181152bcc: 4d8bc7 mov r8, r15
0x181152bcf: 48895c2420 mov qword ptr [rsp + 0x20], rbx
0x181152bd4: 488bd7 mov rdx, rdi
0x181152bd7: e8e4600802 call 0x1831d8cc0 ; XLua.DelegateBridge.__Gen_Delegate_Imp11621
0x181152bdc: e96cfdffff jmp 0x18115294d
; Continuation of Torappu.Battle.Action.Nodes/AdvancedApplyDamage.Execute #100290; VA=0x181152be1
0x181152be1: e88a3a35ff call 0x1804a6670
0x181152be6: cc int3
; Continuation of Torappu.Battle.Action.Nodes/AdvancedApplyDamage.Execute #100290; VA=0x181152be7
0x181152be7: cc int3
0x181152be8: cc int3
0x181152be9: cc int3
0x181152bea: cc int3
0x181152beb: cc int3
0x181152bec: cc int3
0x181152bed: cc int3
0x181152bee: cc int3
0x181152bef: cc int3
