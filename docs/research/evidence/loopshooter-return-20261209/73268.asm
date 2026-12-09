; Torappu.Battle.BasicMovement.DealReached metadata=73268 VA=0x180945cb0 token=0x6011e35
0x180945cb0: 4053 push rbx
0x180945cb2: 4883ec50 sub rsp, 0x50
0x180945cb6: 803dfe967a0800 cmp byte ptr [rip + 0x87a96fe], 0
0x180945cbd: 488bd9 mov rbx, rcx
0x180945cc0: 751f jne 0x180945ce1
0x180945cc2: 488d0d0fb03208 lea rcx, [rip + 0x832b00f]
0x180945cc9: e8f207b6ff call 0x1804a64c0
0x180945cce: 488d0de3af3408 lea rcx, [rip + 0x834afe3]
0x180945cd5: e8e607b6ff call 0x1804a64c0
0x180945cda: c605da967a0801 mov byte ptr [rip + 0x87a96da], 1
0x180945ce1: 488b05f0af3208 mov rax, qword ptr [rip + 0x832aff0]
0x180945ce8: 488b90b8000000 mov rdx, qword ptr [rax + 0xb8]
0x180945cef: 488b8ab8000000 mov rcx, qword ptr [rdx + 0xb8]
0x180945cf6: 4885c9 test rcx, rcx
0x180945cf9: 0f85be010000 jne 0x180945ebd
0x180945cff: 384b6c cmp byte ptr [rbx + 0x6c], cl
0x180945d02: 0f85af010000 jne 0x180945eb7
; Continuation of Torappu.Battle.BasicMovement.DealReached #73268; VA=0x180945d08
0x180945d08: 0f29742440 movaps xmmword ptr [rsp + 0x40], xmm6
0x180945d0d: 33d2 xor edx, edx
0x180945d0f: c6436c01 mov byte ptr [rbx + 0x6c], 1
0x180945d13: 488bcb mov rcx, rbx
0x180945d16: e8b53e0200 call 0x180969bd0 ; Torappu.Battle.Projectile/Behaviour.TryClearMainEffectWhenReachedIfNot
0x180945d1b: 807b4a00 cmp byte ptr [rbx + 0x4a], 0
0x180945d1f: 0f8536010000 jne 0x180945e5b
; Continuation of Torappu.Battle.BasicMovement.DealReached #73268; VA=0x180945d25
0x180945d25: 48897c2460 mov qword ptr [rsp + 0x60], rdi
0x180945d2a: 33d2 xor edx, edx
0x180945d2c: 488bcb mov rcx, rbx
0x180945d2f: e8bc460200 call 0x18096a3f0 ; Torappu.Battle.Projectile/Behaviour.get_traceTarget
0x180945d34: 488b0d7daf3408 mov rcx, qword ptr [rip + 0x834af7d]
0x180945d3b: 488bf8 mov rdi, rax
0x180945d3e: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180945d45: 7505 jne 0x180945d4c
0x180945d47: e8b409b6ff call 0x1804a6700
0x180945d4c: 4533c0 xor r8d, r8d
0x180945d4f: 33d2 xor edx, edx
0x180945d51: 488bcf mov rcx, rdi
0x180945d54: e8d71b5906 call 0x186ed7930 ; UnityEngine.Object.op_Inequality
0x180945d59: 488b7c2460 mov rdi, qword ptr [rsp + 0x60]
0x180945d5e: 84c0 test al, al
0x180945d60: 7528 jne 0x180945d8a
; Continuation of Torappu.Battle.BasicMovement.DealReached #73268; VA=0x180945d62
0x180945d62: 384347 cmp byte ptr [rbx + 0x47], al
0x180945d65: 0f85f0000000 jne 0x180945e5b
0x180945d6b: 388380000000 cmp byte ptr [rbx + 0x80], al
0x180945d71: 0f8431010000 je 0x180945ea8
0x180945d77: f20f108384000000 movsd xmm0, qword ptr [rbx + 0x84]
0x180945d7f: 8b838c000000 mov eax, dword ptr [rbx + 0x8c]
0x180945d85: e904010000 jmp 0x180945e8e
0x180945d8a: 33d2 xor edx, edx
0x180945d8c: 488bcb mov rcx, rbx
0x180945d8f: 385348 cmp byte ptr [rbx + 0x48], dl
0x180945d92: 0f85a3000000 jne 0x180945e3b
0x180945d98: 38534b cmp byte ptr [rbx + 0x4b], dl
0x180945d9b: 7420 je 0x180945dbd
0x180945d9d: e8ae440200 call 0x18096a250 ; Torappu.Battle.Projectile/Behaviour.get_projectile
0x180945da2: 4885c0 test rax, rax
0x180945da5: 0f8422010000 je 0x180945ecd
0x180945dab: 4533c0 xor r8d, r8d
0x180945dae: 488d4c2430 lea rcx, [rsp + 0x30]
0x180945db3: 488bd0 mov rdx, rax
0x180945db6: e825a82000 call 0x180b505e0 ; Torappu.Battle.VisualObject.get_mapPositionV3
0x180945dbb: eb1e jmp 0x180945ddb
0x180945dbd: e82e7f5806 call 0x186ecdcf0 ; UnityEngine.Component.get_transform
0x180945dc2: 4885c0 test rax, rax
0x180945dc5: 0f8402010000 je 0x180945ecd
0x180945dcb: 4533c0 xor r8d, r8d
0x180945dce: 488d4c2430 lea rcx, [rsp + 0x30]
0x180945dd3: 488bd0 mov rdx, rax
0x180945dd6: e895305a06 call 0x186ee8e70 ; UnityEngine.Transform.get_localPosition
0x180945ddb: f30f107008 movss xmm6, dword ptr [rax + 8]
0x180945de0: 33d2 xor edx, edx
0x180945de2: 488bcb mov rcx, rbx
0x180945de5: e806460200 call 0x18096a3f0 ; Torappu.Battle.Projectile/Behaviour.get_traceTarget
0x180945dea: 4885c0 test rax, rax
0x180945ded: 0f84da000000 je 0x180945ecd
0x180945df3: 33d2 xor edx, edx
0x180945df5: 488bc8 mov rcx, rax
0x180945df8: e833a82000 call 0x180b50630 ; Torappu.Battle.VisualObject.get_mapPosition
0x180945dfd: 33d2 xor edx, edx
0x180945dff: 4889442478 mov qword ptr [rsp + 0x78], rax
0x180945e04: 488bcb mov rcx, rbx
0x180945e07: e8e4450200 call 0x18096a3f0 ; Torappu.Battle.Projectile/Behaviour.get_traceTarget
0x180945e0c: 4885c0 test rax, rax
0x180945e0f: 0f84b8000000 je 0x180945ecd
0x180945e15: 33d2 xor edx, edx
0x180945e17: 488bc8 mov rcx, rax
0x180945e1a: e811a82000 call 0x180b50630 ; Torappu.Battle.VisualObject.get_mapPosition
0x180945e1f: f30f10442478 movss xmm0, dword ptr [rsp + 0x78]
0x180945e25: 4889442470 mov qword ptr [rsp + 0x70], rax
0x180945e2a: f30f104c2474 movss xmm1, dword ptr [rsp + 0x74]
0x180945e30: 0f14c1 unpcklps xmm0, xmm1
0x180945e33: f30f11742428 movss dword ptr [rsp + 0x28], xmm6
0x180945e39: eb57 jmp 0x180945e92
0x180945e3b: e8b0450200 call 0x18096a3f0 ; Torappu.Battle.Projectile/Behaviour.get_traceTarget
0x180945e40: 4885c0 test rax, rax
0x180945e43: 0f8484000000 je 0x180945ecd
0x180945e49: 4533c0 xor r8d, r8d
0x180945e4c: 488d4c2430 lea rcx, [rsp + 0x30]
0x180945e51: 488bd0 mov rdx, rax
0x180945e54: e887a72000 call 0x180b505e0 ; Torappu.Battle.VisualObject.get_mapPositionV3
0x180945e59: eb2c jmp 0x180945e87
0x180945e5b: 803d0e607e0800 cmp byte ptr [rip + 0x87e600e], 0
0x180945e62: 7608 jbe 0x180945e6c
0x180945e64: 488b0b mov rcx, qword ptr [rbx]
0x180945e67: e854b4b1ff call 0x1804612c0
0x180945e6c: 4c8b03 mov r8, qword ptr [rbx]
0x180945e6f: 488d4c2430 lea rcx, [rsp + 0x30]
0x180945e74: 488bd3 mov rdx, rbx
0x180945e77: 498b80c0020000 mov rax, qword ptr [r8 + 0x2c0]
0x180945e7e: 4d8b80c8020000 mov r8, qword ptr [r8 + 0x2c8]
0x180945e85: ffd0 call rax
0x180945e87: f20f1000 movsd xmm0, qword ptr [rax]
0x180945e8b: 8b4008 mov eax, dword ptr [rax + 8]
0x180945e8e: 89442428 mov dword ptr [rsp + 0x28], eax
0x180945e92: 4533c0 xor r8d, r8d
0x180945e95: f20f11442420 movsd qword ptr [rsp + 0x20], xmm0
0x180945e9b: 488d542420 lea rdx, [rsp + 0x20]
0x180945ea0: 488bcb mov rcx, rbx
0x180945ea3: e8e8310000 call 0x180949090 ; Torappu.Battle.BasicMovement.set_position
0x180945ea8: 33d2 xor edx, edx
0x180945eaa: 488bcb mov rcx, rbx
0x180945ead: e80e3b0200 call 0x1809699c0 ; Torappu.Battle.Projectile/Behaviour.Reached
0x180945eb2: 0f28742440 movaps xmm6, xmmword ptr [rsp + 0x40]
; Continuation of Torappu.Battle.BasicMovement.DealReached #73268; VA=0x180945eb7
0x180945eb7: 4883c450 add rsp, 0x50
0x180945ebb: 5b pop rbx
0x180945ebc: c3 ret
0x180945ebd: 4533c0 xor r8d, r8d
0x180945ec0: 488bd3 mov rdx, rbx
0x180945ec3: 4883c450 add rsp, 0x50
0x180945ec7: 5b pop rbx
0x180945ec8: e9a316aa02 jmp 0x1833e7570 ; XLua.DelegateBridge.__Gen_Delegate_Imp27
; Continuation of Torappu.Battle.BasicMovement.DealReached #73268; VA=0x180945ecd
0x180945ecd: e89e07b6ff call 0x1804a6670
0x180945ed2: cc int3
; Continuation of Torappu.Battle.BasicMovement.DealReached #73268; VA=0x180945ed3
0x180945ed3: cc int3
0x180945ed4: cc int3
0x180945ed5: cc int3
0x180945ed6: cc int3
0x180945ed7: cc int3
0x180945ed8: cc int3
0x180945ed9: cc int3
0x180945eda: cc int3
0x180945edb: cc int3
0x180945edc: cc int3
0x180945edd: cc int3
0x180945ede: cc int3
0x180945edf: cc int3
