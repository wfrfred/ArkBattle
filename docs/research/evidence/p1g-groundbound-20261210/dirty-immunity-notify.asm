0x180685230: 488b0d19786008 mov rcx, qword ptr [rip + 0x8607819]
0x180685237: 83b9e000000000 cmp dword ptr [rcx + 0xe0], 0
0x18068523e: 7505 jne 0x180685245
0x180685240: e8bb14e2ff call 0x1804a6700
0x180685245: 33d2 xor edx, edx
0x180685247: 488bcb mov rcx, rbx
0x18068524a: e881333d06 call 0x186a585d0 ; Torappu.BitArray256.TrailingZeroCount
0x18068524f: 488b158ac87008 mov rdx, qword ptr [rip + 0x870c88a]
0x180685256: 8bc8 mov ecx, eax
0x180685258: e8738a1104 call 0x18479dcd0 ; System.Convert.ToInt32, System.Convert.ToInt64, System.Convert.ToUInt64, System.Number.Low32, System.IntPtr.op_Explicit, System.UIntPtr.op_Explicit, System.UIntPtr.op_Explicit, System.Buffers.ReadOnlySequence.SegmentToSequenceStart, System.Buffers.ReadOnlySequence.SegmentToSequenceEnd, System.Buffers.ReadOnlySequence.ArrayToSequenceStart, System.Buffers.ReadOnlySequence.MemoryManagerToSequenceEnd, UnityEngine.InputSystem.Utilities.FourCC.op_Implicit, UnityEngine.InputSystem.Utilities.FourCC.op_Implicit, UnityEngine.InputSystem.Utilities.FourCC.FromInt32, UnityEngine.InputSystem.Utilities.FourCC.ToInt32, Unity.Mathematics.math.asint, Unity.Mathematics.math.asuint
0x18068525d: 4883bf8800000000 cmp qword ptr [rdi + 0x88], 0
0x180685265: 7418 je 0x18068527f
0x180685267: 488b8f88000000 mov rcx, qword ptr [rdi + 0x88]
0x18068526e: 8bd0 mov edx, eax
0x180685270: 4c8b4918 mov r9, qword ptr [rcx + 0x18]
0x180685274: 4c8b4128 mov r8, qword ptr [rcx + 0x28]
0x180685278: 488b4940 mov rcx, qword ptr [rcx + 0x40]
0x18068527c: 41ffd1 call r9
0x18068527f: 488d43ff lea rax, [rbx - 1]
0x180685283: 4823d8 and rbx, rax
0x180685286: 75a8 jne 0x180685230
