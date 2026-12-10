import type { State as BattleState } from "../../../../../core/battle/index.js";
import { ref, type Ref } from "../../../../../core/common/ref.js";
import {
    install,
    remove,
    setState,
    type Definition,
    type Effect,
} from "../../../../../core/effect/index.js";
import { nextPeriodicTick, secondsToTicks } from "../../../../../core/tick.js";
import type * as actions from "../../../../../core/unit/capability/action/index.js";
import type { Vitality } from "../../../../../core/unit/capability/vitality/index.js";
import type { Unit } from "../../../../../core/unit/index.js";
import { installContact } from "../alchemy-unit.js";
import { dotContact } from "../dot.js";
import { createThrow, slowingDot } from "./field.js";
import type { Parameters } from "./parameters.js";
import { isHeavy, talentContacts } from "./talent.js";

type Recipient = Unit & Vitality;

interface HeavyState {
    readonly next: number;
    readonly child: Ref<Effect> | null;
}

const checkInterval = secondsToTicks(0.1);

function heavyDamage(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    attack: number,
): Definition<HeavyState, Recipient> {
    const heavy = slowingDot(
        "homebound/heavy-dot",
        attack * skill.heavyDamageScale,
        skill.intervalTicks,
        skill.moveSpeed,
    );

    function refresh(battle: BattleState, self: Effect<HeavyState, Recipient>, next: number) {
        const unit = self.ref.host.get(battle)!;
        let { child } = self.state;

        if (isHeavy(battle, unit, skill.massThreshold)) {
            if (child === null) {
                const installed = install(battle, self.ref.host, heavy, {
                    source: self.source,
                    scopes: [ref(self)],
                    resistable: false,
                    durable: false,
                    expiration: { type: "INFINITE" },
                    enabled: true,
                });
                battle = installed.state;
                child = installed.value;
            }
        } else if (child !== null) {
            battle = remove(battle, child, "CONDITION_ENDED");
            child = null;
        }

        return setState(battle, ref(self), { next, child });
    }

    return {
        id: "homebound/heavy-contact",
        group: null,
        initialize: (battle) => ({ next: battle.tick, child: null }),
        onEnable: (battle, self) => refresh(battle, self, battle.tick + checkInterval),
        onTick: (battle, self) =>
            battle.tick < self.state.next
                ? battle
                : refresh(
                      battle,
                      self,
                      nextPeriodicTick(self.state.next, battle.tick, checkInterval),
                  ),
        onDisable(battle, self) {
            const { child } = self.state;
            if (child !== null) {
                battle = remove(battle, child, "CONDITION_ENDED");
            }

            return setState(battle, ref(self), { ...self.state, child: null });
        },
    };
}

export function createS2(
    skill: Extract<Parameters["skill"], { type: "S2" }>,
    talent: Parameters["talent"],
    normal: Pick<actions.Definition, "id">,
) {
    return createThrow(
        skill,
        normal,
        "projectile_chr_hbound_s2",
        dotContact("homebound/dot", skill.damageScale, skill.intervalTicks),
        (battle, field, target) =>
            installContact(battle, field, target, heavyDamage(skill, field.state.attack)),
        ...talentContacts(talent),
    );
}
