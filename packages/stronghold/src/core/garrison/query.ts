import type { Chess } from "../chess/chess.js";
import type { MatchState } from "../match.js";
import type { Ref } from "../ref.js";
import type { Garrison } from "./garrison.js";

export function garrisonsOf(match: MatchState, host: Ref<Chess>): readonly Garrison[] {
    const owner = host.get(match);
    if (!owner) {
        return [];
    }

    const result = [...owner.garrisons];

    for (const { garrison } of host.player.get(match)!.effects) {
        if (garrison?.ref.host === host) {
            result.push(garrison);
        }
    }

    return result;
}
