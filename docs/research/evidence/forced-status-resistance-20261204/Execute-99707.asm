; Torappu.Battle.Action.Nodes/FinishAllStatusResistableBuffs.Execute metadata=99707 VA=0x181112c10 end=0x181112cf0
; sha256=c0918779a73a97887eb04de74818fa40dea3dc37e3506f0b57db119cef76d4c7
   181112c10:	48 89 5c 24 08       	mov    QWORD PTR [rsp+0x8],rbx
   181112c15:	48 89 6c 24 10       	mov    QWORD PTR [rsp+0x10],rbp
   181112c1a:	48 89 74 24 18       	mov    QWORD PTR [rsp+0x18],rsi
   181112c1f:	57                   	push   rdi
   181112c20:	48 83 ec 30          	sub    rsp,0x30
   181112c24:	80 3d 26 18 fe 07 00 	cmp    BYTE PTR [rip+0x7fe1826],0x0        # 0x1890f4451
   181112c2b:	49 8b d9             	mov    rbx,r9
   181112c2e:	41 8b f0             	mov    esi,r8d
   181112c31:	48 8b ea             	mov    rbp,rdx
   181112c34:	48 8b f9             	mov    rdi,rcx
   181112c37:	75 1f                	jne    0x181112c58
   181112c39:	48 8d 0d 30 32 c8 07 	lea    rcx,[rip+0x7c83230]        # 0x188d95e70
   181112c40:	e8 7b 38 39 ff       	call   0x1804a64c0
   181112c45:	48 8d 0d 6c e0 b7 07 	lea    rcx,[rip+0x7b7e06c]        # 0x188c90cb8
   181112c4c:	e8 6f 38 39 ff       	call   0x1804a64c0
   181112c51:	c6 05 f9 17 fe 07 01 	mov    BYTE PTR [rip+0x7fe17f9],0x1        # 0x1890f4451
   181112c58:	48 8b 05 11 32 c8 07 	mov    rax,QWORD PTR [rip+0x7c83211]        # 0x188d95e70
   181112c5f:	4c 8b 80 b8 00 00 00 	mov    r8,QWORD PTR [rax+0xb8]
   181112c66:	49 8b 48 08          	mov    rcx,QWORD PTR [r8+0x8]
   181112c6a:	48 85 c9             	test   rcx,rcx
   181112c6d:	75 4a                	jne    0x181112cb9
   181112c6f:	8b 57 10             	mov    edx,DWORD PTR [rdi+0x10]
   181112c72:	45 33 c0             	xor    r8d,r8d
   181112c75:	48 8b cb             	mov    rcx,rbx
   181112c78:	e8 a3 aa f8 ff       	call   0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
   181112c7d:	48 8b 0d 34 e0 b7 07 	mov    rcx,QWORD PTR [rip+0x7b7e034]        # 0x188c90cb8
   181112c84:	48 8b d8             	mov    rbx,rax
   181112c87:	83 b9 e0 00 00 00 00 	cmp    DWORD PTR [rcx+0xe0],0x0
   181112c8e:	75 05                	jne    0x181112c95
   181112c90:	e8 6b 3a 39 ff       	call   0x1804a6700
   181112c95:	45 33 c0             	xor    r8d,r8d
   181112c98:	33 d2                	xor    edx,edx
   181112c9a:	48 8b cb             	mov    rcx,rbx
   181112c9d:	e8 8e 4c dc 05       	call   0x186ed7930 ; UnityEngine.Object.op_Inequality
   181112ca2:	84 c0                	test   al,al
   181112ca4:	74 0f                	je     0x181112cb5
   181112ca6:	48 85 db             	test   rbx,rbx
   181112ca9:	74 3f                	je     0x181112cea
   181112cab:	33 d2                	xor    edx,edx
   181112cad:	48 8b cb             	mov    rcx,rbx
   181112cb0:	e8 eb c2 62 ff       	call   0x18073efa0 ; Torappu.Battle.Entity.RemoveAllStatusResistableBuffs
   181112cb5:	b0 01                	mov    al,0x1
   181112cb7:	eb 1c                	jmp    0x181112cd5
   181112cb9:	48 c7 44 24 28 00 00 	mov    QWORD PTR [rsp+0x28],0x0
   181112cc0:	00 00
   181112cc2:	44 8b ce             	mov    r9d,esi
   181112cc5:	4c 8b c5             	mov    r8,rbp
   181112cc8:	48 89 5c 24 20       	mov    QWORD PTR [rsp+0x20],rbx
   181112ccd:	48 8b d7             	mov    rdx,rdi
   181112cd0:	e8 eb 5f 0c 02       	call   0x1831d8cc0 ; XLua.DelegateBridge.__Gen_Delegate_Imp11621
   181112cd5:	48 8b 5c 24 40       	mov    rbx,QWORD PTR [rsp+0x40]
   181112cda:	48 8b 6c 24 48       	mov    rbp,QWORD PTR [rsp+0x48]
   181112cdf:	48 8b 74 24 50       	mov    rsi,QWORD PTR [rsp+0x50]
   181112ce4:	48 83 c4 30          	add    rsp,0x30
   181112ce8:	5f                   	pop    rdi
   181112ce9:	c3                   	ret
   181112cea:	e8 81 39 39 ff       	call   0x1804a6670
   181112cef:	cc                   	int3
