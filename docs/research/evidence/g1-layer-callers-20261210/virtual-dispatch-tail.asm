   1800053e9:	48 8b 03             	mov    rax,QWORD PTR [rbx]
   1800053ec:	4c 8d 46 14          	lea    r8,[rsi+0x14]
   1800053f0:	4d 03 c0             	add    r8,r8
   1800053f3:	8b d7                	mov    edx,edi
   1800053f5:	48 8b cb             	mov    rcx,rbx
   1800053f8:	4e 8b 0c c0          	mov    r9,QWORD PTR [rax+r8*8]
   1800053fc:	4e 8b 44 c0 08       	mov    r8,QWORD PTR [rax+r8*8+0x8]
   180005401:	48 8b 5c 24 30       	mov    rbx,QWORD PTR [rsp+0x30]
   180005406:	48 8b 74 24 38       	mov    rsi,QWORD PTR [rsp+0x38]
   18000540b:	48 83 c4 20          	add    rsp,0x20
   18000540f:	5f                   	pop    rdi
   180005410:	49 ff e1             	rex.WB jmp r9
   180005413:	cc                   	int3
