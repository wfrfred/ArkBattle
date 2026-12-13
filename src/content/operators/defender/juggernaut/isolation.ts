import type { State as BattleState } from "../../../../core/battle/index.js";
import * as observers from "../../../../core/battle/unit-hook.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { World } from "../../../../core/geometry/coordinate.js";
import { Hooks } from "../../../../core/hook.js";
import {
    hasProfession,
    hasSide,
    side,
} from "../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../core/unit/capability/vitality/index.js";
import {
    all,
    compose,
    entered,
    ref,
    removing,
    update,
    type Unit,
} from "../../../../core/unit/index.js";
import { value, type Blackboard } from "../../../../data/blackboard.js";
import { rallyPointRevived } from "../../common/rally-point.js";

export function resolve(trait: Blackboard) {
    return { attack: value(trait, "atk"), defense: value(trait, "def") };
}

const id = "juggernaut/isolation";

export function hooks(bonus: ReturnType<typeof resolve> | null): Hooks {
    if (bonus === null) {
        return Hooks.empty();
    }

    const enable = compose(
        offense.setAttackContribution({
            id,
            group: null,
            value: [modifier({ multiplier: bonus.attack })],
        }),
        vitality.setContribution("defense", {
            id,
            group: null,
            value: [modifier({ multiplier: bonus.defense })],
        }),
    );
    const disable = compose(
        offense.removeAttackContribution(id),
        vitality.removeContribution("defense", id),
    );

    return Hooks.empty()
        .set(entered, {
            id,
            priority: 0,
            invoke(battle, self) {
                if (!hasSide(self) || !offense.hasOffense(self) || !vitality.hasVitality(self)) {
                    return { state: battle, value: undefined };
                }

                const host = ref(self);
                const key = `${id}/${host.id}`;
                const sameSide = side(self.side.value);

                function refresh(battle: BattleState) {
                    const owner = host.get(battle);
                    if (owner?.lifecycle !== "ACTIVE") {
                        return { state: battle, value: undefined };
                    }

                    const [x, y] = World.toTile(owner.position);
                    const adjacent = all(battle).some((unit) => {
                        if (
                            unit.ref === host ||
                            unit.lifecycle !== "ACTIVE" ||
                            !sameSide(unit) ||
                            !hasProfession(unit)
                        ) {
                            return false;
                        }

                        const { base } = unit.definition.profession;
                        if (base === "TOKEN" || base === "TRAP") {
                            return false;
                        }

                        const [a, b] = World.toTile(unit.position);

                        return Math.max(Math.abs(x - a), Math.abs(y - b)) < 2;
                    });

                    return {
                        state: update(battle, host, adjacent ? disable : enable),
                        value: undefined,
                    };
                }

                const onPresence = {
                    id: key,
                    priority: 0,
                    accepts: (_battle: BattleState, unit: Unit) => sameSide(unit),
                    invoke: refresh,
                };

                battle = observers.setHook(battle, observers.entered, onPresence);
                battle = observers.setHook(battle, rallyPointRevived, onPresence);
                battle = observers.setHook(battle, observers.removed, {
                    id: key,
                    priority: 0,
                    accepts: (_battle, { unit }) => sameSide(unit),
                    invoke: refresh,
                });

                return refresh(battle);
            },
        })
        .set(removing, {
            id,
            priority: 0,
            invoke(battle, { unit }) {
                const key = `${id}/${unit.ref.id}`;
                battle = observers.removeHook(battle, observers.entered, key);
                battle = observers.removeHook(battle, rallyPointRevived, key);

                return {
                    state: observers.removeHook(battle, observers.removed, key),
                    value: undefined,
                };
            },
        });
}
