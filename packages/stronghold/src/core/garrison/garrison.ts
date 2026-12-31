import type { EraseCallbacks } from "arkbattle/core/common/callback.js";
import { replaceIn } from "arkbattle/core/common/object.js";
import type { Chess } from "../chess/chess.js";
import type { PlayerEffectId } from "../effects.js";
import type { MatchState } from "../match.js";
import { createRef, type Identified, type Ref } from "../ref.js";
import type { Definition } from "./definition.js";

export type Source =
    | { readonly type: "INNATE"; readonly slot: number }
    | { readonly type: "GRANTED"; readonly effect: PlayerEffectId };

export interface Garrison<S extends object = object> extends Identified<{
    readonly host: Ref<Chess>;
    readonly source: Source;
}> {
    readonly definition: EraseCallbacks<Definition<S>>;
    readonly state: S;
}

function get(this: object, match: MatchState): Garrison | undefined {
    const { host, source } = this as Ref<Garrison>;
    const current =
        source.type === "INNATE"
            ? host.get(match)?.garrisons[source.slot]
            : host.player.get(match)?.effects.find((item) => item.id === source.effect)?.garrison;

    return current?.ref === this ? current : undefined;
}

export function initialize(
    match: MatchState,
    host: Ref<Chess>,
    source: Source,
    definition: Garrison["definition"],
): Garrison {
    return {
        ref: createRef<Garrison>({ host, source }, get),
        definition,
        state: definition.initialize(match),
    };
}

export function transfer(self: Garrison, host: Ref<Chess>): Garrison {
    return { ...self, ref: createRef<Garrison>({ host, source: self.ref.source }, get) };
}

export function setState<S extends object>(
    match: MatchState,
    reference: Ref<Garrison<S>>,
    state: NoInfer<S>,
): MatchState {
    const self = reference.get(match);
    if (!self) {
        throw new RangeError("unknown garrison");
    }
    if (self.state === state) {
        return match;
    }

    const { host, source } = reference;
    const player = host.player.get(match)!;
    const next = { ...self, state };
    if (source.type === "GRANTED") {
        const effects = player.effects.map((effect) =>
            effect.garrison === self ? { ...effect, garrison: next } : effect,
        );

        return replaceIn(match, ["players", host.player.index, "effects"], effects);
    }

    const owner = host.get(match)!;
    const chess = player.board.chess.replace(
        host,
        replaceIn(owner, ["garrisons", source.slot], next),
    );

    return replaceIn(match, ["players", host.player.index, "board", "chess"], chess);
}
