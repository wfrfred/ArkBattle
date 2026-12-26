import { Player, type ResolveAnimation } from "arkbattle-web";
import { placementKey, type Formation } from "../formation.js";

interface Piece {
    readonly id: string;
    landing?: { readonly player: Player; readonly startedAt: number };
}

async function land(piece: Piece, resource: ReturnType<ResolveAnimation>): Promise<void> {
    const model = resource instanceof Promise ? await resource.catch(() => undefined) : resource;
    const key = model?.binding.animations.deploy;
    if (model && key) {
        const player = new Player(model);
        if (player.play({ key })) {
            piece.landing = { player, startedAt: performance.now() };
        }
    }
}

export class Landings {
    private pieces = new Map<string, Piece>();

    sync(
        squad: readonly { readonly id: string }[],
        placements: Formation,
        resolveAnimation: ResolveAnimation,
    ): void {
        const owned = new Set(Array.from(this.pieces.values(), (piece) => piece.id));
        const next = new Map<string, Piece>();
        for (const placement of placements) {
            const { id, direction } = placement;
            const key = placementKey(placement);
            const previous = this.pieces.get(key);
            const piece = previous ?? { id };
            if (!previous) {
                void land(piece, resolveAnimation(id, direction, null));
            }
            next.set(key, piece);
        }
        for (const { id } of squad) {
            if (placements.some((placement) => placement.id === id)) {
                continue;
            }
            const piece = this.pieces.get(id) ?? { id };
            if (!owned.has(id)) {
                void land(piece, resolveAnimation(id, null, null));
            }
            next.set(id, piece);
        }
        this.pieces = next;
    }

    sample(key: string, now: number) {
        const piece = this.pieces.get(key);
        if (!piece?.landing) {
            return;
        }
        const { player, startedAt } = piece.landing;
        const clip = player.sample(Math.max(0, now - startedAt) / 1000);
        if (!clip) {
            delete piece.landing;
        }
        return clip;
    }
}
