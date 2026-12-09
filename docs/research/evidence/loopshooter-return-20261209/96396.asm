; Torappu.Battle.Abilities.BoomberangTrait.OnProjectileReached metadata=96396 VA=0x181013140 token=0x601788d
0x181013140: 4889742410 mov qword ptr [rsp + 0x10], rsi
0x181013145: 57 push rdi
0x181013146: 4883ec20 sub rsp, 0x20
0x18101314a: 803def070e0800 cmp byte ptr [rip + 0x80e07ef], 0
0x181013151: 488bfa mov rdi, rdx
0x181013154: 488bf1 mov rsi, rcx
0x181013157: 752b jne 0x181013184
0x181013159: 488d0d4030c807 lea rcx, [rip + 0x7c83040]
0x181013160: e85b3349ff call 0x1804a64c0
0x181013165: 488d0d4cdbc707 lea rcx, [rip + 0x7c7db4c]
0x18101316c: e84f3349ff call 0x1804a64c0
0x181013171: 488d0dc024cf07 lea rcx, [rip + 0x7cf24c0]
0x181013178: e8433349ff call 0x1804a64c0
0x18101317d: c605bc070e0801 mov byte ptr [rip + 0x80e07bc], 1
0x181013184: 488b051530c807 mov rax, qword ptr [rip + 0x7c83015]
0x18101318b: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x181013192: 488b4948 mov rcx, qword ptr [rcx + 0x48]
0x181013196: 4885c9 test rcx, rcx
0x181013199: 0f85b6000000 jne 0x181013255
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnProjectileReached #96396; VA=0x18101319f
0x18101319f: 48895c2430 mov qword ptr [rsp + 0x30], rbx
0x1810131a4: 488b158d24cf07 mov rdx, qword ptr [rip + 0x7cf248d]
0x1810131ab: 4885ff test rdi, rdi
0x1810131ae: 7504 jne 0x1810131b4
0x1810131b0: 33db xor ebx, ebx
0x1810131b2: eb4a jmp 0x1810131fe
0x1810131b4: 803db58c110800 cmp byte ptr [rip + 0x8118cb5], 0
0x1810131bb: 4c8b07 mov r8, qword ptr [rdi]
0x1810131be: 760e jbe 0x1810131ce
0x1810131c0: 498bc8 mov rcx, r8
0x1810131c3: e8d8d744ff call 0x1804609a0
0x1810131c8: 33db xor ebx, ebx
0x1810131ca: 84c0 test al, al
0x1810131cc: eb2c jmp 0x1810131fa
0x1810131ce: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x1810131d5: 33db xor ebx, ebx
0x1810131d7: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x1810131de: 7216 jb 0x1810131f6
0x1810131e0: 0fb6c8 movzx ecx, al
0x1810131e3: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x1810131ea: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x1810131ef: b801000000 mov eax, 1
0x1810131f4: 7402 je 0x1810131f8
0x1810131f6: 8bc3 mov eax, ebx
0x1810131f8: 85c0 test eax, eax
0x1810131fa: 480f45df cmovne rbx, rdi
0x1810131fe: 488b0db3dac707 mov rcx, qword ptr [rip + 0x7c7dab3]
0x181013205: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18101320c: 7505 jne 0x181013213
0x18101320e: e8ed3449ff call 0x1804a6700
0x181013213: 4533c0 xor r8d, r8d
0x181013216: 33d2 xor edx, edx
0x181013218: 488bcb mov rcx, rbx
0x18101321b: e87045ec05 call 0x186ed7790 ; UnityEngine.Object.op_Equality
0x181013220: 84c0 test al, al
0x181013222: 7521 jne 0x181013245
0x181013224: 4885db test rbx, rbx
0x181013227: 7444 je 0x18101326d
0x181013229: 33d2 xor edx, edx
0x18101322b: 488bcb mov rcx, rbx
0x18101322e: e84df695ff call 0x180972880 ; Torappu.Battle.Projectile.get_hasReached
0x181013233: 84c0 test al, al
0x181013235: 740e je 0x181013245
0x181013237: 4533c0 xor r8d, r8d
0x18101323a: 488bd3 mov rdx, rbx
0x18101323d: 488bce mov rcx, rsi
0x181013240: e89b000000 call 0x1810132e0 ; Torappu.Battle.Abilities.BoomberangTrait._OnProjectileComeBack
0x181013245: 488b5c2430 mov rbx, qword ptr [rsp + 0x30]
0x18101324a: 488b742438 mov rsi, qword ptr [rsp + 0x38]
0x18101324f: 4883c420 add rsp, 0x20
0x181013253: 5f pop rdi
0x181013254: c3 ret
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnProjectileReached #96396; VA=0x181013255
0x181013255: 4533c9 xor r9d, r9d
0x181013258: 4c8bc7 mov r8, rdi
0x18101325b: 488bd6 mov rdx, rsi
0x18101325e: 488b742438 mov rsi, qword ptr [rsp + 0x38]
0x181013263: 4883c420 add rsp, 0x20
0x181013267: 5f pop rdi
0x181013268: e9f36d3902 jmp 0x1833aa060 ; XLua.DelegateBridge.__Gen_Delegate_Imp23
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnProjectileReached #96396; VA=0x18101326d
0x18101326d: e8fe3349ff call 0x1804a6670
0x181013272: cc int3
; Continuation of Torappu.Battle.Abilities.BoomberangTrait.OnProjectileReached #96396; VA=0x181013273
0x181013273: cc int3
0x181013274: cc int3
0x181013275: cc int3
0x181013276: cc int3
0x181013277: cc int3
0x181013278: cc int3
0x181013279: cc int3
0x18101327a: cc int3
0x18101327b: cc int3
0x18101327c: cc int3
0x18101327d: cc int3
0x18101327e: cc int3
0x18101327f: cc int3
