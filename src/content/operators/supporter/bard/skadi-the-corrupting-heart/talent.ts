import type { State } from "../../../../../core/battle/index.js";
import { create as modifier } from "../../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import * as effects from "../../../../../core/effect/index.js";
import { damageReduction } from "../../../../../core/effects/protection/index.js";
import { groupTag } from "../../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../../core/unit/capability/presence/index.js";
import { recover, type ActivationRef } from "../../../../../core/unit/capability/skill/index.js";
import * as vitality from "../../../../../core/unit/capability/vitality/index.js";
import { compose, update, type Unit } from "../../../../../core/unit/index.js";
import { contactAura } from "../../../../common/aura.js";
import { recovery } from "../sampling.js";
import { initial, recipient, otherOperator, type Bard } from "../trait.js";
import type { Parameters } from "./parameters.js";
import { combined, resonant, synchronize } from "./summons/card.js";

const hunter = groupTag("abyssal");

interface Hunt {
    readonly attack: number;
    readonly seen: ReadonlySet<Ref<Unit>>;
}

export function predation(
    bonus: NonNullable<Parameters["predation"]>,
): effects.Definition<Hunt, Bard> {
    function adjust(battle: State, self: effects.Effect<Hunt, Bard>, attack: number) {
        const id = `@effect/${self.id}/predation`;

        return update(
            battle,
            self.ref.host,
            compose(
                attack
                    ? offense.setAttackContribution({
                          id,
                          group: null,
                          value: [modifier({ multiplier: attack })],
                      })
                    : offense.removeAttackContribution(id),
                attack && bonus.defense
                    ? vitality.setContribution("defense", {
                          id,
                          group: null,
                          value: [modifier({ multiplier: bonus.defense })],
                      })
                    : vitality.removeContribution("defense", id),
            ),
        );
    }
    function scan(battle: State, self: effects.Effect<Hunt, Bard>) {
        const host = self.ref.host;
        const source = host.get(battle)!;
        let attack = 0;
        const fresh: Ref<Unit>[] = [];
        if (isPresent(source)) {
            for (const target of combined(battle, source)) {
                if (!otherOperator(battle, source, target)) {
                    continue;
                }

                attack = Math.max(attack, hunter(target) ? bonus.hunter : bonus.attack);

                if (bonus.sp && !self.state.seen.has(ref(target))) {
                    fresh.push(ref(target));
                }
            }
        }

        if (attack === self.state.attack && !fresh.length) {
            return battle;
        }

        battle = effects.setState(battle, ref(self), {
            attack,
            seen: fresh.length ? new Set([...self.state.seen, ...fresh]) : self.state.seen,
        });

        if (attack !== self.state.attack) {
            battle = adjust(battle, self, attack);
        }
        for (const target of fresh) {
            if (ref(self).get(battle)?.lifecycle !== "ACTIVE") {
                break;
            }
            if (target.get(battle)?.lifecycle === "ACTIVE") {
                battle = recover(battle, host, "EXTERNAL", bonus.sp).state;
            }
        }

        return battle;
    }

    return {
        id: "skadi-the-corrupting-heart/predation",
        group: null,
        initialize: () => ({ attack: 0, seen: new Set() }),
        onEnable: scan,
        onTick: scan,
        onDisable(battle, self) {
            battle = effects.setState(battle, ref(self), { ...self.state, attack: 0 });

            return adjust(battle, self, 0);
        },
    };
}

const recoveryGroup = "skadi-the-corrupting-heart/recovery";

export function regeneration(host: Ref<Bard>, ratio: number) {
    return {
        ...recovery(host, combined, 0, () => ratio),
        group: { type: "DEFAULT", id: recoveryGroup, priority: 0 },
    } as const;
}
export function resonate(
    battle: State,
    host: Ref<Bard>,
    activation: ActivationRef,
    ratio: number | null,
    reduction: number | null,
) {
    battle = synchronize(battle, host, true);

    if (activation.get(battle)?.lifecycle !== "ACTIVE") {
        return battle;
    }

    const applied = initial(host, [activation]);
    const group = { type: "DEFAULT", id: recoveryGroup, priority: 1 } as const;
    if (ratio === null) {
        battle = effects.install(
            battle,
            host,
            { id: "skadi-the-corrupting-heart/silence-recovery", group, initialize: () => ({}) },
            applied,
        ).state;
    } else {
        battle = effects.install(
            battle,
            host,
            { ...recovery(host, resonant, 0, () => ratio), group },
            applied,
        ).state;
    }
    if (reduction !== null) {
        for (const type of ["PHYSICAL", "ARTS"] as const) {
            const aura = contactAura(
                `skadi-the-corrupting-heart/${type.toLowerCase()}-reduction`,
                damageReduction(type, reduction),
                resonant,
                recipient,
            );
            battle = effects.install(battle, host, aura, applied).state;
        }
    }

    return battle;
}

export function end(battle: State, host: Ref<Bard>) {
    return synchronize(battle, host, false);
}
