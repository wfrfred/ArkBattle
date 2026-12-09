; Torappu.Battle.Buff._RunActionsCore metadata=66755 VA=0x1806cddb0 token=0x60104c4
0x1806cddb0: 48895c2410 mov qword ptr [rsp + 0x10], rbx
0x1806cddb5: 4889742418 mov qword ptr [rsp + 0x18], rsi
0x1806cddba: 48897c2420 mov qword ptr [rsp + 0x20], rdi
0x1806cddbf: 48894c2408 mov qword ptr [rsp + 8], rcx
0x1806cddc4: 4156 push r14
0x1806cddc6: 4881ec60030000 sub rsp, 0x360
0x1806cddcd: 410fb6d9 movzx ebx, r9b
0x1806cddd1: 458bf0 mov r14d, r8d
0x1806cddd4: 488bfa mov rdi, rdx
0x1806cddd7: 488bf1 mov rsi, rcx
0x1806cddda: 803d0800a20800 cmp byte ptr [rip + 0x8a20008], 0
0x1806cdde1: 751f jne 0x1806cde02
0x1806cdde3: 488d0de6b25d08 lea rcx, [rip + 0x85db2e6]
0x1806cddea: e8d186ddff call 0x1804a64c0
0x1806cddef: 488d0d92046c08 lea rcx, [rip + 0x86c0492]
0x1806cddf6: e8c586ddff call 0x1804a64c0
0x1806cddfb: c605e7ffa10801 mov byte ptr [rip + 0x8a1ffe7], 1
0x1806cde02: 33d2 xor edx, edx
0x1806cde04: 41b800010000 mov r8d, 0x100
0x1806cde0a: 488d4c2460 lea rcx, [rsp + 0x60]
0x1806cde0f: e8dce3e4ff call 0x18051c1f0
0x1806cde14: 33d2 xor edx, edx
0x1806cde16: 41b800010000 mov r8d, 0x100
0x1806cde1c: 488d8c2460010000 lea rcx, [rsp + 0x160]
0x1806cde24: e8c7e3e4ff call 0x18051c1f0
0x1806cde29: 488b05a0b25d08 mov rax, qword ptr [rip + 0x85db2a0]
0x1806cde30: 83b8e000000000 cmp dword ptr [rax + 0xe0], 0
0x1806cde37: 750f jne 0x1806cde48
0x1806cde39: 488bc8 mov rcx, rax
0x1806cde3c: e8bf88ddff call 0x1804a6700
0x1806cde41: 488b0588b25d08 mov rax, qword ptr [rip + 0x85db288]
0x1806cde48: 488b80b8000000 mov rax, qword ptr [rax + 0xb8]
0x1806cde4f: 488b9088060000 mov rdx, qword ptr [rax + 0x688]
0x1806cde56: 4885d2 test rdx, rdx
0x1806cde59: 0f85fa020000 jne 0x1806ce159
0x1806cde5f: 488bcf mov rcx, rdi
0x1806cde62: e8b91b0000 call 0x1806cfa20 ; Torappu.Battle.Buff.get_context
0x1806cde67: 4885c0 test rax, rax
0x1806cde6a: 0f84b5030000 je 0x1806ce225
0x1806cde70: 33d2 xor edx, edx
0x1806cde72: 488bc8 mov rcx, rax
0x1806cde75: e806b10300 call 0x180708f80 ; Torappu.Battle.Context.BeginChangeGard
0x1806cde7a: 4889442440 mov qword ptr [rsp + 0x40], rax
0x1806cde7f: 48c744244800000000 mov qword ptr [rsp + 0x48], 0
0x1806cde88: 488d442440 lea rax, [rsp + 0x40]
0x1806cde8d: 4889442450 mov qword ptr [rsp + 0x50], rax
0x1806cde92: 4533c0 xor r8d, r8d
0x1806cde95: 488bd7 mov rdx, rdi
0x1806cde98: 488d4c2440 lea rcx, [rsp + 0x40]
0x1806cde9d: e87e880300 call 0x180706720 ; Torappu.Battle.Context/ChangeGuard.set_buff
0x1806cdea2: 33d2 xor edx, edx
0x1806cdea4: 488bcf mov rcx, rdi
0x1806cdea7: e8142a0000 call 0x1806d08c0 ; Torappu.Battle.Buff.get_source
0x1806cdeac: 4533c0 xor r8d, r8d
0x1806cdeaf: 488bd0 mov rdx, rax
0x1806cdeb2: 488d4c2440 lea rcx, [rsp + 0x40]
0x1806cdeb7: e8c48b0300 call 0x180706a80 ; Torappu.Battle.Context/ChangeGuard.set_source
0x1806cdebc: 84db test bl, bl
0x1806cdebe: 741a je 0x1806cdeda
0x1806cdec0: 33d2 xor edx, edx
0x1806cdec2: 488bcf mov rcx, rdi
0x1806cdec5: e866250000 call 0x1806d0430 ; Torappu.Battle.Buff.get_owner
0x1806cdeca: 4533c0 xor r8d, r8d
0x1806cdecd: 488bd0 mov rdx, rax
0x1806cded0: 488d4c2440 lea rcx, [rsp + 0x40]
0x1806cded5: e8368c0300 call 0x180706b10 ; Torappu.Battle.Context/ChangeGuard.set_target
0x1806cdeda: 33d2 xor edx, edx
0x1806cdedc: 488bcf mov rcx, rdi
0x1806cdedf: e84c250000 call 0x1806d0430 ; Torappu.Battle.Buff.get_owner
0x1806cdee4: 488bd8 mov rbx, rax
0x1806cdee7: 4885c0 test rax, rax
0x1806cdeea: 0f8429030000 je 0x1806ce219
0x1806cdef0: 803d79dfa50800 cmp byte ptr [rip + 0x8a5df79], 0
0x1806cdef7: 7608 jbe 0x1806cdf01
0x1806cdef9: 488b08 mov rcx, qword ptr [rax]
0x1806cdefc: e8bf33d9ff call 0x1804612c0
0x1806cdf01: 488b13 mov rdx, qword ptr [rbx]
0x1806cdf04: 488b82c0030000 mov rax, qword ptr [rdx + 0x3c0]
0x1806cdf0b: 488b92c8030000 mov rdx, qword ptr [rdx + 0x3c8]
0x1806cdf12: 488bcb mov rcx, rbx
0x1806cdf15: ffd0 call rax
0x1806cdf17: 84c0 test al, al
0x1806cdf19: 744d je 0x1806cdf68
0x1806cdf1b: 33d2 xor edx, edx
0x1806cdf1d: 488bcf mov rcx, rdi
0x1806cdf20: e80b250000 call 0x1806d0430 ; Torappu.Battle.Buff.get_owner
0x1806cdf25: 488bd8 mov rbx, rax
0x1806cdf28: 4885c0 test rax, rax
0x1806cdf2b: 0f84d4020000 je 0x1806ce205
0x1806cdf31: 803d38dfa50800 cmp byte ptr [rip + 0x8a5df38], 0
0x1806cdf38: 7608 jbe 0x1806cdf42
0x1806cdf3a: 488b08 mov rcx, qword ptr [rax]
0x1806cdf3d: e87e33d9ff call 0x1804612c0
0x1806cdf42: 488b13 mov rdx, qword ptr [rbx]
0x1806cdf45: 488b8280040000 mov rax, qword ptr [rdx + 0x480]
0x1806cdf4c: 488b9288040000 mov rdx, qword ptr [rdx + 0x488]
0x1806cdf53: 488bcb mov rcx, rbx
0x1806cdf56: ffd0 call rax
0x1806cdf58: 4533c0 xor r8d, r8d
0x1806cdf5b: 488bd0 mov rdx, rax
0x1806cdf5e: 488d4c2440 lea rcx, [rsp + 0x40]
0x1806cdf63: e8388c0300 call 0x180706ba0 ; Torappu.Battle.Context/ChangeGuard.set_tile
0x1806cdf68: 488b8fb0000000 mov rcx, qword ptr [rdi + 0xb0]
0x1806cdf6f: 4885c9 test rcx, rcx
0x1806cdf72: 0f849c020000 je 0x1806ce214
0x1806cdf78: 4863842490030000 movsxd rax, dword ptr [rsp + 0x390]
0x1806cdf80: 3b4118 cmp eax, dword ptr [rcx + 0x18]
0x1806cdf83: 0f8376020000 jae 0x1806ce1ff
0x1806cdf89: 4c8b74c120 mov r14, qword ptr [rcx + rax*8 + 0x20]
0x1806cdf8e: 33d2 xor edx, edx
0x1806cdf90: 488bcf mov rcx, rdi
0x1806cdf93: e898240000 call 0x1806d0430 ; Torappu.Battle.Buff.get_owner
0x1806cdf98: 33d2 xor edx, edx
0x1806cdf9a: 488bcf mov rcx, rdi
0x1806cdf9d: e81e290000 call 0x1806d08c0 ; Torappu.Battle.Buff.get_source
0x1806cdfa2: 488b0ddf026c08 mov rcx, qword ptr [rip + 0x86c02df]
0x1806cdfa9: e80256fa04 call 0x1856735b0
0x1806cdfae: 4885c0 test rax, rax
0x1806cdfb1: 0f8458020000 je 0x1806ce20f
0x1806cdfb7: 33d2 xor edx, edx
0x1806cdfb9: 488bc8 mov rcx, rax
0x1806cdfbc: e8afa5faff call 0x180678570 ; Torappu.Battle.BattleController.get_context
0x1806cdfc1: 4885c0 test rax, rax
0x1806cdfc4: 0f8440020000 je 0x1806ce20a
0x1806cdfca: 4533c0 xor r8d, r8d
0x1806cdfcd: 488bd0 mov rdx, rax
0x1806cdfd0: 488d8c2460020000 lea rcx, [rsp + 0x260]
0x1806cdfd8: e853b10300 call 0x180709130 ; Torappu.Battle.Context.TakeSnapshot
0x1806cdfdd: 488d542460 lea rdx, [rsp + 0x60]
0x1806cdfe2: bb02000000 mov ebx, 2
0x1806cdfe7: 448bc3 mov r8d, ebx
0x1806cdfea: 660f1f440000 nop word ptr [rax + rax]
0x1806cdff0: 0f1000 movups xmm0, xmmword ptr [rax]
0x1806cdff3: 0f1102 movups xmmword ptr [rdx], xmm0
0x1806cdff6: 0f104810 movups xmm1, xmmword ptr [rax + 0x10]
0x1806cdffa: 0f114a10 movups xmmword ptr [rdx + 0x10], xmm1
0x1806cdffe: 0f104020 movups xmm0, xmmword ptr [rax + 0x20]
0x1806ce002: 0f114220 movups xmmword ptr [rdx + 0x20], xmm0
0x1806ce006: 0f104830 movups xmm1, xmmword ptr [rax + 0x30]
0x1806ce00a: 0f114a30 movups xmmword ptr [rdx + 0x30], xmm1
0x1806ce00e: 0f104040 movups xmm0, xmmword ptr [rax + 0x40]
0x1806ce012: 0f114240 movups xmmword ptr [rdx + 0x40], xmm0
0x1806ce016: 0f104850 movups xmm1, xmmword ptr [rax + 0x50]
0x1806ce01a: 0f114a50 movups xmmword ptr [rdx + 0x50], xmm1
0x1806ce01e: 0f104060 movups xmm0, xmmword ptr [rax + 0x60]
0x1806ce022: 0f114260 movups xmmword ptr [rdx + 0x60], xmm0
0x1806ce026: 488d9280000000 lea rdx, [rdx + 0x80]
0x1806ce02d: 0f104870 movups xmm1, xmmword ptr [rax + 0x70]
0x1806ce031: 0f114af0 movups xmmword ptr [rdx - 0x10], xmm1
0x1806ce035: 488d8080000000 lea rax, [rax + 0x80]
0x1806ce03c: 4983e801 sub r8, 1
0x1806ce040: 75ae jne 0x1806cdff0
0x1806ce042: 4c89442420 mov qword ptr [rsp + 0x20], r8
0x1806ce047: 4c8d4c2460 lea r9, [rsp + 0x60]
0x1806ce04c: 4c8b87b8000000 mov r8, qword ptr [rdi + 0xb8]
0x1806ce053: ba01000000 mov edx, 1
0x1806ce058: 498bce mov rcx, r14
0x1806ce05b: e8a0b7bc00 call 0x181299800 ; Torappu.Battle.Action.ActionUtil.RunActions
0x1806ce060: 488d842460010000 lea rax, [rsp + 0x160]
0x1806ce068: 488d4c2460 lea rcx, [rsp + 0x60]
0x1806ce06d: 488bd3 mov rdx, rbx
0x1806ce070: 0f1001 movups xmm0, xmmword ptr [rcx]
0x1806ce073: 0f1100 movups xmmword ptr [rax], xmm0
0x1806ce076: 0f104910 movups xmm1, xmmword ptr [rcx + 0x10]
0x1806ce07a: 0f114810 movups xmmword ptr [rax + 0x10], xmm1
0x1806ce07e: 0f104120 movups xmm0, xmmword ptr [rcx + 0x20]
0x1806ce082: 0f114020 movups xmmword ptr [rax + 0x20], xmm0
0x1806ce086: 0f104930 movups xmm1, xmmword ptr [rcx + 0x30]
0x1806ce08a: 0f114830 movups xmmword ptr [rax + 0x30], xmm1
0x1806ce08e: 0f104140 movups xmm0, xmmword ptr [rcx + 0x40]
0x1806ce092: 0f114040 movups xmmword ptr [rax + 0x40], xmm0
0x1806ce096: 0f104950 movups xmm1, xmmword ptr [rcx + 0x50]
0x1806ce09a: 0f114850 movups xmmword ptr [rax + 0x50], xmm1
0x1806ce09e: 0f104160 movups xmm0, xmmword ptr [rcx + 0x60]
0x1806ce0a2: 0f114060 movups xmmword ptr [rax + 0x60], xmm0
0x1806ce0a6: 488d8080000000 lea rax, [rax + 0x80]
0x1806ce0ad: 0f104970 movups xmm1, xmmword ptr [rcx + 0x70]
0x1806ce0b1: 0f1148f0 movups xmmword ptr [rax - 0x10], xmm1
0x1806ce0b5: 488d8980000000 lea rcx, [rcx + 0x80]
0x1806ce0bc: 4883ea01 sub rdx, 1
0x1806ce0c0: 75ae jne 0x1806ce070
0x1806ce0c2: 33d2 xor edx, edx
0x1806ce0c4: 488d4c2440 lea rcx, [rsp + 0x40]
0x1806ce0c9: e8627f0300 call 0x180706030 ; Torappu.Battle.Context/ChangeGuard.Dispose
0x1806ce0ce: eb27 jmp 0x1806ce0f7
0x1806ce0d0: 33d2 xor edx, edx
0x1806ce0d2: 488d4c2440 lea rcx, [rsp + 0x40]
0x1806ce0d7: e8547f0300 call 0x180706030 ; Torappu.Battle.Context/ChangeGuard.Dispose
0x1806ce0dc: 488b4c2448 mov rcx, qword ptr [rsp + 0x48]
0x1806ce0e1: 4885c9 test rcx, rcx
0x1806ce0e4: 0f8535010000 jne 0x1806ce21f
0x1806ce0ea: bb02000000 mov ebx, 2
0x1806ce0ef: 488bb42470030000 mov rsi, qword ptr [rsp + 0x370]
0x1806ce0f7: 488bc6 mov rax, rsi
0x1806ce0fa: 488d8c2460010000 lea rcx, [rsp + 0x160]
0x1806ce102: 0f1001 movups xmm0, xmmword ptr [rcx]
0x1806ce105: 0f1100 movups xmmword ptr [rax], xmm0
0x1806ce108: 0f104910 movups xmm1, xmmword ptr [rcx + 0x10]
0x1806ce10c: 0f114810 movups xmmword ptr [rax + 0x10], xmm1
0x1806ce110: 0f104120 movups xmm0, xmmword ptr [rcx + 0x20]
0x1806ce114: 0f114020 movups xmmword ptr [rax + 0x20], xmm0
0x1806ce118: 0f104930 movups xmm1, xmmword ptr [rcx + 0x30]
0x1806ce11c: 0f114830 movups xmmword ptr [rax + 0x30], xmm1
0x1806ce120: 0f104140 movups xmm0, xmmword ptr [rcx + 0x40]
0x1806ce124: 0f114040 movups xmmword ptr [rax + 0x40], xmm0
0x1806ce128: 0f104950 movups xmm1, xmmword ptr [rcx + 0x50]
0x1806ce12c: 0f114850 movups xmmword ptr [rax + 0x50], xmm1
0x1806ce130: 0f104160 movups xmm0, xmmword ptr [rcx + 0x60]
0x1806ce134: 0f114060 movups xmmword ptr [rax + 0x60], xmm0
0x1806ce138: 488d8080000000 lea rax, [rax + 0x80]
0x1806ce13f: 0f104970 movups xmm1, xmmword ptr [rcx + 0x70]
0x1806ce143: 0f1148f0 movups xmmword ptr [rax - 0x10], xmm1
0x1806ce147: 488d8980000000 lea rcx, [rcx + 0x80]
0x1806ce14e: 4883eb01 sub rbx, 1
0x1806ce152: 75ae jne 0x1806ce102
0x1806ce154: e989000000 jmp 0x1806ce1e2
0x1806ce159: 48c744243000000000 mov qword ptr [rsp + 0x30], 0
0x1806ce162: 8b842490030000 mov eax, dword ptr [rsp + 0x390]
0x1806ce169: 89442428 mov dword ptr [rsp + 0x28], eax
0x1806ce16d: 885c2420 mov byte ptr [rsp + 0x20], bl
0x1806ce171: 458bce mov r9d, r14d
0x1806ce174: 4c8bc7 mov r8, rdi
0x1806ce177: 488d8c2460020000 lea rcx, [rsp + 0x260]
0x1806ce17f: e8ac3ad402 call 0x183411c30 ; XLua.DelegateBridge.__Gen_Delegate_Imp3064
0x1806ce184: 488bce mov rcx, rsi
0x1806ce187: bb02000000 mov ebx, 2
0x1806ce18c: 0f1f4000 nop dword ptr [rax]
0x1806ce190: 0f1000 movups xmm0, xmmword ptr [rax]
0x1806ce193: 0f1101 movups xmmword ptr [rcx], xmm0
0x1806ce196: 0f104810 movups xmm1, xmmword ptr [rax + 0x10]
0x1806ce19a: 0f114910 movups xmmword ptr [rcx + 0x10], xmm1
0x1806ce19e: 0f104020 movups xmm0, xmmword ptr [rax + 0x20]
0x1806ce1a2: 0f114120 movups xmmword ptr [rcx + 0x20], xmm0
0x1806ce1a6: 0f104830 movups xmm1, xmmword ptr [rax + 0x30]
0x1806ce1aa: 0f114930 movups xmmword ptr [rcx + 0x30], xmm1
0x1806ce1ae: 0f104040 movups xmm0, xmmword ptr [rax + 0x40]
0x1806ce1b2: 0f114140 movups xmmword ptr [rcx + 0x40], xmm0
0x1806ce1b6: 0f104850 movups xmm1, xmmword ptr [rax + 0x50]
0x1806ce1ba: 0f114950 movups xmmword ptr [rcx + 0x50], xmm1
0x1806ce1be: 0f104060 movups xmm0, xmmword ptr [rax + 0x60]
0x1806ce1c2: 0f114160 movups xmmword ptr [rcx + 0x60], xmm0
0x1806ce1c6: 488d8980000000 lea rcx, [rcx + 0x80]
0x1806ce1cd: 0f104870 movups xmm1, xmmword ptr [rax + 0x70]
0x1806ce1d1: 0f1149f0 movups xmmword ptr [rcx - 0x10], xmm1
0x1806ce1d5: 488d8080000000 lea rax, [rax + 0x80]
0x1806ce1dc: 4883eb01 sub rbx, 1
0x1806ce1e0: 75ae jne 0x1806ce190
0x1806ce1e2: 488bc6 mov rax, rsi
0x1806ce1e5: 4c8d9c2460030000 lea r11, [rsp + 0x360]
0x1806ce1ed: 498b5b18 mov rbx, qword ptr [r11 + 0x18]
0x1806ce1f1: 498b7320 mov rsi, qword ptr [r11 + 0x20]
0x1806ce1f5: 498b7b28 mov rdi, qword ptr [r11 + 0x28]
0x1806ce1f9: 498be3 mov rsp, r11
0x1806ce1fc: 415e pop r14
0x1806ce1fe: c3 ret
0x1806ce1ff: e85c84ddff call 0x1804a6660
0x1806ce204: 90 nop
0x1806ce205: e86684ddff call 0x1804a6670
0x1806ce20a: e86184ddff call 0x1804a6670
0x1806ce20f: e85c84ddff call 0x1804a6670
0x1806ce214: e85784ddff call 0x1804a6670
0x1806ce219: e85284ddff call 0x1804a6670
0x1806ce21e: 90 nop
0x1806ce21f: e8ecf0dbff call 0x18048d310
0x1806ce224: cc int3
0x1806ce225: e84684ddff call 0x1804a6670
0x1806ce22a: cc int3
; Continuation of Torappu.Battle.Buff._RunActionsCore #66755; VA=0x1806ce22b
0x1806ce22b: cc int3
0x1806ce22c: cc int3
0x1806ce22d: cc int3
0x1806ce22e: cc int3
0x1806ce22f: cc int3
