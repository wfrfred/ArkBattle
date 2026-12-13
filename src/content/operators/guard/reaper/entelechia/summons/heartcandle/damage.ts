import type { State as BattleState } from "../../../../../../../core/battle/index.js";
import * as damage from "../../../../../../../core/battle/resource/hp/damage/index.js";
import * as decrease from "../../../../../../../core/battle/resource/hp/decrease.js";
import type { Ref } from "../../../../../../../core/common/ref.js";
import type { Definition } from "../../../../../../../core/effect/index.js";
import * as elemental from "../../../../../../../core/unit/capability/elemental/index.js";
import {
    hasOffense,
    resolveAttack,
} from "../../../../../../../core/unit/capability/offense/index.js";
import * as vitality from "../../../../../../../core/unit/capability/vitality/index.js";
import {
    compose,
    removeHook,
    setHook,
    update,
    type Unit,
} from "../../../../../../../core/unit/index.js";
import { marked, sourceMark } from "../../effect.js";

type Target = Unit & vitality.Vitality;

function permitted(battle: BattleState, source: Ref<Unit> | null) {
    return source !== null && marked(battle, source, sourceMark);
}

export const admission: Definition<object, Target & elemental.Elemental> = {
    id: "heartcandle/admission",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        const id = `@effect/${self.id}/source`;

        return update(
            battle,
            self.ref.host,
            compose(
                vitality.setRestriction({
                    id,
                    group: null,
                    value: { allows: (battle, { request }) => permitted(battle, request.source) },
                }),
                elemental.setRestriction("damageRestrictions", {
                    id,
                    group: null,
                    value: { allows: (battle, { request }) => permitted(battle, request.source) },
                }),
            ),
        );
    },
    onDisable(battle, self) {
        const id = `@effect/${self.id}/source`;

        return update(
            battle,
            self.ref.host,
            compose(
                vitality.removeRestriction(id),
                elemental.removeRestriction("damageRestrictions", id),
            ),
        );
    },
};

export const minimum: Definition<object, Target> = {
    id: "heartcandle/minimum",
    group: null,
    initialize: () => ({}),
    onEnable(battle, self) {
        return update(
            battle,
            self.ref.host,
            setHook(damage.beforeReceive, {
                id: `@effect/${self.id}/minimum`,
                priority: 0,
                invoke(battle, { request }, value) {
                    const source = request.source?.get(battle);
                    if (
                        value.type !== "NORMAL" ||
                        request.nature === "LOSS" ||
                        request.attackType === "BUFF" ||
                        source?.lifecycle !== "ACTIVE" ||
                        !hasOffense(source)
                    ) {
                        return { state: battle, value };
                    }

                    return {
                        state: battle,
                        value: {
                            ...value,
                            amount: Math.max(value.amount, resolveAttack(battle, source) * 0.35),
                        },
                    };
                },
            }),
        );
    },
    onDisable: (battle, self) =>
        update(
            battle,
            self.ref.host,
            removeHook(damage.beforeReceive, `@effect/${self.id}/minimum`),
        ),
};

function transfer(battle: BattleState, killer: Ref<Unit>, target: Ref<Target>, power: number) {
    const request = damage.createRequest({
        source: null,
        killer,
        target,
        attackHit: null,
        hitRecovery: false,
        applyWay: "NONE",
        parameters: { type: "TRUE", attack: { power } },
    });
    const output = damage.output(damage.formula(battle, request, null));
    const { value } = output;

    return damage.apply(
        {
            ...output,
            value:
                value === undefined
                    ? undefined
                    : { ...value, initial: decrease.fix(value.initial) },
        },
        { exclude: [], forbidden: new Set(["MISS", "BLOCKED"]) },
    ).state;
}

export function listener(original: Ref<Target>): Definition<object, Target> {
    return {
        id: "heartcandle/transfer",
        group: null,
        initialize: () => ({}),
        onEnable(battle, self) {
            return update(
                battle,
                self.ref.host,
                setHook(decrease.receiving, {
                    id: `@effect/${self.id}/transfer`,
                    priority: 0,
                    invoke(battle, context, value) {
                        if (
                            context.type !== "DAMAGE" ||
                            context.request.nature === "LOSS" ||
                            value.type === "CANCELLED" ||
                            value.amount <= 0
                        ) {
                            return { state: battle, value };
                        }

                        return {
                            state: transfer(battle, self.ref.host, original, value.amount),
                            value,
                        };
                    },
                }),
            );
        },
        onDisable: (battle, self) =>
            update(
                battle,
                self.ref.host,
                removeHook(decrease.receiving, `@effect/${self.id}/transfer`),
            ),
    };
}
