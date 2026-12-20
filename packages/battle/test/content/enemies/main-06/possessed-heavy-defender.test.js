// Contract: [Possessed Heavy Defender](../../../../../../docs/content/enemies/main-06/possessed-heavy-defender.md).
import { test } from "node:test";
import { createEnemyResolver } from "../../../../dist/content/enemies/catalog.js";
import { battle } from "../../../helpers/battle.js";
import { enemyDatabase } from "../../../helpers/enemy-database.js";
import { advanceTo, near } from "../../../helpers/scenario.js";
import { spawn } from "../../../helpers/unit.js";
import { damage, parameters } from "../../../helpers/vitality.js";

test("Possessed Heavy Defender regenerates 200 HP per second", () => {
    const { definition } = createEnemyResolver(enemyDatabase)({
        id: "enemy_1061_zomshd", level: 0, overwrittenData: null,
    });
    const plan = { startPosition: [0, 1], destination: { type: "MOVE", position: [6, 1] }, checkpoints: [] };
    const defender = spawn(battle(), definition, plan.startPosition, {
        locomotion: { mode: "WALK" },
        facing: { direction: "RIGHT" },
        route: { plan, offset: [0, 0] },
    });
    const wounded = damage(defender.state, {
        source: null, target: defender.ref, attackHit: null, parameters: parameters(250, "TRUE"),
    }).state;
    const recovered = advanceTo(wounded, wounded.tick + 30);
    near(defender.ref.get(recovered).vitality.health.hp - defender.ref.get(wounded).vitality.health.hp, 200);
});
