; Torappu.Battle.Projectile._DealHitTraceTarget metadata=73430 VA=0x180970fc0 token=0x6011ed7
0x180970fc0: 4053 push rbx
0x180970fc2: 4883ec30 sub rsp, 0x30
0x180970fc6: 803d6ce4770800 cmp byte ptr [rip + 0x877e46c], 0
0x180970fcd: 488bd9 mov rbx, rcx
0x180970fd0: 751f jne 0x180970ff1
0x180970fd2: 488d0d27523608 lea rcx, [rip + 0x8365227]
0x180970fd9: e8e254b3ff call 0x1804a64c0
0x180970fde: 488d0d53463908 lea rcx, [rip + 0x8394653]
0x180970fe5: e8d654b3ff call 0x1804a64c0
0x180970fea: c60548e4770801 mov byte ptr [rip + 0x877e448], 1
0x180970ff1: 488b0540463908 mov rax, qword ptr [rip + 0x8394640]
0x180970ff8: 488b90b8000000 mov rdx, qword ptr [rax + 0xb8]
0x180970fff: 488b8ac8020000 mov rcx, qword ptr [rdx + 0x2c8]
0x180971006: 4885c9 test rcx, rcx
0x180971009: 7550 jne 0x18097105b
0x18097100b: 388baf000000 cmp byte ptr [rbx + 0xaf], cl
0x180971011: 7558 jne 0x18097106b
0x180971013: 0f108320010000 movups xmm0, xmmword ptr [rbx + 0x120]
0x18097101a: 488b15df513608 mov rdx, qword ptr [rip + 0x83651df]
0x180971021: 488d4c2420 lea rcx, [rsp + 0x20]
0x180971026: 0f29442420 movaps xmmword ptr [rsp + 0x20], xmm0
0x18097102b: e82096dd03 call 0x18474a650
0x180971030: 84c0 test al, al
0x180971032: 7437 je 0x18097106b
0x180971034: 33d2 xor edx, edx
0x180971036: c683af00000001 mov byte ptr [rbx + 0xaf], 1
0x18097103d: 488bcb mov rcx, rbx
0x180971040: e8ab220000 call 0x1809732f0 ; Torappu.Battle.Projectile.get_traceTarget
0x180971045: 4533c9 xor r9d, r9d
0x180971048: 41b001 mov r8b, 1
0x18097104b: 488bd0 mov rdx, rax
0x18097104e: 488bcb mov rcx, rbx
0x180971051: 4883c430 add rsp, 0x30
0x180971055: 5b pop rbx
0x180971056: e925afffff jmp 0x18096bf80 ; Torappu.Battle.Projectile.DealHitTarget
0x18097105b: 4533c0 xor r8d, r8d
0x18097105e: 488bd3 mov rdx, rbx
0x180971061: 4883c430 add rsp, 0x30
0x180971065: 5b pop rbx
0x180971066: e90565a702 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
0x18097106b: 4883c430 add rsp, 0x30
0x18097106f: 5b pop rbx
0x180971070: c3 ret
; Continuation of Torappu.Battle.Projectile._DealHitTraceTarget #73430; VA=0x180971071
0x180971071: cc int3
0x180971072: cc int3
0x180971073: cc int3
0x180971074: cc int3
0x180971075: cc int3
0x180971076: cc int3
0x180971077: cc int3
0x180971078: cc int3
0x180971079: cc int3
0x18097107a: cc int3
0x18097107b: cc int3
0x18097107c: cc int3
0x18097107d: cc int3
0x18097107e: cc int3
0x18097107f: cc int3
