import {
    initialCard,
    initialEffect,
    type InitialCard,
    type InitialEffect,
} from "@arkbattle/core/battle/index.js";
import type { TilePosition } from "@arkbattle/core/geometry/coordinate.js";
import { create as createOperatorCard } from "@arkbattle/content/operators/card.js";
import { createCard as createEyjafjallaCard } from "@arkbattle/content/operators/caster/core-caster/eyjafjalla/card.js";
import { flameBreath } from "@arkbattle/content/operators/caster/core-caster/eyjafjalla/talent.js";
import * as gravel from "@arkbattle/content/operators/specialist/executor/gravel/unit.js";
import type { Parameters as GravelParameters } from "@arkbattle/content/operators/specialist/executor/gravel/parameters.js";
import * as roberta from "@arkbattle/content/operators/supporter/artificer/roberta/unit.js";
import { tokenId as robertaMachineId, type Parameters as RobertaParameters } from "@arkbattle/content/operators/supporter/artificer/roberta/parameters.js";
import * as podenco from "@arkbattle/content/operators/supporter/decel-binder/podenco/unit.js";
import type { Parameters as PodencoParameters } from "@arkbattle/content/operators/supporter/decel-binder/podenco/parameters.js";
import * as cloudtrail from "@arkbattle/content/operators/specialist/skyranger/cloudtrail/unit.js";
import type { Parameters as CloudtrailParameters } from "@arkbattle/content/operators/specialist/skyranger/cloudtrail/parameters.js";
import * as utage from "@arkbattle/content/operators/guard/soloblade/utage/unit.js";
import type { Parameters as UtageParameters } from "@arkbattle/content/operators/guard/soloblade/utage/parameters.js";
import * as ethan from "@arkbattle/content/operators/specialist/ambusher/ethan/unit.js";
import type { Parameters as EthanParameters } from "@arkbattle/content/operators/specialist/ambusher/ethan/parameters.js";
import * as bubble from "@arkbattle/content/operators/defender/protector/bubble/unit.js";
import type { Parameters as BubbleParameters } from "@arkbattle/content/operators/defender/protector/bubble/parameters.js";
import * as cuora from "@arkbattle/content/operators/defender/protector/cuora/unit.js";
import type { Parameters as CuoraParameters } from "@arkbattle/content/operators/defender/protector/cuora/parameters.js";
import * as eyjafjalla from "@arkbattle/content/operators/caster/core-caster/eyjafjalla/unit.js";
import type { Parameters as EyjafjallaParameters } from "@arkbattle/content/operators/caster/core-caster/eyjafjalla/parameters.js";
import * as indigo from "@arkbattle/content/operators/caster/mystic-caster/indigo/unit.js";
import type { Parameters as IndigoParameters } from "@arkbattle/content/operators/caster/mystic-caster/indigo/parameters.js";
import * as frostleaf from "@arkbattle/content/operators/guard/lord/frostleaf/unit.js";
import type { Parameters as FrostleafParameters } from "@arkbattle/content/operators/guard/lord/frostleaf/parameters.js";
import * as earthspirit from "@arkbattle/content/operators/supporter/decel-binder/earthspirit/unit.js";
import type { Parameters as EarthspiritParameters } from "@arkbattle/content/operators/supporter/decel-binder/earthspirit/parameters.js";
import * as click from "@arkbattle/content/operators/caster/mech-accord-caster/click/unit.js";
import type { Parameters as ClickParameters } from "@arkbattle/content/operators/caster/mech-accord-caster/click/parameters.js";
import * as chestnut from "@arkbattle/content/operators/medic/wandering-medic/chestnut/unit.js";
import type { Parameters as ChestnutParameters } from "@arkbattle/content/operators/medic/wandering-medic/chestnut/parameters.js";
import * as jackie from "@arkbattle/content/operators/guard/fighter/jackie/unit.js";
import type { Parameters as JackieParameters } from "@arkbattle/content/operators/guard/fighter/jackie/parameters.js";
import * as estelle from "@arkbattle/content/operators/guard/centurion/estelle/unit.js";
import type { Parameters as EstelleParameters } from "@arkbattle/content/operators/guard/centurion/estelle/parameters.js";
import * as mousse from "@arkbattle/content/operators/guard/arts-fighter/mousse/unit.js";
import type { Parameters as MousseParameters } from "@arkbattle/content/operators/guard/arts-fighter/mousse/parameters.js";
import * as matterhorn from "@arkbattle/content/operators/defender/protector/matterhorn/unit.js";
import type { Parameters as MatterhornParameters } from "@arkbattle/content/operators/defender/protector/matterhorn/parameters.js";

export interface OperatorEntry {
    readonly id: string;
    readonly label: string;
    readonly card: InitialCard;
    readonly effects: readonly InitialEffect[];
    readonly attackRange: readonly TilePosition[];
    readonly skillRange?: readonly TilePosition[];
}

export interface ExtendedPool {
    readonly operators: readonly OperatorEntry[];
    readonly extraLabels: Readonly<Record<string, string>>;
    readonly extraAttackRanges: ReadonlyMap<string, readonly TilePosition[]>;
}

const gravelParams: GravelParameters = {
    "attributes": {
        "maxHp": 1880,
        "attack": 452,
        "defense": 335,
        "resistance": 0,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 0.93,
        "blockCapacity": 1,
        "cost": 5,
        "redeployTime": 16
    },
    "groupTags": [
        "kazimierz"
    ],
    "range": [
        [
            0,
            0
        ],
        [
            1,
            0
        ]
    ],
    "aura": {
        "defense": 0.08,
        "maxCost": 10
    },
    "refundRate": null,
    "redeployReduction": 0,
    "skill": {
        "id": "skchr_gravel_2",
        "durationTicks": 300,
        "effect": {
            "type": "BARRIER",
            "ratio": 2.5
        }
    }
};

const robertaParams: RobertaParameters = {
    "attributes": {
        "maxHp": 2470,
        "attack": 570,
        "defense": 485,
        "resistance": 0,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.5,
        "blockCapacity": 2,
        "cost": 15,
        "redeployTime": 66
    },
    "groupTags": [
        "columbia"
    ],
    "range": [
        [
            0,
            0
        ],
        [
            1,
            0
        ]
    ],
    "skill": {
        "id": "skchr_robrta_2",
        "sp": {
            "initial": 10,
            "capacity": 30,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "cost": 30,
        "trigger": "MANUAL",
        "durationTicks": 750,
        "defense": 0.8,
        "type": "MACHINE",
        "blockCapacity": 1,
        "recharge": 1
    },
    "machine": {
        "attributes": {
            "maxHp": 100,
            "attack": 100,
            "defense": 0,
            "resistance": 0,
            "recoverySpeed": 0,
            "attackSpeed": 100,
            "taunt": 0,
            "baseAttackTime": 1,
            "blockCapacity": 0,
            "cost": 5,
            "redeployTime": 15
        },
        "initialStock": 3,
        "stockLimit": 3,
        "activeLimit": 3,
        "defense": 0.33,
        "charges": 2,
        "durationTicks": 750,
        "range": [
            [
                0,
                0
            ],
            [
                1,
                0
            ]
        ]
    }
};

const podencoParams: PodencoParameters = {
    "attributes": {
        "maxHp": 1163,
        "attack": 563,
        "defense": 96,
        "resistance": 20,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.9,
        "blockCapacity": 1,
        "cost": 12,
        "redeployTime": 66
    },
    "groupTags": [
        "rhodes",
        "bolivar"
    ],
    "range": [
        [
            -1,
            1
        ],
        [
            0,
            1
        ],
        [
            1,
            1
        ],
        [
            2,
            1
        ],
        [
            -1,
            0
        ],
        [
            0,
            0
        ],
        [
            1,
            0
        ],
        [
            2,
            0
        ],
        [
            -1,
            -1
        ],
        [
            0,
            -1
        ],
        [
            1,
            -1
        ],
        [
            2,
            -1
        ]
    ],
    "slowTicks": 24,
    "gardener": {
        "attack": 0.11,
        "speed": 0
    },
    "recoverySpeed": 0,
    "skill": {
        "id": "skchr_podego_2",
        "sp": {
            "initial": 10,
            "capacity": 23,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "cost": 23,
        "trigger": "MANUAL",
        "type": "S2",
        "durationTicks": 180,
        "attackScale": 0.8
    }
};

const cloudtrailParams: CloudtrailParameters = {
    "attributes": {
        "maxHp": 2255,
        "attack": 752,
        "defense": 428,
        "resistance": 0,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.5,
        "blockCapacity": 2,
        "cost": 14,
        "redeployTime": 66
    },
    "groupTags": [
        "columbia"
    ],
    "range": [
        [
            0,
            0
        ],
        [
            1,
            0
        ],
        [
            2,
            0
        ]
    ],
    "groundDefense": 0.12,
    "airScale": 1.12,
    "skill": {
        "id": "skchr_ctrail_2",
        "sp": {
            "initial": 5,
            "capacity": 15,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "trigger": "MANUAL",
        "cost": 15,
        "durationTicks": 900,
        "attackBonus": 0.9,
        "range": [
            [
                0,
                1
            ],
            [
                1,
                1
            ],
            [
                2,
                1
            ],
            [
                0,
                0
            ],
            [
                1,
                0
            ],
            [
                2,
                0
            ],
            [
                3,
                0
            ],
            [
                0,
                -1
            ],
            [
                1,
                -1
            ],
            [
                2,
                -1
            ]
        ],
        "type": "S2",
        "groundLimit": 2,
        "totalLimit": 3,
        "sluggishTicks": 45
    }
};

const utageParams: UtageParameters = {
    "attributes": {
        "maxHp": 3444,
        "attack": 746,
        "defense": 352,
        "resistance": 0,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.2,
        "blockCapacity": 1,
        "cost": 22,
        "redeployTime": 60
    },
    "groupTags": [
        "higashi"
    ],
    "range": [
        [
            0,
            0
        ],
        [
            1,
            0
        ]
    ],
    "skill": {
        "id": "skchr_utage_2",
        "sp": {
            "initial": 0,
            "capacity": 0,
            "recovery": {
                "type": "NONE"
            },
            "recoverySpeed": {
                "default": 0,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "cost": 0,
        "trigger": "PASSIVE",
        "type": "LANDING",
        "durationTicks": 480,
        "attackBonus": 1.1,
        "hpLossRatio": 0.5
    },
    "heal": 70,
    "berserk": {
        "maxBonus": 100,
        "minHpRatio": 0.3
    },
    "shelter": null,
    "coldBlood": null
};

const ethanParams: EthanParameters = {
    "attributes": {
        "maxHp": 2130,
        "attack": 742,
        "defense": 337,
        "resistance": 30,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": -1,
        "baseAttackTime": 3.5,
        "blockCapacity": 0,
        "cost": 17,
        "redeployTime": 60
    },
    "range": [
        [
            -1,
            1
        ],
        [
            0,
            1
        ],
        [
            1,
            1
        ],
        [
            -1,
            0
        ],
        [
            0,
            0
        ],
        [
            1,
            0
        ],
        [
            2,
            0
        ],
        [
            -1,
            -1
        ],
        [
            0,
            -1
        ],
        [
            1,
            -1
        ]
    ],
    "groupTags": [
        "rhodes"
    ],
    "skill": {
        "id": "skchr_ethan_2",
        "sp": {
            "initial": 0,
            "capacity": 25,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "cost": 25,
        "trigger": "MANUAL",
        "type": "BIND",
        "durationTicks": 900,
        "attackBonus": 0.7,
        "talentScale": 3
    },
    "dodgeChance": 0.5,
    "talent": {
        "chance": 0.25,
        "bindTicks": 90
    },
    "slowScale": null
};

const bubbleParams: BubbleParameters = {
    "attributes": {
        "maxHp": 3416,
        "attack": 370,
        "defense": 745,
        "resistance": 0,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.2,
        "blockCapacity": 3,
        "cost": 19,
        "redeployTime": 60
    },
    "groupTags": [
        "sargon"
    ],
    "range": [
        [
            0,
            0
        ]
    ],
    "blockedDefense": 0,
    "talent": {
        "attackReduction": -0.08,
        "durationTicks": 150
    },
    "skill": {
        "id": "skchr_bubble_2",
        "sp": {
            "initial": 0,
            "capacity": 45,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "trigger": "MANUAL",
        "cost": 45,
        "durationTicks": 750,
        "defense": 1.2,
        "reflect": {
            "taunt": 1,
            "scale": 0.5
        }
    }
};

const cuoraParams: CuoraParameters = {
    "attributes": {
        "maxHp": 3105,
        "attack": 365,
        "defense": 792,
        "resistance": 0,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.2,
        "blockCapacity": 3,
        "cost": 19,
        "redeployTime": 60
    },
    "groupTags": [
        "columbia"
    ],
    "range": [
        [
            0,
            0
        ]
    ],
    "blockedDefense": 0,
    "defenseSpecialization": 0.12,
    "skill": {
        "id": "skchr_snakek_2",
        "sp": {
            "initial": 0,
            "capacity": 40,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "trigger": "MANUAL",
        "cost": 40,
        "durationTicks": 900,
        "defense": 1.3,
        "shell": {
            "blockCapacity": 1,
            "recoveryRatio": 0.03
        }
    }
};

const eyjafjallaParams: EyjafjallaParameters = {
    "groupTags": [
        "leithanien"
    ],
    "attributes": {
        "maxHp": 1743,
        "attack": 735,
        "defense": 122,
        "resistance": 20,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.6,
        "blockCapacity": 1,
        "cost": 21,
        "redeployTime": 70
    },
    "range": [
        [
            0,
            1
        ],
        [
            1,
            1
        ],
        [
            2,
            1
        ],
        [
            0,
            0
        ],
        [
            1,
            0
        ],
        [
            2,
            0
        ],
        [
            3,
            0
        ],
        [
            0,
            -1
        ],
        [
            1,
            -1
        ],
        [
            2,
            -1
        ]
    ],
    "skill": {
        "id": "skchr_amgoat_3",
        "sp": {
            "initial": 55,
            "capacity": 80,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "trigger": "MANUAL",
        "cost": 80,
        "type": "VOLCANO",
        "durationTicks": 450,
        "range": [
            [
                0,
                3
            ],
            [
                -1,
                2
            ],
            [
                0,
                2
            ],
            [
                1,
                2
            ],
            [
                -2,
                1
            ],
            [
                -1,
                1
            ],
            [
                0,
                1
            ],
            [
                1,
                1
            ],
            [
                2,
                1
            ],
            [
                -3,
                0
            ],
            [
                -2,
                0
            ],
            [
                -1,
                0
            ],
            [
                0,
                0
            ],
            [
                1,
                0
            ],
            [
                2,
                0
            ],
            [
                3,
                0
            ],
            [
                -2,
                -1
            ],
            [
                -1,
                -1
            ],
            [
                0,
                -1
            ],
            [
                1,
                -1
            ],
            [
                2,
                -1
            ],
            [
                -1,
                -2
            ],
            [
                0,
                -2
            ],
            [
                1,
                -2
            ],
            [
                0,
                -3
            ]
        ],
        "attackBonus": 1.3,
        "baseAttackTimeDelta": -1.1,
        "maxTargets": 6
    },
    "penetration": 0,
    "eliteHitSp": 0,
    "flameBreath": {
        "attackBonus": 0.14,
        "roster": false
    },
    "wildFire": {
        "spMin": 7,
        "spMax": 16,
        "maximizeOnElite": false,
        "factor": 0,
        "attackSpeedMin": 0,
        "attackSpeedMax": 0
    }
};

const indigoParams: IndigoParameters = {
    "attributes": {
        "maxHp": 1435,
        "attack": 1252,
        "defense": 117,
        "resistance": 20,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 3,
        "blockCapacity": 1,
        "cost": 21,
        "redeployTime": 66
    },
    "groupTags": [
        "iberia"
    ],
    "range": [
        [
            1,
            1
        ],
        [
            2,
            1
        ],
        [
            3,
            1
        ],
        [
            0,
            0
        ],
        [
            1,
            0
        ],
        [
            2,
            0
        ],
        [
            3,
            0
        ],
        [
            1,
            -1
        ],
        [
            2,
            -1
        ],
        [
            3,
            -1
        ]
    ],
    "skill": {
        "id": "skchr_indigo_2",
        "cost": 40,
        "sp": {
            "initial": 20,
            "capacity": 40,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "trigger": "MANUAL",
        "durationTicks": 600,
        "type": "LABYRINTH",
        "intervalScale": 0.6,
        "chanceScale": 3,
        "damageScale": 0.2,
        "damageInterval": 15
    },
    "maxEnergy": 3,
    "talent": {
        "chance": 0.2,
        "durationTicks": 120
    }
};

const frostleafParams: FrostleafParameters = {
    "attributes": {
        "maxHp": 2260,
        "attack": 660,
        "defense": 378,
        "resistance": 10,
        "recoverySpeed": 0,
        "attackSpeed": 108,
        "taunt": 0,
        "baseAttackTime": 1.3,
        "blockCapacity": 2,
        "cost": 16,
        "redeployTime": 60
    },
    "groupTags": [
        "rhodes",
        "columbia"
    ],
    "range": [
        [
            0,
            1
        ],
        [
            1,
            1
        ],
        [
            2,
            1
        ],
        [
            0,
            0
        ],
        [
            1,
            0
        ],
        [
            2,
            0
        ],
        [
            3,
            0
        ],
        [
            0,
            -1
        ],
        [
            1,
            -1
        ],
        [
            2,
            -1
        ]
    ],
    "baseAttackTimeDelta": 0.15,
    "rangedScale": 0.8,
    "artsScale": 0,
    "cold": null,
    "skill": {
        "id": "skchr_frostl_2",
        "sp": {
            "initial": 0,
            "capacity": 50,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "trigger": "MANUAL",
        "cost": 50,
        "moveSpeed": -0.5,
        "type": "S2",
        "speed": 50,
        "durationTicks": 750,
        "debuffTicks": 60,
        "bindChance": 0.4
    }
};

const earthspiritParams: EarthspiritParameters = {
    "attributes": {
        "maxHp": 1205,
        "attack": 551,
        "defense": 101,
        "resistance": 20,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.9,
        "blockCapacity": 1,
        "cost": 12,
        "redeployTime": 66
    },
    "groupTags": [
        "leithanien"
    ],
    "range": [
        [
            -1,
            1
        ],
        [
            0,
            1
        ],
        [
            1,
            1
        ],
        [
            2,
            1
        ],
        [
            -1,
            0
        ],
        [
            0,
            0
        ],
        [
            1,
            0
        ],
        [
            2,
            0
        ],
        [
            -1,
            -1
        ],
        [
            0,
            -1
        ],
        [
            1,
            -1
        ],
        [
            2,
            -1
        ]
    ],
    "slowTicks": 28,
    "skill": {
        "id": "skchr_skgoat_2",
        "sp": {
            "initial": 15,
            "capacity": 40,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "cost": 40,
        "trigger": "MANUAL",
        "durationTicks": 750,
        "type": "QUICKSAND",
        "interval": 42
    }
};

const clickParams: ClickParameters = {
    "attributes": {
        "maxHp": 1440,
        "attack": 375,
        "defense": 120,
        "resistance": 20,
        "recoverySpeed": 0,
        "attackSpeed": 106,
        "taunt": 0,
        "baseAttackTime": 1.3,
        "blockCapacity": 1,
        "cost": 18,
        "redeployTime": 60
    },
    "groupTags": [
        "rhodes"
    ],
    "range": [
        [
            0,
            1
        ],
        [
            1,
            1
        ],
        [
            2,
            1
        ],
        [
            0,
            0
        ],
        [
            1,
            0
        ],
        [
            2,
            0
        ],
        [
            3,
            0
        ],
        [
            0,
            -1
        ],
        [
            1,
            -1
        ],
        [
            2,
            -1
        ]
    ],
    "skill": {
        "id": "skchr_cammou_2",
        "cost": 45,
        "sp": {
            "initial": 20,
            "capacity": 45,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "trigger": "MANUAL",
        "durationTicks": 900,
        "attackBonus": 0.7,
        "type": "SYNCHRONIZED_ATTACK",
        "range": [
            [
                0,
                1
            ],
            [
                1,
                1
            ],
            [
                2,
                1
            ],
            [
                3,
                1
            ],
            [
                0,
                0
            ],
            [
                1,
                0
            ],
            [
                2,
                0
            ],
            [
                3,
                0
            ],
            [
                0,
                -1
            ],
            [
                1,
                -1
            ],
            [
                2,
                -1
            ],
            [
                3,
                -1
            ]
        ],
        "stunChance": 0.27,
        "stunTicks": 30
    },
    "attackSpeed": 12,
    "initialScale": 0.2,
    "scalePerStack": 0.15,
    "maxStacks": 6,
    "maxScale": 1.1
};

const chestnutParams: ChestnutParameters = {
    "attributes": {
        "maxHp": 1237,
        "attack": 439,
        "defense": 101,
        "resistance": 10,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 2.85,
        "blockCapacity": 1,
        "cost": 12,
        "redeployTime": 66
    },
    "groupTags": [
        "rhodes"
    ],
    "range": [
        [
            1,
            2
        ],
        [
            2,
            2
        ],
        [
            3,
            2
        ],
        [
            0,
            1
        ],
        [
            1,
            1
        ],
        [
            2,
            1
        ],
        [
            3,
            1
        ],
        [
            0,
            0
        ],
        [
            1,
            0
        ],
        [
            2,
            0
        ],
        [
            3,
            0
        ],
        [
            0,
            -1
        ],
        [
            1,
            -1
        ],
        [
            2,
            -1
        ],
        [
            3,
            -1
        ],
        [
            1,
            -2
        ],
        [
            2,
            -2
        ],
        [
            3,
            -2
        ]
    ],
    "ratio": 0.5,
    "groundScale": 1.23,
    "skill": {
        "id": "skchr_chnut_2",
        "sp": {
            "initial": 40,
            "capacity": 70,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "cost": 70,
        "trigger": "MANUAL",
        "type": "FOCUS",
        "duration": 35,
        "range": [
            [
                0,
                0
            ],
            [
                1,
                0
            ],
            [
                2,
                0
            ],
            [
                3,
                0
            ]
        ],
        "speed": 130,
        "repeatScale": 1.5
    }
};

const jackieParams: JackieParameters = {
    "attributes": {
        "maxHp": 2378,
        "attack": 610,
        "defense": 308,
        "resistance": 0,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 0.78,
        "blockCapacity": 1,
        "cost": 7,
        "redeployTime": 66
    },
    "groupTags": [
        "columbia"
    ],
    "range": [
        [
            0,
            0
        ],
        [
            1,
            0
        ]
    ],
    "skill": {
        "type": "FOCUS",
        "id": "skchr_jaksel_2",
        "sp": {
            "initial": 15,
            "capacity": 30,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "cost": 30,
        "trigger": "MANUAL",
        "durationTicks": 540,
        "attackScale": 1.6,
        "evadeChance": 0.7,
        "intervalScale": 0.5
    },
    "talent": {
        "evadeChance": 0.33,
        "attackSpeed": 12,
        "durationTicks": 150
    },
    "moduleEvadeChance": 0
};

const estelleParams: EstelleParameters = {
    "attributes": {
        "maxHp": 3050,
        "attack": 690,
        "defense": 315,
        "resistance": 0,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.2,
        "blockCapacity": 3,
        "cost": 20,
        "redeployTime": 66
    },
    "groupTags": [
        "sargon"
    ],
    "range": [
        [
            0,
            0
        ],
        [
            1,
            0
        ]
    ],
    "skill": {
        "id": "skchr_estell_2",
        "sp": {
            "initial": 10,
            "capacity": 20,
            "recovery": {
                "type": "HIT",
                "amount": 1
            },
            "recoverySpeed": {
                "default": 0,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "trigger": "MANUAL",
        "cost": 20,
        "durationTicks": 450,
        "attackBonus": 1.5,
        "healFree": true
    },
    "healing": {
        "range": [
            [
                -1,
                1
            ],
            [
                0,
                1
            ],
            [
                1,
                1
            ],
            [
                -1,
                0
            ],
            [
                0,
                0
            ],
            [
                1,
                0
            ],
            [
                -1,
                -1
            ],
            [
                0,
                -1
            ],
            [
                1,
                -1
            ]
        ],
        "ratio": 0.14
    },
    "protection": null
};

const mousseParams: MousseParameters = {
    "attributes": {
        "maxHp": 2345,
        "attack": 705,
        "defense": 392,
        "resistance": 15,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.25,
        "blockCapacity": 1,
        "cost": 18,
        "redeployTime": 66
    },
    "groupTags": [
        "victoria"
    ],
    "range": [
        [
            0,
            0
        ],
        [
            1,
            0
        ]
    ],
    "skill": {
        "type": "SCRATCH",
        "id": "skchr_frncat_1",
        "sp": {
            "initial": 0,
            "capacity": 4,
            "recovery": {
                "type": "ACTION",
                "amount": 1
            },
            "recoverySpeed": {
                "default": 0,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "cost": 4,
        "attack": 0.75,
        "reduction": -0.4,
        "debuffTicks": 150
    },
    "doubleChance": 0.23,
    "freeAttackSpeed": 0
};

const matterhornParams: MatterhornParameters = {
    "attributes": {
        "maxHp": 3870,
        "attack": 375,
        "defense": 670,
        "resistance": 5,
        "recoverySpeed": 0,
        "attackSpeed": 100,
        "taunt": 0,
        "baseAttackTime": 1.2,
        "blockCapacity": 3,
        "cost": 19,
        "redeployTime": 60
    },
    "groupTags": [
        "kjerag",
        "karlan"
    ],
    "range": [
        [
            0,
            0
        ]
    ],
    "resistanceBonus": 15,
    "skill": {
        "id": "skchr_yak_2",
        "sp": {
            "initial": 10,
            "capacity": 32,
            "recovery": {
                "type": "TIME"
            },
            "recoverySpeed": {
                "default": 1,
                "min": 0,
                "max": null
            },
            "recoveryMultiplier": {
                "default": 1,
                "min": 0,
                "max": null
            }
        },
        "trigger": "MANUAL",
        "cost": 32,
        "durationTicks": 900,
        "maxHpBonus": 0.5,
        "bonuses": {
            "type": "COLD_RESISTANCE",
            "defense": 0.3,
            "resistance": 1
        }
    }
};

export function createExtendedPool(): ExtendedPool {
    const operators: OperatorEntry[] = [
        {
            id: "char_237_gravel",
            label: "砾",
            card: initialCard({
                definition: createOperatorCard({
                    cost: gravelParams.attributes.cost,
                    redeployTime: gravelParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: gravel.create(gravelParams),
            }),
            effects: [],
            attackRange: gravelParams.range,
        },
        {
            id: "char_484_robrta",
            label: "罗比菈塔",
            card: initialCard({
                definition: createOperatorCard({
                    cost: robertaParams.attributes.cost,
                    redeployTime: robertaParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: roberta.create(robertaParams),
            }),
            effects: [],
            attackRange: robertaParams.range,
        },
        {
            id: "char_258_podego",
            label: "波登可",
            card: initialCard({
                definition: createOperatorCard({
                    cost: podencoParams.attributes.cost,
                    redeployTime: podencoParams.attributes.redeployTime,
                    placement: "RANGED",
                }),
                unitDefinition: podenco.create(podencoParams),
            }),
            effects: [],
            attackRange: podencoParams.range,
        },
        {
            id: "char_4165_ctrail",
            label: "云迹",
            card: initialCard({
                definition: createOperatorCard({
                    cost: cloudtrailParams.attributes.cost,
                    redeployTime: cloudtrailParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: cloudtrail.create(cloudtrailParams),
            }),
            effects: [],
            attackRange: cloudtrailParams.range,
            skillRange: cloudtrailParams.skill.range,
        },
        {
            id: "char_337_utage",
            label: "宴",
            card: initialCard({
                definition: createOperatorCard({
                    cost: utageParams.attributes.cost,
                    redeployTime: utageParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: utage.create(utageParams),
            }),
            effects: [],
            attackRange: utageParams.range,
        },
        {
            id: "char_355_ethan",
            label: "伊桑",
            card: initialCard({
                definition: createOperatorCard({
                    cost: ethanParams.attributes.cost,
                    redeployTime: ethanParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: ethan.create(ethanParams),
            }),
            effects: [],
            attackRange: ethanParams.range,
        },
        {
            id: "char_381_bubble",
            label: "泡泡",
            card: initialCard({
                definition: createOperatorCard({
                    cost: bubbleParams.attributes.cost,
                    redeployTime: bubbleParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: bubble.create(bubbleParams),
            }),
            effects: [],
            attackRange: bubbleParams.range,
        },
        {
            id: "char_150_snakek",
            label: "蛇屠箱",
            card: initialCard({
                definition: createOperatorCard({
                    cost: cuoraParams.attributes.cost,
                    redeployTime: cuoraParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: cuora.create(cuoraParams),
            }),
            effects: [],
            attackRange: cuoraParams.range,
        },
        {
            id: "char_180_amgoat",
            label: "艾雅法拉",
            card: initialCard({
                definition: createEyjafjallaCard(eyjafjallaParams),
                unitDefinition: eyjafjalla.create(eyjafjallaParams),
            }),
            effects: eyjafjallaParams.flameBreath?.roster
                ? [
                      initialEffect({
                          definition: flameBreath(eyjafjallaParams.flameBreath.attackBonus),
                          expiration: { type: "INFINITE" },
                          enabled: true,
                      }),
                  ]
                : [],
            attackRange: eyjafjallaParams.range,
            ...(eyjafjallaParams.skill.type === "VOLCANO"
                ? { skillRange: eyjafjallaParams.skill.range }
                : {}),
        },
        {
            id: "char_469_indigo",
            label: "深靛",
            card: initialCard({
                definition: createOperatorCard({
                    cost: indigoParams.attributes.cost,
                    redeployTime: indigoParams.attributes.redeployTime,
                    placement: "RANGED",
                }),
                unitDefinition: indigo.create(indigoParams),
            }),
            effects: [],
            attackRange: indigoParams.range,
        },
        {
            id: "char_193_frostl",
            label: "霜叶",
            card: initialCard({
                definition: createOperatorCard({
                    cost: frostleafParams.attributes.cost,
                    redeployTime: frostleafParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: frostleaf.create(frostleafParams),
            }),
            effects: [],
            attackRange: frostleafParams.range,
        },
        {
            id: "char_183_skgoat",
            label: "地灵",
            card: initialCard({
                definition: createOperatorCard({
                    cost: earthspiritParams.attributes.cost,
                    redeployTime: earthspiritParams.attributes.redeployTime,
                    placement: "RANGED",
                }),
                unitDefinition: earthspirit.create(earthspiritParams),
            }),
            effects: [],
            attackRange: earthspiritParams.range,
        },
        {
            id: "char_328_cammou",
            label: "卡达",
            card: initialCard({
                definition: createOperatorCard({
                    cost: clickParams.attributes.cost,
                    redeployTime: clickParams.attributes.redeployTime,
                    placement: "RANGED",
                }),
                unitDefinition: click.create(clickParams),
            }),
            effects: [],
            attackRange: clickParams.range,
            ...(clickParams.skill.type === "SYNCHRONIZED_ATTACK"
                ? { skillRange: clickParams.skill.range }
                : {}),
        },
        {
            id: "char_4041_chnut",
            label: "褐果",
            card: initialCard({
                definition: createOperatorCard({
                    cost: chestnutParams.attributes.cost,
                    redeployTime: chestnutParams.attributes.redeployTime,
                    placement: "RANGED",
                }),
                unitDefinition: chestnut.create(chestnutParams),
            }),
            effects: [],
            attackRange: chestnutParams.range,
            ...(chestnutParams.skill.type === "FOCUS"
                ? { skillRange: chestnutParams.skill.range }
                : {}),
        },
        {
            id: "char_347_jaksel",
            label: "杰克",
            card: initialCard({
                definition: createOperatorCard({
                    cost: jackieParams.attributes.cost,
                    redeployTime: jackieParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: jackie.create(jackieParams),
            }),
            effects: [],
            attackRange: jackieParams.range,
        },
        {
            id: "char_127_estell",
            label: "艾丝黛尔",
            card: initialCard({
                definition: createOperatorCard({
                    cost: estelleParams.attributes.cost,
                    redeployTime: estelleParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: estelle.create(estelleParams),
            }),
            effects: [],
            attackRange: estelleParams.range,
        },
        {
            id: "char_185_frncat",
            label: "慕斯",
            card: initialCard({
                definition: createOperatorCard({
                    cost: mousseParams.attributes.cost,
                    redeployTime: mousseParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: mousse.create(mousseParams),
            }),
            effects: [],
            attackRange: mousseParams.range,
        },
        {
            id: "char_199_yak",
            label: "角峰",
            card: initialCard({
                definition: createOperatorCard({
                    cost: matterhornParams.attributes.cost,
                    redeployTime: matterhornParams.attributes.redeployTime,
                    placement: "MELEE",
                }),
                unitDefinition: matterhorn.create(matterhornParams),
            }),
            effects: [],
            attackRange: matterhornParams.range,
        },
    ];

    return {
        operators,
        extraLabels: { [robertaMachineId]: "造型仪" },
        extraAttackRanges: new Map<string, readonly TilePosition[]>([
            [robertaMachineId, robertaParams.machine.range],
        ]),
    };
}
