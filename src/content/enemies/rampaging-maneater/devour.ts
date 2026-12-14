import * as cards from "../../../core/battle/deployment/deck/card/index.js";
import { replace } from "../../../core/battle/deployment/deck/index.js";
import type { State as BattleState } from "../../../core/battle/index.js";
import type { Ref } from "../../../core/common/ref.js";
import * as effects from "../../../core/effect/index.js";
import type { ExecutionRef } from "../../../core/unit/capability/action/index.js";
import { filterTag, hasProfession } from "../../../core/unit/capability/classification/index.js";
import { hasDeployable } from "../../../core/unit/capability/deployable/index.js";
import { isPresent } from "../../../core/unit/capability/presence/index.js";
import { living } from "../../../core/unit/capability/vitality/index.js";
import { ref, remove, type Unit } from "../../../core/unit/index.js";
import { isRallyPoint } from "../../operators/vanguard/tactician/rally-point.js";

const holderId = "rampaging-maneater/devour";
const locked = { allows: () => false };

function holder(
    card: Ref<cards.Card> | null,
): effects.Definition<{ readonly invalidated: boolean }, Unit> {
    return {
        id: holderId,
        group: null,
        initialize: () => ({ invalidated: false }),
        onInstall(battle, self) {
            return card === null
                ? battle
                : cards.setDeploymentRestriction(battle, card, {
                      id: `@effect/${self.id}/devour`,
                      group: null,
                      value: locked,
                  });
        },
        onTick(battle, self) {
            const current = card?.get(battle);
            if (current === undefined) {
                return battle;
            }

            if (!self.state.invalidated) {
                battle = effects.setState(battle, ref(self), { invalidated: true });
            }

            // The deck advances before effects. Keep the card unready through that update
            // without owning the pause flag shared with other mechanics.
            return replace(battle, cards.supply.setCooldown(current, 2));
        },
        onEnd(battle, self, reason) {
            if (card?.get(battle) === undefined) {
                return battle;
            }

            battle = cards.removeDeploymentRestriction(battle, card, `@effect/${self.id}/devour`);
            const current = card.get(battle)!;
            if (current.deploymentRestrictions.some((entry) => entry.value === locked)) {
                return battle;
            }

            if (reason === "DIGESTED") {
                return replace(
                    battle,
                    cards.supply.setCooldown(current, cards.supply.resolveCooldown(current)),
                );
            }

            return self.state.invalidated
                ? replace(battle, cards.supply.setCooldown(current, 1))
                : battle;
        },
    };
}

export function meal(battle: BattleState, host: Ref<Unit>) {
    return effects
        .forHost(battle, host)
        .find((effect) => effect.definition.id === holderId && effect.lifecycle === "ACTIVE");
}

export function devour(
    battle: BattleState,
    execution: ExecutionRef,
    target: Ref<Unit>,
): BattleState {
    const host = execution.host;
    const victim = target.get(battle);
    if (!victim || !living(victim) || !isPresent(victim)) {
        return battle;
    }

    const character =
        hasProfession(victim) &&
        victim.definition.profession.base !== "TOKEN" &&
        victim.definition.profession.base !== "TRAP";
    const card = character && hasDeployable(victim) ? victim.deployable.card : null;
    const held = effects.install(
        battle,
        host,
        holder(card?.get(battle)?.policy === "UNIQUE" ? card : null),
        {
            source: target,
            scopes: [],
            expiration: { type: "INFINITE" },
            enabled: true,
            resistable: false,
            durable: false,
        },
    );
    battle = held.state;

    if (held.value === null) {
        return battle;
    }

    const current = target.get(battle);
    if (
        execution.get(battle)?.lifecycle !== "ACTIVE" ||
        held.value.get(battle)?.lifecycle !== "ACTIVE" ||
        !current ||
        !living(current) ||
        !isPresent(current)
    ) {
        return effects.remove(battle, held.value, "INTERRUPTED");
    }

    if (!character) {
        if (filterTag("DEVOUR_IMMU")(current)) {
            return battle;
        }
        if (isRallyPoint(current)) {
            return remove(battle, target, { reason: "RETREAT" });
        }
    }

    return remove(battle, target, { reason: "DEATH", killer: host });
}
