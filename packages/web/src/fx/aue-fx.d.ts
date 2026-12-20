declare module "@aue/fx-curves" {
    export function evalKeys(keys: [number, number, number, number][], t: number): number | null;
}

declare module "@aue/fx" {
    import type { Group, Texture } from "three";

    export interface Root {
        o: number[];
        ex: number[];
        ey: number[];
        ez: number[];
    }

    export function rootAt(position: number[], facing: number): Root;
    export function rootAlong(position: number[], direction: number[]): Root;

    export class FxInstance {
        constructor(
            effect: object,
            root: Root,
            options: {
                kind: "loop" | "hit" | "trail";
                order: number;
                tex: Map<string, Texture>;
            },
        );
        R: Root;
        readonly sysAt: readonly ({
            readonly p: {
                readonly loop: boolean;
                readonly dur: number;
                readonly an?: { readonly loop: boolean; readonly on?: readonly number[] };
            };
            readonly fired: Set<string>;
            readonly t: number;
        } | null)[];
        readonly group: Group;
        readonly done: boolean;
        readonly stopped: boolean;
        step(dt: number): void;
        draw(camera: { right: number[]; up: number[]; view: number[] }): void;
        stop(): void;
        dispose(): void;
    }
}
