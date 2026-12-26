import type { State as BattleState } from "arkbattle/core/battle/index.js";
import type { Deployment } from "arkbattle/core/battle/deployment/index.js";
import type { Ref } from "arkbattle/core/common/ref.js";
import type { JsonObject } from "arkbattle/data/json.js";
import type { PreparationArea } from "./board/area.js";

export const playerId = "player";

export function playerDeployment(battle: BattleState): Ref<Deployment> {
    const account = battle.deployments.keys().find((ref) => ref.id === playerId);
    if (!account) {
        throw new Error(`缺少部署账户 ${playerId}`);
    }
    return account;
}

export interface SandboxData {
    readonly version: string;
    readonly contentVersion: string;
    readonly deploymentLimit: number;
    readonly maps: readonly SandboxMap[];
    readonly bosses: readonly BossStage[];
    readonly summons: Readonly<Record<string, readonly string[]>>;
    readonly templates: readonly Template[];
    readonly groups: readonly EnemyGroup[];
    readonly enemies: readonly EnemyOption[];
    readonly allies: readonly UnitOption[];
    readonly power: Readonly<Record<string, number>>;
    readonly factors: Readonly<Record<string, number>>;
}

export interface WaveRow {
    readonly id: number;
    readonly enemyId: string;
    readonly level: number;
    readonly count: number;
    readonly time: number;
    readonly interval: number;
    readonly routeIndex: number;
}

export interface BossStage {
    readonly id: string;
    readonly label: string;
    readonly enemyId: string;
    readonly maxHp: number;
    readonly round: number;
    readonly rows: readonly WaveRow[];
    readonly branches: readonly string[];
    readonly branchEnemyIds: readonly string[];
    readonly devices: readonly string[];
    readonly notes: readonly string[];
}

export interface SandboxMap {
    readonly stageId: string;
    readonly bossMapId: string;
    readonly preparation: PreparationArea;
    readonly bossPreparation: PreparationArea;
    readonly id: string;
    readonly label: string;
    readonly weight: number;
    readonly notes: readonly string[];
}

export interface Template {
    readonly id: string;
    readonly round: number;
    readonly routes: readonly JsonObject[];
    readonly actions: readonly TemplateAction[];
}

export interface TemplateAction {
    readonly enemyId: string;
    readonly slot: "normal" | "elite" | "special" | null;
    readonly routeIndex: number;
    readonly count: number;
    readonly interval: number;
    readonly time: number;
}

export interface EnemyGroup {
    readonly id: string;
    readonly label: string;
    readonly weight: number;
    readonly firstHalf: boolean;
    readonly normal: readonly string[];
    readonly elite: readonly string[];
    readonly fly: boolean;
}

export interface UnitOption {
    readonly id: string;
    readonly label: string;
    readonly fly: boolean;
}

export interface EnemyOption extends UnitOption {
    readonly levels: readonly number[];
}
