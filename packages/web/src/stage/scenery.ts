import type * as THREE from "three";

export interface Scenery {
    /** Piece coordinates are (column, row, height), with the first cell centered at (0, 0). */
    readonly group: THREE.Group;
    update?(timeSeconds: number): void;
    dispose(): void;
}

export async function loadScenery(
    stageId: string,
    group: string,
    url: (group: string, key: string) => string | undefined,
): Promise<Scenery | null> {
    try {
        const scene = `scene/${stageId}`;
        if (!group || !url(scene, "scene") || !url(scene, "bin")) {
            return null;
        }
        const { loadPiece } = await import("./scenery/board.js");
        return await loadPiece(stageId, group, url);
    } catch {
        return null;
    }
}
