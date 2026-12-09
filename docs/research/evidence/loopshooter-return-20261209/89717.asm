; Torappu.Battle.Projectiles.AdvancedMovement.<_ScheduleDeferredStop>b__84_0 metadata=89717 VA=0x180e197c0 token=0x6015e76
0x180e197c0: 4053 push rbx
0x180e197c2: 4883ec20 sub rsp, 0x20
0x180e197c6: 803de78d2d0800 cmp byte ptr [rip + 0x82d8de7], 0
0x180e197cd: 488bd9 mov rbx, rcx
0x180e197d0: 7513 jne 0x180e197e5
0x180e197d2: 488d0d8734fa07 lea rcx, [rip + 0x7fa3487]
0x180e197d9: e8e2cc68ff call 0x1804a64c0
0x180e197de: c605cf8d2d0801 mov byte ptr [rip + 0x82d8dcf], 1
0x180e197e5: 488b0d7434fa07 mov rcx, qword ptr [rip + 0x7fa3474]
0x180e197ec: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x180e197f3: 7505 jne 0x180e197fa
0x180e197f5: e806cf68ff call 0x1804a6700
0x180e197fa: 488d8b58010000 lea rcx, [rbx + 0x158]
0x180e19801: 33d2 xor edx, edx
0x180e19803: e8187a87ff call 0x180691220 ; Torappu.Battle.CoroutineId.MarkInvalid
0x180e19808: 80bbd400000000 cmp byte ptr [rbx + 0xd4], 0
0x180e1980f: 7418 je 0x180e19829
0x180e19811: 80bb2001000000 cmp byte ptr [rbx + 0x120], 0
0x180e19818: 750f jne 0x180e19829
0x180e1981a: 33d2 xor edx, edx
0x180e1981c: 488bcb mov rcx, rbx
0x180e1981f: 4883c420 add rsp, 0x20
0x180e19823: 5b pop rbx
0x180e19824: e967d9ffff jmp 0x180e17190 ; Torappu.Battle.Projectiles.AdvancedMovement.Comeback
0x180e19829: 33d2 xor edx, edx
0x180e1982b: 488bcb mov rcx, rbx
0x180e1982e: 4883c420 add rsp, 0x20
0x180e19832: 5b pop rbx
0x180e19833: e93802b5ff jmp 0x180969a70 ; Torappu.Battle.Projectile/Behaviour.Stop
; Continuation of Torappu.Battle.Projectiles.AdvancedMovement.<_ScheduleDeferredStop>b__84_0 #89717; VA=0x180e19838
0x180e19838: cc int3
0x180e19839: cc int3
0x180e1983a: cc int3
0x180e1983b: cc int3
0x180e1983c: cc int3
0x180e1983d: cc int3
0x180e1983e: cc int3
0x180e1983f: cc int3
