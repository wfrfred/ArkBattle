import type { State } from "../../../../core/battle/index.js";
import * as targeting from "../../../../core/battle/targeting/index.js";
import { create as modifier } from "../../../../core/common/modifier.js";
import { ref, type Ref } from "../../../../core/common/ref.js";
import * as effects from "../../../../core/effect/index.js";
import { encourageImmunity } from "../../../../core/effects/attribute.js";
import { hasProfession, side } from "../../../../core/unit/capability/classification/index.js";
import * as offense from "../../../../core/unit/capability/offense/index.js";
import { isPresent } from "../../../../core/unit/capability/presence/index.js";
import { resolveRange } from "../../../../core/unit/capability/range/index.js";
import type {
    SkillCapability,
    ActivationDefinition,
} from "../../../../core/unit/capability/skill/index.js";
import { allowsRestrictions } from "../../../../core/unit/capability/targetable/capability.js";
import { living, type Vitality } from "../../../../core/unit/capability/vitality/index.js";
import { all, update, type Unit } from "../../../../core/unit/index.js";
import { value } from "../../../../data/blackboard.js";
import type { Talent } from "../../common/parameters/talent.js";
import type { Operator } from "../../common/unit.js";

export type Bard = Operator & SkillCapability<Bard>;

export type Song = ActivationDefinition<object, object, Bard>;

export type Coverage = (battle: State, source: Bard) => Iterable<Unit>;

export function initial(source: Ref<Unit>, scopes: effects.Initial["scopes"]): effects.Initial {
    return {
        source,
        scopes,
        expiration: { type: "INFINITE" },
        enabled: true,
        resistable: false,
        durable: false,
    };
}

export const nearby: Coverage = (battle, source) =>
    all(battle).filter(targeting.inRange(source.position, resolveRange(source)));

const ally = side("ALLY");
const standard = targeting.inCategories(["DEFAULT"]);

export function recipient(battle: State, source: Unit, target: Unit): target is Unit & Vitality {
    return (
        living(target) &&
        isPresent(target) &&
        ally(target) &&
        standard(target) &&
        allowsRestrictions(battle, source)(target)
    );
}

export function otherOperator(battle: State, source: Bard, target: Unit) {
    return (
        ref(source) !== ref(target) &&
        recipient(battle, source, target) &&
        hasProfession(target) &&
        target.definition.profession.base !== "TOKEN" &&
        target.definition.profession.base !== "TRAP"
    );
}

export function barX(talent: Talent) {
    return { minimum: value(talent.blackboard, "cnt"), attack: value(talent.blackboard, "atk") };
}

function ensemble(
    { minimum, attack }: ReturnType<typeof barX>,
    coverage: Coverage,
): effects.Definition<{ active: boolean }, Bard> {
    function check(battle: State, self: effects.Effect<{ active: boolean }, Bard>) {
        const host = self.ref.host;
        const source = host.get(battle)!;
        let count = 0;
        if (isPresent(source)) {
            for (const target of coverage(battle, source)) {
                if (otherOperator(battle, source, target) && ++count >= minimum) {
                    break;
                }
            }
        }

        const active = count >= minimum;
        if (active === self.state.active) {
            return battle;
        }

        battle = effects.setState(battle, ref(self), { active });
        const id = `@effect/${self.id}/attack`;

        return update(
            battle,
            host,
            active
                ? offense.setAttackContribution({
                      id,
                      group: null,
                      value: [modifier({ multiplier: attack })],
                  })
                : offense.removeAttackContribution(id),
        );
    }

    return {
        id: "bard/ensemble",
        group: null,
        initialize: () => ({ active: false }),
        onEnable: check,
        onTick: check,
        onDisable(battle, self) {
            battle = effects.setState(battle, ref(self), { active: false });

            return update(
                battle,
                self.ref.host,
                offense.removeAttackContribution(`@effect/${self.id}/attack`),
            );
        },
    };
}

export function enter(
    battle: State,
    host: Ref<Bard>,
    bonus: ReturnType<typeof barX> | null,
    coverage: Coverage,
) {
    battle = effects.install(battle, host, encourageImmunity, {
        ...initial(host, []),
        durable: true,
    }).state;

    return bonus === null
        ? battle
        : effects.install(battle, host, ensemble(bonus, coverage), initial(host, [])).state;
}
