; Torappu.Battle.Projectiles.BounceHitBehaviour.Init metadata=88997 VA=0x180ded540 token=0x6015ba6
0x180ded540: 48895c2420 mov qword ptr [rsp + 0x20], rbx
0x180ded545: 55 push rbp
0x180ded546: 57 push rdi
0x180ded547: 4156 push r14
0x180ded549: 4883ec40 sub rsp, 0x40
0x180ded54d: 803d654e300800 cmp byte ptr [rip + 0x8304e65], 0
0x180ded554: 4d8bf1 mov r14, r9
0x180ded557: 498bf8 mov rdi, r8
0x180ded55a: 488bea mov rbp, rdx
0x180ded55d: 488bd9 mov rbx, rcx
0x180ded560: 0f85af000000 jne 0x180ded615
0x180ded566: 488d0dd361eb07 lea rcx, [rip + 0x7eb61d3]
0x180ded56d: e84e8f6bff call 0x1804a64c0
0x180ded572: 488d0d5f66eb07 lea rcx, [rip + 0x7eb665f]
0x180ded579: e8428f6bff call 0x1804a64c0
0x180ded57e: 488d0dfbb9f607 lea rcx, [rip + 0x7f6b9fb]
0x180ded585: e8368f6bff call 0x1804a64c0
0x180ded58a: 488d0d6f0df407 lea rcx, [rip + 0x7f40d6f]
0x180ded591: e82a8f6bff call 0x1804a64c0
0x180ded596: 488d0d8345f707 lea rcx, [rip + 0x7f74583]
0x180ded59d: e81e8f6bff call 0x1804a64c0
0x180ded5a2: 488d0d9f02f507 lea rcx, [rip + 0x7f5029f]
0x180ded5a9: e8128f6bff call 0x1804a64c0
0x180ded5ae: 488d0d0337ea07 lea rcx, [rip + 0x7ea3703]
0x180ded5b5: e8068f6bff call 0x1804a64c0
0x180ded5ba: 488d0d1783ec07 lea rcx, [rip + 0x7ec8317]
0x180ded5c1: e8fa8e6bff call 0x1804a64c0
0x180ded5c6: 488d0dbbeae607 lea rcx, [rip + 0x7e6eabb]
0x180ded5cd: e8ee8e6bff call 0x1804a64c0
0x180ded5d2: 488d0dafc5f007 lea rcx, [rip + 0x7f0c5af]
0x180ded5d9: e8e28e6bff call 0x1804a64c0
0x180ded5de: 488d0d8bc6f507 lea rcx, [rip + 0x7f5c68b]
0x180ded5e5: e8d68e6bff call 0x1804a64c0
0x180ded5ea: 488d0d1f7bed07 lea rcx, [rip + 0x7ed7b1f]
0x180ded5f1: e8ca8e6bff call 0x1804a64c0
0x180ded5f6: 488d0d6b61ea07 lea rcx, [rip + 0x7ea616b]
0x180ded5fd: e8be8e6bff call 0x1804a64c0
0x180ded602: 488d0d771bf407 lea rcx, [rip + 0x7f41b77]
0x180ded609: e8b28e6bff call 0x1804a64c0
0x180ded60e: c605a44d300801 mov byte ptr [rip + 0x8304da4], 1
0x180ded615: 488b052461eb07 mov rax, qword ptr [rip + 0x7eb6124]
0x180ded61c: 4889742460 mov qword ptr [rsp + 0x60], rsi
0x180ded621: 488b88b8000000 mov rcx, qword ptr [rax + 0xb8]
0x180ded628: 488b4920 mov rcx, qword ptr [rcx + 0x20]
0x180ded62c: 33f6 xor esi, esi
0x180ded62e: 4885c9 test rcx, rcx
0x180ded631: 0f8569050000 jne 0x180dedba0
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour.Init #88997; VA=0x180ded637
0x180ded637: 4c896c2468 mov qword ptr [rsp + 0x68], r13
0x180ded63c: 4d8bce mov r9, r14
0x180ded63f: 4c8bc7 mov r8, rdi
0x180ded642: 4c897c2470 mov qword ptr [rsp + 0x70], r15
0x180ded647: 488bd5 mov rdx, rbp
0x180ded64a: 4889742420 mov qword ptr [rsp + 0x20], rsi
0x180ded64f: 488bcb mov rcx, rbx
0x180ded652: e8491a0300 call 0x180e1f0a0 ; Torappu.Battle.Projectiles.SelectorHitBehaviour.Init
0x180ded657: 488b8b20010000 mov rcx, qword ptr [rbx + 0x120]
0x180ded65e: 4885c9 test rcx, rcx
0x180ded661: 0f8459050000 je 0x180dedbc0
0x180ded667: 448b4118 mov r8d, dword ptr [rcx + 0x18]
0x180ded66b: ff411c inc dword ptr [rcx + 0x1c]
0x180ded66e: 897118 mov dword ptr [rcx + 0x18], esi
0x180ded671: 4585c0 test r8d, r8d
0x180ded674: 7e0e jle 0x180ded684
0x180ded676: 488b4910 mov rcx, qword ptr [rcx + 0x10]
0x180ded67a: 4533c9 xor r9d, r9d
0x180ded67d: 33d2 xor edx, edx
0x180ded67f: e88c7d4505 call 0x186245410 ; System.Array.Clear
0x180ded684: 488b8b30010000 mov rcx, qword ptr [rbx + 0x130]
0x180ded68b: 4885c9 test rcx, rcx
0x180ded68e: 0f842c050000 je 0x180dedbc0
0x180ded694: 448b4118 mov r8d, dword ptr [rcx + 0x18]
0x180ded698: ff411c inc dword ptr [rcx + 0x1c]
0x180ded69b: 897118 mov dword ptr [rcx + 0x18], esi
0x180ded69e: 4585c0 test r8d, r8d
0x180ded6a1: 7e0e jle 0x180ded6b1
0x180ded6a3: 488b4910 mov rcx, qword ptr [rcx + 0x10]
0x180ded6a7: 4533c9 xor r9d, r9d
0x180ded6aa: 33d2 xor edx, edx
0x180ded6ac: e85f7d4505 call 0x186245410 ; System.Array.Clear
0x180ded6b1: 488b05480cf407 mov rax, qword ptr [rip + 0x7f40c48]
0x180ded6b8: 39b0e0000000 cmp dword ptr [rax + 0xe0], esi
0x180ded6be: 750f jne 0x180ded6cf
0x180ded6c0: 488bc8 mov rcx, rax
0x180ded6c3: e838906bff call 0x1804a6700
0x180ded6c8: 488b05310cf407 mov rax, qword ptr [rip + 0x7f40c31]
0x180ded6cf: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x180ded6d6: 488b4820 mov rcx, qword ptr [rax + 0x20]
0x180ded6da: 48898b40010000 mov qword ptr [rbx + 0x140], rcx
0x180ded6e1: 4088b310010000 mov byte ptr [rbx + 0x110], sil
0x180ded6e8: 4088b350010000 mov byte ptr [rbx + 0x150], sil
0x180ded6ef: 4038b308010000 cmp byte ptr [rbx + 0x108], sil
0x180ded6f6: 7440 je 0x180ded738
0x180ded6f8: 4d85f6 test r14, r14
0x180ded6fb: 0f84bf040000 je 0x180dedbc0
0x180ded701: 33d2 xor edx, edx
0x180ded703: 498bce mov rcx, r14
0x180ded706: e8354eb8ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180ded70b: 4885c0 test rax, rax
0x180ded70e: 7428 je 0x180ded738
0x180ded710: 33d2 xor edx, edx
0x180ded712: 498bce mov rcx, r14
0x180ded715: e8264eb8ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180ded71a: 4885c0 test rax, rax
0x180ded71d: 0f849d040000 je 0x180dedbc0
0x180ded723: 488b153e60ea07 mov rdx, qword ptr [rip + 0x7ea603e]
0x180ded72a: 4533c9 xor r9d, r9d
0x180ded72d: 0f57d2 xorps xmm2, xmm2
0x180ded730: 488bc8 mov rcx, rax
0x180ded733: e8c8b85801 call 0x182379000 ; Torappu.Blackboard.Assign
0x180ded738: 4038b3e0000000 cmp byte ptr [rbx + 0xe0], sil
0x180ded73f: 741c je 0x180ded75d
0x180ded741: 488b8b58010000 mov rcx, qword ptr [rbx + 0x158]
0x180ded748: 4885c9 test rcx, rcx
0x180ded74b: 0f846f040000 je 0x180dedbc0
0x180ded751: 488b1528b8f607 mov rdx, qword ptr [rip + 0x7f6b828]
0x180ded758: e8331ecd04 call 0x185abf590
0x180ded75d: 488b0d5435ea07 mov rcx, qword ptr [rip + 0x7ea3554]
0x180ded764: 488bbbc8000000 mov rdi, qword ptr [rbx + 0xc8]
0x180ded76b: 39b1e0000000 cmp dword ptr [rcx + 0xe0], esi
0x180ded771: 7505 jne 0x180ded778
0x180ded773: e8888f6bff call 0x1804a6700
0x180ded778: 4533c0 xor r8d, r8d
0x180ded77b: 33d2 xor edx, edx
0x180ded77d: 488bcf mov rcx, rdi
0x180ded780: e8aba10e06 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180ded785: 84c0 test al, al
0x180ded787: 0f84b1000000 je 0x180ded83e
0x180ded78d: 488bbbc8000000 mov rdi, qword ptr [rbx + 0xc8]
0x180ded794: 4d85f6 test r14, r14
0x180ded797: 0f8423040000 je 0x180dedbc0
0x180ded79d: 33d2 xor edx, edx
0x180ded79f: 498bce mov rcx, r14
0x180ded7a2: e8994db8ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180ded7a7: 488be8 mov rbp, rax
0x180ded7aa: 4885ff test rdi, rdi
0x180ded7ad: 0f840d040000 je 0x180dedbc0
0x180ded7b3: 403835b6e63308 cmp byte ptr [rip + 0x833e6b6], sil
0x180ded7ba: 7608 jbe 0x180ded7c4
0x180ded7bc: 488b0f mov rcx, qword ptr [rdi]
0x180ded7bf: e8fc3a67ff call 0x1804612c0
0x180ded7c4: 4c8b07 mov r8, qword ptr [rdi]
0x180ded7c7: 488bd5 mov rdx, rbp
0x180ded7ca: 488bcf mov rcx, rdi
0x180ded7cd: 4d8b88a0020000 mov r9, qword ptr [r8 + 0x2a0]
0x180ded7d4: 4d8b80a8020000 mov r8, qword ptr [r8 + 0x2a8]
0x180ded7db: 41ffd1 call r9
0x180ded7de: 488bbbc8000000 mov rdi, qword ptr [rbx + 0xc8]
0x180ded7e5: 33d2 xor edx, edx
0x180ded7e7: 488bcb mov rcx, rbx
0x180ded7ea: e8c1cab7ff call 0x18096a2b0 ; Torappu.Battle.Projectile/Behaviour.get_source
0x180ded7ef: 33d2 xor edx, edx
0x180ded7f1: 498bce mov rcx, r14
0x180ded7f4: 488be8 mov rbp, rax
0x180ded7f7: e8144bb8ff call 0x180972310 ; Torappu.Battle.Projectile.get_ability
0x180ded7fc: 4c8bf8 mov r15, rax
0x180ded7ff: 4885ff test rdi, rdi
0x180ded802: 0f84b8030000 je 0x180dedbc0
0x180ded808: 40383561e63308 cmp byte ptr [rip + 0x833e661], sil
0x180ded80f: 7608 jbe 0x180ded819
0x180ded811: 488b0f mov rcx, qword ptr [rdi]
0x180ded814: e8a73a67ff call 0x1804612c0
0x180ded819: 488b17 mov rdx, qword ptr [rdi]
0x180ded81c: 4533c9 xor r9d, r9d
0x180ded81f: 4d8bc7 mov r8, r15
0x180ded822: 488bcf mov rcx, rdi
0x180ded825: 4c8b9200020000 mov r10, qword ptr [rdx + 0x200]
0x180ded82c: 488b9208020000 mov rdx, qword ptr [rdx + 0x208]
0x180ded833: 4889542420 mov qword ptr [rsp + 0x20], rdx
0x180ded838: 488bd5 mov rdx, rbp
0x180ded83b: 41ffd2 call r10
0x180ded83e: 488b0d7334ea07 mov rcx, qword ptr [rip + 0x7ea3473]
0x180ded845: 39b1e0000000 cmp dword ptr [rcx + 0xe0], esi
0x180ded84b: 7505 jne 0x180ded852
0x180ded84d: e8ae8e6bff call 0x1804a6700
0x180ded852: 4533c0 xor r8d, r8d
0x180ded855: 33d2 xor edx, edx
0x180ded857: 498bce mov rcx, r14
0x180ded85a: e8d1a00e06 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180ded85f: 4d85f6 test r14, r14
0x180ded862: 0f8458030000 je 0x180dedbc0
0x180ded868: 84c0 test al, al
0x180ded86a: 0f8404020000 je 0x180deda74
0x180ded870: 33d2 xor edx, edx
0x180ded872: 498bce mov rcx, r14
0x180ded875: e8c64cb8ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180ded87a: 4885c0 test rax, rax
0x180ded87d: 0f84f1010000 je 0x180deda74
0x180ded883: 4038b3b1000000 cmp byte ptr [rbx + 0xb1], sil
0x180ded88a: 7409 je 0x180ded895
0x180ded88c: 488b3d7d78ed07 mov rdi, qword ptr [rip + 0x7ed787d]
0x180ded893: eb20 jmp 0x180ded8b5
0x180ded895: 488b8bb8000000 mov rcx, qword ptr [rbx + 0xb8]
0x180ded89c: 33d2 xor edx, edx
0x180ded89e: e83d7d3205 call 0x1861155e0 ; System.String.IsNullOrEmpty
0x180ded8a3: 488b3dc6c3f507 mov rdi, qword ptr [rip + 0x7f5c3c6]
0x180ded8aa: 84c0 test al, al
0x180ded8ac: 7507 jne 0x180ded8b5
0x180ded8ae: 488bbbb8000000 mov rdi, qword ptr [rbx + 0xb8]
0x180ded8b5: 33d2 xor edx, edx
0x180ded8b7: 498bce mov rcx, r14
0x180ded8ba: e8814cb8ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180ded8bf: 4885c0 test rax, rax
0x180ded8c2: 0f84f8020000 je 0x180dedbc0
0x180ded8c8: 4533c9 xor r9d, r9d
0x180ded8cb: 4889742420 mov qword ptr [rsp + 0x20], rsi
0x180ded8d0: 4533c0 xor r8d, r8d
0x180ded8d3: 488bd7 mov rdx, rdi
0x180ded8d6: 488bc8 mov rcx, rax
0x180ded8d9: e8d2c65801 call 0x182379fb0 ; Torappu.Blackboard.GetIntOrDefault
0x180ded8de: 83e801 sub eax, 1
0x180ded8e1: 8bce mov ecx, esi
0x180ded8e3: 0f49c8 cmovns ecx, eax
0x180ded8e6: 33d2 xor edx, edx
0x180ded8e8: 898b0c010000 mov dword ptr [rbx + 0x10c], ecx
0x180ded8ee: 898b38010000 mov dword ptr [rbx + 0x138], ecx
0x180ded8f4: 498bce mov rcx, r14
0x180ded8f7: e8444cb8ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180ded8fc: 4c8b057d18f407 mov r8, qword ptr [rip + 0x7f4187d]
0x180ded903: 4533c9 xor r9d, r9d
0x180ded906: 488b157bc2f007 mov rdx, qword ptr [rip + 0x7f0c27b]
0x180ded90d: 488bf8 mov rdi, rax
0x180ded910: 488b0dc17fec07 mov rcx, qword ptr [rip + 0x7ec7fc1]
0x180ded917: e834633205 call 0x186113c50 ; System.String.Format
0x180ded91c: 4885ff test rdi, rdi
0x180ded91f: 0f849b020000 je 0x180dedbc0
0x180ded925: f30f1093ac000000 movss xmm2, dword ptr [rbx + 0xac]
0x180ded92d: 4533c9 xor r9d, r9d
0x180ded930: 488bd0 mov rdx, rax
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour.Init #88997; VA=0x180ded933
0x180ded933: 0f29742430 movaps xmmword ptr [rsp + 0x30], xmm6
0x180ded938: 488bcf mov rcx, rdi
0x180ded93b: 4889742420 mov qword ptr [rsp + 0x20], rsi
0x180ded940: e81bc35801 call 0x182379c60 ; Torappu.Blackboard.GetFloatOrDefault
0x180ded945: 660f6e8b0c010000 movd xmm1, dword ptr [rbx + 0x10c]
0x180ded94d: 33d2 xor edx, edx
0x180ded94f: 0f5bc9 cvtdq2ps xmm1, xmm1
0x180ded952: 498bce mov rcx, r14
0x180ded955: f30f118360010000 movss dword ptr [rbx + 0x160], xmm0
0x180ded95d: f30f59c8 mulss xmm1, xmm0
0x180ded961: f30f118b28010000 movss dword ptr [rbx + 0x128], xmm1
0x180ded969: e8d24bb8ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180ded96e: 4c8b0513e7e607 mov r8, qword ptr [rip + 0x7e6e713]
0x180ded975: 4533c9 xor r9d, r9d
0x180ded978: 488b1509c2f007 mov rdx, qword ptr [rip + 0x7f0c209]
0x180ded97f: 488bf8 mov rdi, rax
0x180ded982: 488b0d4f7fec07 mov rcx, qword ptr [rip + 0x7ec7f4f]
0x180ded989: e8c2623205 call 0x186113c50 ; System.String.Format
0x180ded98e: 488b0d6b09f407 mov rcx, qword ptr [rip + 0x7f4096b]
0x180ded995: 488be8 mov rbp, rax
0x180ded998: f30f10b3c0000000 movss xmm6, dword ptr [rbx + 0xc0]
0x180ded9a0: 39b1e0000000 cmp dword ptr [rcx + 0xe0], esi
0x180ded9a6: 7505 jne 0x180ded9ad
0x180ded9a8: e8538d6bff call 0x1804a6700
0x180ded9ad: 33d2 xor edx, edx
0x180ded9af: 0f28c6 movaps xmm0, xmm6
0x180ded9b2: e879e7c605 call 0x186a5c130 ; Torappu.FP.op_Implicit
0x180ded9b7: 0f28742430 movaps xmm6, xmmword ptr [rsp + 0x30]
0x180ded9bc: 4885ff test rdi, rdi
0x180ded9bf: 0f84fb010000 je 0x180dedbc0
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour.Init #88997; VA=0x180ded9c5
0x180ded9c5: 4533c9 xor r9d, r9d
0x180ded9c8: 4889742420 mov qword ptr [rsp + 0x20], rsi
0x180ded9cd: 4c8bc0 mov r8, rax
0x180ded9d0: 488bd5 mov rdx, rbp
0x180ded9d3: 488bcf mov rcx, rdi
0x180ded9d6: e885c45801 call 0x182379e60 ; Torappu.Blackboard.GetFpOrDefault
0x180ded9db: 488b8bf8000000 mov rcx, qword ptr [rbx + 0xf8]
0x180ded9e2: 33d2 xor edx, edx
0x180ded9e4: 48898340010000 mov qword ptr [rbx + 0x140], rax
0x180ded9eb: e8f07b3205 call 0x1861155e0 ; System.String.IsNullOrEmpty
0x180ded9f0: 84c0 test al, al
0x180ded9f2: 7422 je 0x180deda16
0x180ded9f4: 488b0d0509f407 mov rcx, qword ptr [rip + 0x7f40905]
0x180ded9fb: 39b1e0000000 cmp dword ptr [rcx + 0xe0], esi
0x180deda01: 7505 jne 0x180deda08
0x180deda03: e8f88c6bff call 0x1804a6700
0x180deda08: 33d2 xor edx, edx
0x180deda0a: b901000000 mov ecx, 1
0x180deda0f: e80ce7c605 call 0x186a5c120 ; Torappu.FP.op_Implicit
0x180deda14: eb57 jmp 0x180deda6d
0x180deda16: 33d2 xor edx, edx
0x180deda18: 498bce mov rcx, r14
0x180deda1b: e8204bb8ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180deda20: 4c8b05d908f407 mov r8, qword ptr [rip + 0x7f408d9]
0x180deda27: 488bf8 mov rdi, rax
0x180deda2a: 4139b0e0000000 cmp dword ptr [r8 + 0xe0], esi
0x180deda31: 750f jne 0x180deda42
0x180deda33: 498bc8 mov rcx, r8
0x180deda36: e8c58c6bff call 0x1804a6700
0x180deda3b: 4c8b05be08f407 mov r8, qword ptr [rip + 0x7f408be]
0x180deda42: 4d8b80b8000000 mov r8, qword ptr [r8 + 0xb8]
0x180deda49: 4885ff test rdi, rdi
0x180deda4c: 0f846e010000 je 0x180dedbc0
0x180deda52: 4d8b4020 mov r8, qword ptr [r8 + 0x20]
0x180deda56: 4533c9 xor r9d, r9d
0x180deda59: 488b1528e6e607 mov rdx, qword ptr [rip + 0x7e6e628]
0x180deda60: 488bcf mov rcx, rdi
0x180deda63: 4889742420 mov qword ptr [rsp + 0x20], rsi
0x180deda68: e8f3c35801 call 0x182379e60 ; Torappu.Blackboard.GetFpOrDefault
0x180deda6d: 48898348010000 mov qword ptr [rbx + 0x148], rax
0x180deda74: 33d2 xor edx, edx
0x180deda76: 498bce mov rcx, r14
0x180deda79: e8624ab8ff call 0x1809724e0 ; Torappu.Battle.Projectile.get_behaviours
0x180deda7e: 4c8be8 mov r13, rax
0x180deda81: 8bee mov ebp, esi
0x180deda83: 8bce mov ecx, esi
0x180deda85: 4885c0 test rax, rax
0x180deda88: 0f8432010000 je 0x180dedbc0
0x180deda8e: 488b154361eb07 mov rdx, qword ptr [rip + 0x7eb6143]
0x180deda95: 4c8d7820 lea r15, [rax + 0x20]
0x180deda99: 0f1f8000000000 nop dword ptr [rax]
0x180dedaa0: 413b4d18 cmp ecx, dword ptr [r13 + 0x18]
0x180dedaa4: 0f8d9e000000 jge 0x180dedb48
0x180dedaaa: 413b6d18 cmp ebp, dword ptr [r13 + 0x18]
0x180dedaae: 0f8306010000 jae 0x180dedbba
0x180dedab4: 498b3f mov rdi, qword ptr [r15]
0x180dedab7: 4885ff test rdi, rdi
0x180dedaba: 7455 je 0x180dedb11
0x180dedabc: 403835ade33308 cmp byte ptr [rip + 0x833e3ad], sil
0x180dedac3: 4c8b07 mov r8, qword ptr [rdi]
0x180dedac6: 7613 jbe 0x180dedadb
0x180dedac8: 498bc8 mov rcx, r8
0x180dedacb: e8d02e67ff call 0x1804609a0
0x180dedad0: 488b150161eb07 mov rdx, qword ptr [rip + 0x7eb6101]
0x180dedad7: 84c0 test al, al
0x180dedad9: eb2a jmp 0x180dedb05
0x180dedadb: 0fb68230010000 movzx eax, byte ptr [rdx + 0x130]
0x180dedae2: 41388030010000 cmp byte ptr [r8 + 0x130], al
0x180dedae9: 7216 jb 0x180dedb01
0x180dedaeb: 0fb6c8 movzx ecx, al
0x180dedaee: 498b80c8000000 mov rax, qword ptr [r8 + 0xc8]
0x180dedaf5: 483954c8f8 cmp qword ptr [rax + rcx*8 - 8], rdx
0x180dedafa: b801000000 mov eax, 1
0x180dedaff: 7402 je 0x180dedb03
0x180dedb01: 8bc6 mov eax, esi
0x180dedb03: 85c0 test eax, eax
0x180dedb05: 488bce mov rcx, rsi
0x180dedb08: 480f45cf cmovne rcx, rdi
0x180dedb0c: 4885c9 test rcx, rcx
0x180dedb0f: 750a jne 0x180dedb1b
0x180dedb11: ffc5 inc ebp
0x180dedb13: 4983c708 add r15, 8
0x180dedb17: 8bcd mov ecx, ebp
0x180dedb19: eb85 jmp 0x180dedaa0
0x180dedb1b: 488bcf mov rcx, rdi
0x180dedb1e: e87d7c21ff call 0x1800057a0
0x180dedb23: 48898318010000 mov qword ptr [rbx + 0x118], rax
0x180dedb2a: 488bcf mov rcx, rdi
0x180dedb2d: 488b15a460eb07 mov rdx, qword ptr [rip + 0x7eb60a4]
0x180dedb34: e8677c21ff call 0x1800057a0
0x180dedb39: 488bd0 mov rdx, rax
0x180dedb3c: 488d8b18010000 lea rcx, [rbx + 0x118]
0x180dedb43: e858846bff call 0x1804a5fa0
0x180dedb48: 488bbbd8000000 mov rdi, qword ptr [rbx + 0xd8]
0x180dedb4f: 4885ff test rdi, rdi
0x180dedb52: 742f je 0x180dedb83
0x180dedb54: 33d2 xor edx, edx
0x180dedb56: 498bce mov rcx, r14
0x180dedb59: e86254b8ff call 0x180972fc0 ; Torappu.Battle.Projectile.get_source
0x180dedb5e: 33d2 xor edx, edx
0x180dedb60: 498bce mov rcx, r14
0x180dedb63: 488bd8 mov rbx, rax
0x180dedb66: e8d549b8ff call 0x180972540 ; Torappu.Battle.Projectile.get_blackboard
0x180dedb6b: b904000000 mov ecx, 4
0x180dedb70: 4088742420 mov byte ptr [rsp + 0x20], sil
0x180dedb75: 4c8bc8 mov r9, rax
0x180dedb78: 4c8bc3 mov r8, rbx
0x180dedb7b: 488bd7 mov rdx, rdi
0x180dedb7e: e83d6722ff call 0x1800142c0
0x180dedb83: 4c8b6c2468 mov r13, qword ptr [rsp + 0x68]
0x180dedb88: 4c8b7c2470 mov r15, qword ptr [rsp + 0x70]
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour.Init #88997; VA=0x180dedb8d
0x180dedb8d: 488b742460 mov rsi, qword ptr [rsp + 0x60]
0x180dedb92: 488b5c2478 mov rbx, qword ptr [rsp + 0x78]
0x180dedb97: 4883c440 add rsp, 0x40
0x180dedb9b: 415e pop r14
0x180dedb9d: 5f pop rdi
0x180dedb9e: 5d pop rbp
0x180dedb9f: c3 ret
0x180dedba0: 4889742428 mov qword ptr [rsp + 0x28], rsi
0x180dedba5: 4c8bcf mov r9, rdi
0x180dedba8: 4c8bc5 mov r8, rbp
0x180dedbab: 4c89742420 mov qword ptr [rsp + 0x20], r14
0x180dedbb0: 488bd3 mov rdx, rbx
0x180dedbb3: e8a86d6a02 call 0x183494960 ; XLua.DelegateBridge.__Gen_Delegate_Imp38
0x180dedbb8: ebd3 jmp 0x180dedb8d
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour.Init #88997; VA=0x180dedbba
0x180dedbba: e8a18a6bff call 0x1804a6660
0x180dedbbf: cc int3
0x180dedbc0: e8ab8a6bff call 0x1804a6670
0x180dedbc5: cc int3
; Continuation of Torappu.Battle.Projectiles.BounceHitBehaviour.Init #88997; VA=0x180dedbc6
0x180dedbc6: cc int3
0x180dedbc7: cc int3
0x180dedbc8: cc int3
0x180dedbc9: cc int3
0x180dedbca: cc int3
0x180dedbcb: cc int3
0x180dedbcc: cc int3
0x180dedbcd: cc int3
0x180dedbce: cc int3
0x180dedbcf: cc int3
