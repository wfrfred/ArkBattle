0x18120ad92: mov qword ptr [rsp + 0x78], r12
0x18120ad97: mov edx, dword ptr [rbx + 0x10]
0x18120ad9a: xor r8d, r8d
0x18120ad9d: mov rcx, rsi
0x18120ada0: call 0x18109d720 ; Torappu.Battle.Action.Nodes.GetActionTarget
0x18120ada5: mov rcx, qword ptr [rip + 0x7a85f0c]
0x18120adac: mov r12, rax
0x18120adaf: cmp dword ptr [rcx + 0xe0], 0
0x18120adb6: jne 0x18120adbd
0x18120adb8: call 0x1804a6700
0x18120adbd: xor r8d, r8d
0x18120adc0: xor edx, edx
0x18120adc2: mov rcx, r12
0x18120adc5: call 0x186ed7790
0x18120adca: test al, al
0x18120adcc: jne 0x18120af85
0x18120add2: mov rdx, qword ptr [rip + 0x7b05557]
0x18120add9: mov rcx, qword ptr [rbx + 0x18]
0x18120addd: call 0x18475c010
0x18120ade2: test al, al
0x18120ade4: je 0x18120adf0
0x18120ade6: cmp byte ptr [rbx + 0x21], 0
0x18120adea: je 0x18120af85
0x18120adf0: mov edx, dword ptr [rbx + 0x24]
0x18120adf3: xor r8d, r8d
