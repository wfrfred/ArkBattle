import { create as modifier } from "../../../../../core/common/modifier.js";
import * as actions from "../../../../../core/unit/capability/action/index.js";
import { setTiles } from "../../../../../core/unit/capability/range/index.js";
import type {
    Definition,
    SkillCapability,
} from "../../../../../core/unit/capability/skill/index.js";
import { compose, update } from "../../../../../core/unit/index.js";
import { resetAttack } from "../../../../common/actions/attack.js";
import * as startup from "../../../../common/actions/startup.js";
import { actionAttributes } from "../../../../common/capabilities.js";
import { create as createOperatorCard } from "../../../common/card.js";
import { baseUnit, type Operator } from "../../../common/unit.js";
import { eliteHitSp, fixedResistancePenetration } from "../module.js";
import { createNormal } from "./attack.js";
import { operatorId, type Parameters } from "./parameters.js";
import { createS1 } from "./s1.js";
import { createS2 } from "./s2.js";
import { createS3 } from "./s3.js";
import { talentHooks } from "./talent.js";

export type Hoolheyak = Operator & actions.ActionCapability<Hoolheyak> & SkillCapability<Hoolheyak>;

function combat({
    attributes,
    skill,
    silenceTicks,
}: Parameters): Pick<Hoolheyak["definition"], "action" | "skill"> {
    const action = {
        ...actionAttributes(attributes.attackSpeed, attributes.baseAttackTime),
        engagementAttack: null,
    };
    if (skill.type === "S1") {
        const replacement = createS1(skill, silenceTicks);

        return {
            action: { ...action, definitions: [replacement.action] },
            skill: { definition: replacement.skill },
        };
    }

    const normal = createNormal(silenceTicks);
    const begin = skill.type === "S3" ? startup.create("hoolheyak/startup", 8) : null;
    const attackDelayTicks = skill.type === "S2" ? 6 : 0;
    const attack =
        skill.type === "S2" ? createS2(skill, silenceTicks) : createS3(skill, silenceTicks);
    const expansion =
        skill.type === "S3"
            ? compose(
                  setTiles(skill.range),
                  actions.setIntervalContribution({
                      id: skill.id,
                      group: null,
                      value: [modifier({ addition: skill.intervalDelta })],
                  }),
              )
            : null;
    const definition: Definition<object, object, Hoolheyak> = {
        id: skill.id,
        sp: skill.sp,
        initialize: (state) => ({ state, value: {} }),
        activation: {
            trigger: "MANUAL",
            startup: begin?.id ?? null,
            requirement: skill.cost,
            cost: skill.cost,
            ignoreRestrictions: [],
            initialize: () => ({
                state: {},
                duration: { type: "TIME", durationTicks: skill.durationTicks },
            }),
            onStart(battle, host) {
                if (expansion !== null) {
                    battle = update(battle, host, expansion);
                }

                return resetAttack(battle, host, attack);
            },
            onEnd(battle, host) {
                if (expansion !== null) {
                    battle = update(
                        battle,
                        host,
                        compose(
                            setTiles(host.get(battle)!.definition.range.tiles),
                            actions.removeIntervalContribution(skill.id),
                        ),
                    );
                }

                return resetAttack(battle, host, normal);
            },
        },
    };

    return {
        action: {
            ...action,
            definitions: begin === null ? [normal, attack] : [normal, begin, attack],
            select(state, self) {
                const active = self.skill.activation;
                if (active === null) {
                    return { state, value: [normal.id] };
                }

                return {
                    state,
                    value: state.tick < active.startedAtTick + attackDelayTicks ? [] : [attack.id],
                };
            },
        },
        skill: { definition },
    };
}

export function create(parameters: Parameters) {
    return {
        ...baseUnit(operatorId, { base: "CASTER", sub: "CORE_CASTER" }, parameters),
        ...combat(parameters),
        hooks: talentHooks(parameters)
            .merge(fixedResistancePenetration(parameters.penetration))
            .merge(eliteHitSp(parameters.eliteHitSp)),
    } satisfies Hoolheyak["definition"];
}

export function createCard({ attributes: { cost, redeployTime }, position }: Parameters) {
    return createOperatorCard({ cost, redeployTime, placement: position });
}
