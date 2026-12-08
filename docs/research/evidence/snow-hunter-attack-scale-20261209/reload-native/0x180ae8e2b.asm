; Selected continuation of original 2d-snhunt-native-close.json: 0x180ae8e2b–0x180ae904c; bytes and operands retained, not an independent function.
0000000180ae8e2b: 48897c2430             mov      qword ptr [rsp + 0x30], rdi
0000000180ae8e30: 33d2                   xor      edx, edx
0000000180ae8e32: 488bcb                 mov      rcx, rbx
0000000180ae8e35: e866fb0000             call     0x180af89a0 ; Torappu.Battle.Enemy.get_isInMoveState
0000000180ae8e3a: 84c0                   test     al, al
0000000180ae8e3c: 0f845e010000           je       0x180ae8fa0
0000000180ae8e42: 803d5376600800         cmp      byte ptr [rip + 0x8607653], 0
0000000180ae8e49: 751f                   jne      0x180ae8e6a
0000000180ae8e4b: 488d0de6322008         lea      rcx, [rip + 0x82032e6]
0000000180ae8e52: e869d69bff             call     0x1804a64c0
0000000180ae8e57: 488d0d22f62c08         lea      rcx, [rip + 0x82cf622]
0000000180ae8e5e: e85dd69bff             call     0x1804a64c0
0000000180ae8e63: c6053276600801         mov      byte ptr [rip + 0x8607632], 1
0000000180ae8e6a: 488b05c7322008         mov      rax, qword ptr [rip + 0x82032c7]
0000000180ae8e71: 83b8e000000000         cmp      dword ptr [rax + 0xe0], 0
0000000180ae8e78: 750f                   jne      0x180ae8e89
0000000180ae8e7a: 488bc8                 mov      rcx, rax
0000000180ae8e7d: e87ed89bff             call     0x1804a6700
0000000180ae8e82: 488b05af322008         mov      rax, qword ptr [rip + 0x82032af]
0000000180ae8e89: 488b80b8000000         mov      rax, qword ptr [rax + 0xb8]
0000000180ae8e90: 488b88a8070000         mov      rcx, qword ptr [rax + 0x7a8]
0000000180ae8e97: 4885c9                 test     rcx, rcx
0000000180ae8e9a: 0f85ed000000           jne      0x180ae8f8d
0000000180ae8ea0: 33d2                   xor      edx, edx
0000000180ae8ea2: 488bcb                 mov      rcx, rbx
0000000180ae8ea5: e8661a0100             call     0x180afa910 ; Torappu.Battle.Enemy.get_stateMachine
0000000180ae8eaa: 4885c0                 test     rax, rax
0000000180ae8ead: 0f84b6010000           je       0x180ae9069 ; ; targetOutsideRange=True
0000000180ae8eb3: 33d2                   xor      edx, edx
0000000180ae8eb5: 488bc8                 mov      rcx, rax
0000000180ae8eb8: e853a1bb01             call     0x1826a3010 ; Torappu.StateMachine.get_isRunning
0000000180ae8ebd: 84c0                   test     al, al
0000000180ae8ebf: 0f8487010000           je       0x180ae904c ; ; targetOutsideRange=True
0000000180ae8ec5: 33d2                   xor      edx, edx
0000000180ae8ec7: 488bcb                 mov      rcx, rbx
0000000180ae8eca: e8411a0100             call     0x180afa910 ; Torappu.Battle.Enemy.get_stateMachine
0000000180ae8ecf: 4885c0                 test     rax, rax
0000000180ae8ed2: 0f8491010000           je       0x180ae9069 ; ; targetOutsideRange=True
0000000180ae8ed8: 488b7850               mov      rdi, qword ptr [rax + 0x50]
0000000180ae8edc: 4c8b059df52c08         mov      r8, qword ptr [rip + 0x82cf59d]
0000000180ae8ee3: 4885ff                 test     rdi, rdi
0000000180ae8ee6: 0f8460010000           je       0x180ae904c ; ; targetOutsideRange=True
0000000180ae8eec: 803d7d2f640800         cmp      byte ptr [rip + 0x8642f7d], 0
0000000180ae8ef3: 4c8b0f                 mov      r9, qword ptr [rdi]
0000000180ae8ef6: 7611                   jbe      0x180ae8f09
0000000180ae8ef8: 498bd0                 mov      rdx, r8
0000000180ae8efb: 498bc9                 mov      rcx, r9
0000000180ae8efe: e89d7a97ff             call     0x1804609a0
0000000180ae8f03: 33d2                   xor      edx, edx
0000000180ae8f05: 84c0                   test     al, al
0000000180ae8f07: eb2d                   jmp      0x180ae8f36
0000000180ae8f09: 410fb68030010000       movzx    eax, byte ptr [r8 + 0x130]
0000000180ae8f11: 33d2                   xor      edx, edx
0000000180ae8f13: 41388130010000         cmp      byte ptr [r9 + 0x130], al
0000000180ae8f1a: 7216                   jb       0x180ae8f32
0000000180ae8f1c: 0fb6c8                 movzx    ecx, al
0000000180ae8f1f: 498b81c8000000         mov      rax, qword ptr [r9 + 0xc8]
0000000180ae8f26: 4c3944c8f8             cmp      qword ptr [rax + rcx*8 - 8], r8
0000000180ae8f2b: b801000000             mov      eax, 1
0000000180ae8f30: 7402                   je       0x180ae8f34
0000000180ae8f32: 8bc2                   mov      eax, edx
0000000180ae8f34: 85c0                   test     eax, eax
0000000180ae8f36: 480f45d7               cmovne   rdx, rdi
0000000180ae8f3a: 4885d2                 test     rdx, rdx
0000000180ae8f3d: 0f8409010000           je       0x180ae904c ; ; targetOutsideRange=True
0000000180ae8f43: 33d2                   xor      edx, edx
0000000180ae8f45: 488bcb                 mov      rcx, rbx
0000000180ae8f48: e8c3190100             call     0x180afa910 ; Torappu.Battle.Enemy.get_stateMachine
0000000180ae8f4d: 4885c0                 test     rax, rax
0000000180ae8f50: 0f8413010000           je       0x180ae9069 ; ; targetOutsideRange=True
0000000180ae8f56: 488b7850               mov      rdi, qword ptr [rax + 0x50]
0000000180ae8f5a: 488b151ff52c08         mov      rdx, qword ptr [rip + 0x82cf51f]
0000000180ae8f61: 488bcf                 mov      rcx, rdi
0000000180ae8f64: e897a951ff             call     0x180003900
0000000180ae8f69: 4885c0                 test     rax, rax
0000000180ae8f6c: 0f84f7000000           je       0x180ae9069 ; ; targetOutsideRange=True
0000000180ae8f72: 488b1507f52c08         mov      rdx, qword ptr [rip + 0x82cf507]
0000000180ae8f79: 488bcf                 mov      rcx, rdi
0000000180ae8f7c: e87fa951ff             call     0x180003900
0000000180ae8f81: 488bc8                 mov      rcx, rax
0000000180ae8f84: 33d2                   xor      edx, edx
0000000180ae8f86: e835980200             call     0x180b127c0 ; Torappu.Battle.Enemy/States/MoveState.get_isHanging
0000000180ae8f8b: eb0b                   jmp      0x180ae8f98
0000000180ae8f8d: 4533c0                 xor      r8d, r8d
0000000180ae8f90: 488bd3                 mov      rdx, rbx
0000000180ae8f93: e8e8278a02             call     0x18338b780 ; XLua.DelegateBridge.__Gen_Delegate_Imp21
0000000180ae8f98: 84c0                   test     al, al
0000000180ae8f9a: 0f84ac000000           je       0x180ae904c ; ; targetOutsideRange=True
0000000180ae8fa0: 33d2                   xor      edx, edx
0000000180ae8fa2: 488bcb                 mov      rcx, rbx
0000000180ae8fa5: e826f60000             call     0x180af85d0 ; Torappu.Battle.Enemy.get_isInBlinkState
0000000180ae8faa: 84c0                   test     al, al
0000000180ae8fac: 0f859a000000           jne      0x180ae904c ; ; targetOutsideRange=True
0000000180ae8fb2: 33d2                   xor      edx, edx
0000000180ae8fb4: 488bcb                 mov      rcx, rbx
0000000180ae8fb7: e8d4fc0000             call     0x180af8c90 ; Torappu.Battle.Enemy.get_isUnbalanced
0000000180ae8fbc: 84c0                   test     al, al
0000000180ae8fbe: 0f8588000000           jne      0x180ae904c ; ; targetOutsideRange=True
0000000180ae8fc4: 38052b746008           cmp      byte ptr [rip + 0x860742b], al
0000000180ae8fca: 7513                   jne      0x180ae8fdf
0000000180ae8fcc: 488d0d65312008         lea      rcx, [rip + 0x8203165]
0000000180ae8fd3: e8e8d49bff             call     0x1804a64c0
0000000180ae8fd8: c6051674600801         mov      byte ptr [rip + 0x8607416], 1
0000000180ae8fdf: 488b0552312008         mov      rax, qword ptr [rip + 0x8203152]
0000000180ae8fe6: 83b8e000000000         cmp      dword ptr [rax + 0xe0], 0
0000000180ae8fed: 750f                   jne      0x180ae8ffe
0000000180ae8fef: 488bc8                 mov      rcx, rax
0000000180ae8ff2: e809d79bff             call     0x1804a6700
0000000180ae8ff7: 488b053a312008         mov      rax, qword ptr [rip + 0x820313a]
0000000180ae8ffe: 488b80b8000000         mov      rax, qword ptr [rax + 0xb8]
0000000180ae9005: 488b8870020000         mov      rcx, qword ptr [rax + 0x270]
0000000180ae900c: 4885c9                 test     rcx, rcx
0000000180ae900f: 7512                   jne      0x180ae9023
0000000180ae9011: 488b4338               mov      rax, qword ptr [rbx + 0x38]
0000000180ae9015: 4885c0                 test     rax, rax
0000000180ae9018: 744f                   je       0x180ae9069 ; ; targetOutsideRange=True
0000000180ae901a: 83784806               cmp      dword ptr [rax + 0x48], 6
0000000180ae901e: 0f94c0                 sete     al
0000000180ae9021: eb0b                   jmp      0x180ae902e
0000000180ae9023: 4533c0                 xor      r8d, r8d
0000000180ae9026: 488bd3                 mov      rdx, rbx
0000000180ae9029: e852278a02             call     0x18338b780 ; XLua.DelegateBridge.__Gen_Delegate_Imp21
0000000180ae902e: 84c0                   test     al, al
0000000180ae9030: 751a                   jne      0x180ae904c ; ; targetOutsideRange=True
0000000180ae9032: b99d000000             mov      ecx, 0x9d
0000000180ae9037: 488bd3                 mov      rdx, rbx
0000000180ae903a: e8d1c551ff             call     0x180005610
0000000180ae903f: 488b7c2430             mov      rdi, qword ptr [rsp + 0x30]
0000000180ae9044: 3401                   xor      al, 1
0000000180ae9046: 4883c420               add      rsp, 0x20
0000000180ae904a: 5b                     pop      rbx
0000000180ae904b: c3                     ret
