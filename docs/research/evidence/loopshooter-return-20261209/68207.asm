; Torappu.Battle.Entity._OnOutputDamage metadata=68207 VA=0x180744000 token=0x6010a70
0x180744000: 48895c2408 mov qword ptr [rsp + 8], rbx
0x180744005: 57 push rdi
0x180744006: 4881ecc0000000 sub rsp, 0xc0
0x18074400d: 803dcaa29a0800 cmp byte ptr [rip + 0x89aa2ca], 0
0x180744014: 488bda mov rbx, rdx
0x180744017: 488bf9 mov rdi, rcx
0x18074401a: 751f jne 0x18074403b
0x18074401c: 488d0d15fe5c08 lea rcx, [rip + 0x85cfe15]
0x180744023: e89824d6ff call 0x1804a64c0
0x180744028: 488d0d193c5008 lea rcx, [rip + 0x8503c19]
0x18074402f: e88c24d6ff call 0x1804a64c0
0x180744034: c605a3a29a0801 mov byte ptr [rip + 0x89aa2a3], 1
0x18074403b: 488b05f6fd5c08 mov rax, qword ptr [rip + 0x85cfdf6]
0x180744042: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x180744049: 750f jne 0x18074405a
0x18074404b: 488bc8 mov rcx, rax
0x18074404e: e8ad26d6ff call 0x1804a6700
0x180744053: 488b05defd5c08 mov rax, qword ptr [rip + 0x85cfdde]
0x18074405a: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x180744061: 488b88a0090000 mov rcx, qword ptr [rax + 0x9a0]
0x180744068: 4885c9 test rcx, rcx
0x18074406b: 0f85c3000000 jne 0x180744134
0x180744071: 33d2 xor edx, edx
0x180744073: 488bcf mov rcx, rdi
0x180744076: e8351a0000 call 0x180745ab0 ; Torappu.Battle.Entity.get_buffContainer
0x18074407b: 4885c0 test rax, rax
0x18074407e: 0f84ce000000 je 0x180744152
0x180744084: 4533c0 xor r8d, r8d
0x180744087: 488bd3 mov rdx, rbx
0x18074408a: 488bc8 mov rcx, rax
0x18074408d: e84e2efaff call 0x1806e6ee0 ; Torappu.Battle.Buff/BuffContainer.OnOutputDamage
0x180744092: 0f1003 movups xmm0, xmmword ptr [rbx]
0x180744095: 488b0dac3b5008 mov rcx, qword ptr [rip + 0x8503bac]
0x18074409c: 488d542420 lea rdx, [rsp + 0x20]
0x1807440a1: 0f104b10 movups xmm1, xmmword ptr [rbx + 0x10]
0x1807440a5: 0f29442420 movaps xmmword ptr [rsp + 0x20], xmm0
0x1807440aa: 0f104320 movups xmm0, xmmword ptr [rbx + 0x20]
0x1807440ae: 0f294c2430 movaps xmmword ptr [rsp + 0x30], xmm1
0x1807440b3: 0f104b30 movups xmm1, xmmword ptr [rbx + 0x30]
0x1807440b7: 0f29442440 movaps xmmword ptr [rsp + 0x40], xmm0
0x1807440bc: 0f104340 movups xmm0, xmmword ptr [rbx + 0x40]
0x1807440c0: 0f294c2450 movaps xmmword ptr [rsp + 0x50], xmm1
0x1807440c5: 0f104b50 movups xmm1, xmmword ptr [rbx + 0x50]
0x1807440c9: 0f29442460 movaps xmmword ptr [rsp + 0x60], xmm0
0x1807440ce: 0f104360 movups xmm0, xmmword ptr [rbx + 0x60]
0x1807440d2: 0f294c2470 movaps xmmword ptr [rsp + 0x70], xmm1
0x1807440d7: 0f104b70 movups xmm1, xmmword ptr [rbx + 0x70]
0x1807440db: 0f29842480000000 movaps xmmword ptr [rsp + 0x80], xmm0
0x1807440e3: 0f108380000000 movups xmm0, xmmword ptr [rbx + 0x80]
0x1807440ea: 0f298c2490000000 movaps xmmword ptr [rsp + 0x90], xmm1
0x1807440f2: f20f108b90000000 movsd xmm1, qword ptr [rbx + 0x90]
0x1807440fa: 0f298424a0000000 movaps xmmword ptr [rsp + 0xa0], xmm0
0x180744102: f20f118c24b0000000 movsd qword ptr [rsp + 0xb0], xmm1
0x18074410b: e8701ed6ff call 0x1804a5f80
0x180744110: 4533c9 xor r9d, r9d
0x180744113: 4c8bc0 mov r8, rax
0x180744116: ba0e000000 mov edx, 0xe
0x18074411b: 488bcf mov rcx, rdi
0x18074411e: e84d1dffff call 0x180735e70 ; Torappu.Battle.Entity.EmitEvent
0x180744123: 488b9c24d0000000 mov rbx, qword ptr [rsp + 0xd0]
0x18074412b: 4881c4c0000000 add rsp, 0xc0
0x180744132: 5f pop rdi
0x180744133: c3 ret
0x180744134: 4533c9 xor r9d, r9d
0x180744137: 4c8bc3 mov r8, rbx
0x18074413a: 488bd7 mov rdx, rdi
0x18074413d: 488b9c24d0000000 mov rbx, qword ptr [rsp + 0xd0]
0x180744145: 4881c4c0000000 add rsp, 0xc0
0x18074414c: 5f pop rdi
0x18074414d: e9de2fca02 jmp 0x1833e7130 ; XLua.DelegateBridge.__Gen_Delegate_Imp2799
0x180744152: e81925d6ff call 0x1804a6670
0x180744157: cc int3
; Continuation of Torappu.Battle.Entity._OnOutputDamage #68207; VA=0x180744158
0x180744158: cc int3
0x180744159: cc int3
0x18074415a: cc int3
0x18074415b: cc int3
0x18074415c: cc int3
0x18074415d: cc int3
0x18074415e: cc int3
0x18074415f: cc int3
