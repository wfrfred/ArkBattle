import { cardForUnit } from "../../../../../core/battle/deployment/index.js";
import { install, ref, type Definition, type Group } from "../../../../../core/effect/index.js";
import type { Definition as SkillDefinition } from "../../../../../core/unit/capability/skill/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import type { FieldHost } from "../aura.js";
import type { Parameters } from "./parameters.js";
import type { Pramanix } from "./unit.js";

export const sourcePartition: NonNullable<Group["partition"]> = (battle, source) =>
    source === null ? null : (cardForUnit(battle, source) ?? source);

export function createAuraSkill<S extends object>(
    skill: Pick<Parameters["skill"], "id" | "sp" | "cost" | "durationTicks">,
    field: Definition<S, FieldHost>,
    normal: string,
    special: string,
) {
    return {
        id: skill.id,
        sp: skill.sp,
        initialize: (battle) => ({ state: battle, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host, active) {
                battle = install(battle, host, field, {
                    source: host,
                    scopes: [ref(active)],
                    expiration: { type: "INFINITE" },
                    enabled: true,
                    resistable: false,
                    durable: false,
                }).state;

                return ref(active).get(battle)?.lifecycle === "ACTIVE"
                    ? resetAttack(battle, host, special)
                    : battle;
            },
            onEnd: (battle, host) => resetAttack(battle, host, normal),
        },
    } satisfies SkillDefinition<object, object, Pramanix>;
}
