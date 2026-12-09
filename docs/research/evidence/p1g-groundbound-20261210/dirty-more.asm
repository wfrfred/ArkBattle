0x180685127: 48896c2438 mov qword ptr [rsp + 0x38], rbp
0x18068512c: e8ef8cffff call 0x18067de20
0x180685131: 488bd8 mov rbx, rax
0x180685134: 48bdffffffffff3f0000 movabs rbp, 0x3fffffffffff
0x18068513e: 4823dd and rbx, rbp
0x180685141: 7465 je 0x1806851a8
0x180685143: 0f1f4000 nop dword ptr [rax]
0x180685147: 660f1f840000000000 nop word ptr [rax + rax]
0x180685150: 488b0df9786008 mov rcx, qword ptr [rip + 0x86078f9]
0x180685157: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18068515e: 7505 jne 0x180685165
0x180685160: e89b15e2ff call 0x1804a6700
0x180685165: 33d2 xor edx, edx
0x180685167: 488bcb mov rcx, rbx
0x18068516a: e861343d06 call 0x186a585d0 ; Torappu.BitArray256.TrailingZeroCount
0x18068516f: 488b156ac97008 mov rdx, qword ptr [rip + 0x870c96a]
0x180685176: 8bc8 mov ecx, eax
0x180685178: e8538b1104 call 0x18479dcd0 ; System.Convert.ToInt32, System.Convert.ToInt64, System.Convert.ToUInt64, System.Number.Low32, System.IntPtr.op_Explicit, System.UIntPtr.op_Explicit, System.UIntPtr.op_Explicit, System.Buffers.ReadOnlySequence.SegmentToSequenceStart, System.Buffers.ReadOnlySequence.SegmentToSequenceEnd, System.Buffers.ReadOnlySequence.ArrayToSequenceStart, System.Buffers.ReadOnlySequence.MemoryManagerToSequenceEnd, UnityEngine.InputSystem.Utilities.FourCC.op_Implicit, UnityEngine.InputSystem.Utilities.FourCC.op_Implicit, UnityEngine.InputSystem.Utilities.FourCC.FromInt32, UnityEngine.InputSystem.Utilities.FourCC.ToInt32, Unity.Mathematics.math.asint, Unity.Mathematics.math.asuint
0x18068517d: 4883bf8800000000 cmp qword ptr [rdi + 0x88], 0
0x180685185: 7418 je 0x18068519f
0x180685187: 488b8f88000000 mov rcx, qword ptr [rdi + 0x88]
0x18068518e: 8bd0 mov edx, eax
0x180685190: 4c8b4918 mov r9, qword ptr [rcx + 0x18]
0x180685194: 4c8b4128 mov r8, qword ptr [rcx + 0x28]
0x180685198: 488b4940 mov rcx, qword ptr [rcx + 0x40]
0x18068519c: 41ffd1 call r9
0x18068519f: 488d43ff lea rax, [rbx - 1]
0x1806851a3: 4823d8 and rbx, rax
0x1806851a6: 75a8 jne 0x180685150
