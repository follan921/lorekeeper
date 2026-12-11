import type { WorkspaceState } from "./types";

// Pre-seeded judge demo dataset: "The Forged Crown".
// Episodes 1-5 are already analyzed (entities + state logs below), so a judge
// can run the Episode 6 consistency check within seconds, with no sign-up.
// Episode summaries and quotes are original demo seed data written for this
// hackathon entry.

export const EPISODE_6_DRAFT =
  "Episode 6: Midnight at the Iron Gate. Rain poured over the cobblestones as three assassins lunged from the shadows. Without hesitating, Julian drew his heavy broadsword with his right hand, parrying the lethal strike with a single fluid motion. When Captain Mira arrived with the city guard, Julian stepped forward and held up his hand, letting the moonlight glint off the Royal Signet Ring on his finger. Mira immediately dropped to one knee and bowed her head. 'Your Highness,' she whispered, 'we have been awaiting your return to the capital.'";

export function seedWorkspace(): WorkspaceState {
  const projectId = "proj-forged-crown";

  return {
    project: {
      id: projectId,
      title: "The Forged Crown",
      genre: "Royal Intrigue & Dark Fantasy",
      worldRules:
        "Magic is extinct; injuries heal at realistic human speed; only bloodline heirs can wear the Royal Signet Ring.",
      isDemo: true,
      owner: null,
    },
    chapters: [
      {
        id: "ch-1",
        projectId,
        chapterNumber: 1,
        title: "The Blacksmith of Millbrook",
        rawText:
          "No one in Millbrook asked why the new blacksmith never removed the ring he kept hidden on a cord beneath his shirt. Julian Vale shod horses, mended ploughs, and kept his head down whenever the city guard rode through.",
        summary:
          "Julian Vale, secretly the exiled Crown Prince, lives undercover as a village blacksmith. He keeps the Royal Signet Ring hidden on a cord beneath his shirt.",
        timelineMarker: "Day 1",
      },
      {
        id: "ch-2",
        projectId,
        chapterNumber: 2,
        title: "The Captain's Inspection",
        rawText:
          "Captain Mira Thorne watched the blacksmith work and found nothing to fault. 'A loyal commoner,' she told her sergeant. 'Millbrook is lucky to have him.'",
        summary:
          "Captain Mira Thorne inspects Millbrook and meets Julian. She believes he is merely a loyal commoner blacksmith.",
        timelineMarker: "Day 4",
      },
      {
        id: "ch-3",
        projectId,
        chapterNumber: 3,
        title: "Ambush at Blackwater Bridge",
        rawText:
          "The iron mace came down on Julian's right arm with a sound like green wood snapping. By nightfall the village healer had bound the shattered arm in a wooden splint. 'You will not lift so much as a hammer with that hand for two moons,' she said.",
        summary:
          "Assassins ambush Julian at Blackwater Bridge. His right arm is shattered by an iron mace and bound in a wooden splint, completely unusable.",
        timelineMarker: "Day 9",
      },
      {
        id: "ch-4",
        projectId,
        chapterNumber: 4,
        title: "The Rose Inn",
        rawText:
          "Julian slept feverish at the Rose Inn, his saddlebag by the door. He did not see Lady Evelyn Vance slip the Royal Signet Ring from its pocket, nor hear the soft click of the latch as she left.",
        summary:
          "While Julian recovers at the Rose Inn, Lady Evelyn Vance steals the Royal Signet Ring from his saddlebag. The ring is now in her possession.",
        timelineMarker: "Day 12",
      },
      {
        id: "ch-5",
        projectId,
        chapterNumber: 5,
        title: "What the Captain Believes",
        rawText:
          "'The blacksmith saved my patrol with one good arm and a borrowed spear,' Mira told the council. 'He is a loyal commoner, nothing more. I would stake my commission on it.'",
        summary:
          "Mira defends Julian before the council. She still believes he is merely a loyal commoner blacksmith and has no knowledge that he is the exiled Crown Prince.",
        timelineMarker: "Day 15",
      },
    ],
    entities: [
      {
        id: "ent-julian",
        projectId,
        name: "Julian Vale",
        entityType: "CHARACTER",
        canonicalState: JSON.stringify({
          role: "Exiled Crown Prince living undercover as a village blacksmith",
          injury:
            "Right arm shattered by an iron mace during the ambush at Blackwater Bridge; arm is bound in a wooden splint and completely unusable.",
          injuredLimb: "right arm",
          limbUsable: false,
          injuryChapter: 3,
          possessions: [],
          secretIdentity: "Exiled Crown Prince",
        }),
      },
      {
        id: "ent-mira",
        projectId,
        name: "Captain Mira Thorne",
        entityType: "CHARACTER",
        canonicalState: JSON.stringify({
          role: "Commander of the City Watch",
          belief:
            "Believes Julian is merely a loyal commoner blacksmith; has NO knowledge that Julian is the exiled Crown Prince.",
          knowsSecrets: [],
          doesNotKnow: ["Julian is the exiled Crown Prince"],
          knowledgeChapter: 5,
        }),
      },
      {
        id: "ent-evelyn",
        projectId,
        name: "Lady Evelyn Vance",
        entityType: "CHARACTER",
        canonicalState: JSON.stringify({
          role: "Courtier and thief",
          possessions: ["The Royal Signet Ring"],
        }),
      },
      {
        id: "ent-ring",
        projectId,
        name: "The Royal Signet Ring",
        entityType: "ITEM",
        canonicalState: JSON.stringify({
          significance: "Proof of royal bloodline; only bloodline heirs can wear it",
          holder: "Lady Evelyn Vance",
          holderChapter: 4,
          history:
            "Stolen from Julian's saddlebag by Lady Evelyn Vance at the Rose Inn; currently in Lady Vance's possession.",
        }),
      },
      {
        id: "ent-secret",
        projectId,
        name: "Julian's Royal Identity",
        entityType: "SECRET",
        canonicalState: JSON.stringify({
          secret: "Julian Vale is the exiled Crown Prince",
          knownBy: ["Julian Vale"],
          unknownTo: ["Captain Mira Thorne"],
          secretChapter: 5,
          coverAddress: "Blacksmith",
          neutralLine:
            "Blacksmith, the patrol owes you its thanks. Millbrook is lucky to have you.",
        }),
      },
      {
        id: "ent-bridge",
        projectId,
        name: "Blackwater Bridge",
        entityType: "LOCATION",
        canonicalState: JSON.stringify({
          note: "Site of the Ep 3 ambush where Julian's right arm was shattered.",
        }),
      },
    ],
    stateLogs: [
      {
        id: "log-1",
        entityId: "ent-julian",
        chapterId: "ch-1",
        chapterNumber: 1,
        stateChange:
          "Established undercover as a village blacksmith; keeps the Royal Signet Ring hidden.",
        evidenceQuote:
          "Julian Vale shod horses, mended ploughs, and kept his head down whenever the city guard rode through.",
      },
      {
        id: "log-2",
        entityId: "ent-mira",
        chapterId: "ch-2",
        chapterNumber: 2,
        stateChange:
          "Meets Julian and concludes he is a loyal commoner blacksmith.",
        evidenceQuote:
          "'A loyal commoner,' she told her sergeant. 'Millbrook is lucky to have him.'",
      },
      {
        id: "log-3",
        entityId: "ent-julian",
        chapterId: "ch-3",
        chapterNumber: 3,
        stateChange:
          "Right arm shattered by an iron mace at Blackwater Bridge; bound in a wooden splint and completely unusable.",
        evidenceQuote:
          "'You will not lift so much as a hammer with that hand for two moons,' she said.",
      },
      {
        id: "log-4",
        entityId: "ent-ring",
        chapterId: "ch-4",
        chapterNumber: 4,
        stateChange:
          "Stolen from Julian's saddlebag by Lady Evelyn Vance at the Rose Inn; now in Lady Vance's possession.",
        evidenceQuote:
          "He did not see Lady Evelyn Vance slip the Royal Signet Ring from its pocket.",
      },
      {
        id: "log-5",
        entityId: "ent-evelyn",
        chapterId: "ch-4",
        chapterNumber: 4,
        stateChange: "Now possesses the Royal Signet Ring.",
        evidenceQuote:
          "He did not see Lady Evelyn Vance slip the Royal Signet Ring from its pocket.",
      },
      {
        id: "log-6",
        entityId: "ent-mira",
        chapterId: "ch-5",
        chapterNumber: 5,
        stateChange:
          "Publicly defends Julian as a loyal commoner; still has no knowledge of his royal identity.",
        evidenceQuote:
          "'He is a loyal commoner, nothing more. I would stake my commission on it.'",
      },
      {
        id: "log-7",
        entityId: "ent-secret",
        chapterId: "ch-5",
        chapterNumber: 5,
        stateChange:
          "Secret intact: Captain Mira Thorne does not know Julian is the exiled Crown Prince.",
        evidenceQuote:
          "'He is a loyal commoner, nothing more. I would stake my commission on it.'",
      },
    ],
    alerts: [],
  };
}

// ---------------------------------------------------------------------------
// Chinese sample dataset: 《凤印失窃夜》 (short-drama style).
// Mirrors the English structure exactly: Ep 3 physical-state fact (right
// wrist shattered, splinted, unusable), Ep 4 item-ownership fact (凤印
// stolen, now held by 柳如烟), Ep 5 secret-knowledge fact (陆衡 believes
// 沈清鸢 is merely an embroiderer). The Episode 6 draft hides the same
// three contradiction types for the engine to catch.
// ---------------------------------------------------------------------------

export type SampleId = "en" | "zh";

export const SAMPLES: { id: SampleId; label: string }[] = [
  { id: "en", label: "EN: The Forged Crown" },
  { id: "zh", label: "中文短剧: 《凤印失窃夜》" },
];

export const EPISODE_6_DRAFT_ZH =
  "第六集：夜闯绣坊。雨打芭蕉，黑衣人破窗而入。沈清鸢毫不犹豫，右手拔剑出鞘，一剑荡开刺客的刀锋。陆衡带禁军赶到时，沈清鸢从袖中取出凤印，高高举起，凤印在烛光下熠熠生辉。陆衡当即单膝跪下，低头行礼。“殿下，”他低声道，“臣等恭迎您回宫。”";

export const EPISODE_6_DRAFTS: Record<SampleId, string> = {
  en: EPISODE_6_DRAFT,
  zh: EPISODE_6_DRAFT_ZH,
};

export function seedWorkspaceFor(sample: SampleId): WorkspaceState {
  return sample === "zh" ? seedWorkspaceZh() : seedWorkspace();
}

function seedWorkspaceZh(): WorkspaceState {
  const projectId = "proj-phoenix-seal";

  return {
    project: {
      id: projectId,
      title: "凤印失窃夜",
      genre: "古装短剧 · 宫廷悬疑",
      worldRules:
        "无神怪法术；伤势按常人速度恢复；凤印唯前朝皇室血脉可持，见印如见长公主。",
      isDemo: true,
      owner: null,
    },
    chapters: [
      {
        id: "zh-ch-1",
        projectId,
        chapterNumber: 1,
        title: "绣坊新来的绣娘",
        rawText:
          "没人问绣坊新来的绣娘为何从不离身一只旧荷包。沈清鸢白日绣花，夜里把凤印藏在枕下，听见巡夜的梆子声便屏住呼吸。",
        summary:
          "沈清鸢实为前朝长公主，隐姓埋名藏身绣坊做绣娘，凤印一直贴身藏着。",
        timelineMarker: "第1天",
      },
      {
        id: "zh-ch-2",
        projectId,
        chapterNumber: 2,
        title: "禁军统领查坊",
        rawText:
          "禁军统领陆衡巡查绣坊，目光在沈清鸢身上停了一瞬，又移开。“一个本分的绣娘罢了。”他对副将说。",
        summary:
          "禁军统领陆衡查坊时见过沈清鸢，只当她是个本分的绣娘，毫无怀疑。",
        timelineMarker: "第4天",
      },
      {
        id: "zh-ch-3",
        projectId,
        chapterNumber: 3,
        title: "朱雀桥遇袭",
        rawText:
          "铁棍砸在沈清鸢右腕上，骨裂声清脆可闻。当夜郎中用夹板把她右臂固定好，叮嘱道：“两个月内，这只手连针都拿不稳，更别说使力。”",
        summary:
          "沈清鸢在朱雀桥遇袭，右腕被铁棍砸至骨裂，右臂由夹板固定，完全不能用力。",
        timelineMarker: "第9天",
      },
      {
        id: "zh-ch-4",
        projectId,
        chapterNumber: 4,
        title: "沉香亭夜宴",
        rawText:
          "沈清鸢带伤赴沉香亭夜宴，荷包放在案边。她没看见柳如烟指尖一挑，凤印便滑进了对方的袖中。",
        summary:
          "沉香亭夜宴上，柳如烟趁沈清鸢不备偷走了凤印，凤印如今在柳如烟手中。",
        timelineMarker: "第12天",
      },
      {
        id: "zh-ch-5",
        projectId,
        chapterNumber: 5,
        title: "统领的担保",
        rawText:
          "陆衡在御前回话：“绣坊那个沈姑娘，一只手吊着夹板还替禁军指了路。她就是个本分的绣娘，臣愿以项上人头担保。”",
        summary:
          "陆衡在御前为沈清鸢担保，仍认定她只是个本分的绣娘，全然不知她是前朝长公主。",
        timelineMarker: "第15天",
      },
    ],
    entities: [
      {
        id: "zh-ent-qingyuan",
        projectId,
        name: "沈清鸢",
        entityType: "CHARACTER",
        canonicalState: JSON.stringify({
          role: "前朝长公主，隐姓埋名藏身绣坊做绣娘",
          injury:
            "朱雀桥遇袭时右腕被铁棍砸至骨裂，右臂由夹板固定，完全不能用力。",
          injuredLimb: "right arm",
          limbUsable: false,
          injuryChapter: 3,
          possessions: [],
          secretIdentity: "前朝长公主",
        }),
      },
      {
        id: "zh-ent-luheng",
        projectId,
        name: "陆衡",
        entityType: "CHARACTER",
        canonicalState: JSON.stringify({
          role: "禁军统领",
          belief: "认定沈清鸢只是个本分的绣娘，全然不知她是前朝长公主。",
          knowsSecrets: [],
          doesNotKnow: ["沈清鸢的前朝长公主身份"],
          knowledgeChapter: 5,
        }),
      },
      {
        id: "zh-ent-ruyan",
        projectId,
        name: "柳如烟",
        entityType: "CHARACTER",
        canonicalState: JSON.stringify({
          role: "尚宫，工于心计",
          possessions: ["凤印"],
        }),
      },
      {
        id: "zh-ent-seal",
        projectId,
        name: "凤印",
        entityType: "ITEM",
        canonicalState: JSON.stringify({
          significance: "前朝皇室信物，见印如见长公主",
          holder: "柳如烟",
          holderChapter: 4,
          history: "沉香亭夜宴上被柳如烟偷走，如今在柳如烟手中。",
        }),
      },
      {
        id: "zh-ent-secret",
        projectId,
        name: "沈清鸢的真实身份",
        entityType: "SECRET",
        canonicalState: JSON.stringify({
          secret: "沈清鸢是前朝长公主",
          knownBy: ["沈清鸢"],
          unknownTo: ["陆衡"],
          secretChapter: 5,
          coverAddress: "沈姑娘",
          neutralLine: "沈姑娘，今夜多亏你了，绣坊上下都记着这份情。",
        }),
      },
      {
        id: "zh-ent-bridge",
        projectId,
        name: "朱雀桥",
        entityType: "LOCATION",
        canonicalState: JSON.stringify({
          note: "第3集遇袭之地，沈清鸢右腕在此被砸至骨裂。",
        }),
      },
    ],
    stateLogs: [
      {
        id: "zh-log-1",
        entityId: "zh-ent-qingyuan",
        chapterId: "zh-ch-1",
        chapterNumber: 1,
        stateChange: "隐姓埋名藏身绣坊做绣娘，凤印贴身藏着。",
        evidenceQuote: "沈清鸢白日绣花，夜里把凤印藏在枕下。",
      },
      {
        id: "zh-log-2",
        entityId: "zh-ent-luheng",
        chapterId: "zh-ch-2",
        chapterNumber: 2,
        stateChange: "查坊时见过沈清鸢，只当她是个本分的绣娘。",
        evidenceQuote: "“一个本分的绣娘罢了。”他对副将说。",
      },
      {
        id: "zh-log-3",
        entityId: "zh-ent-qingyuan",
        chapterId: "zh-ch-3",
        chapterNumber: 3,
        stateChange: "朱雀桥遇袭，右腕骨裂，右臂由夹板固定，完全不能用力。",
        evidenceQuote: "“两个月内，这只手连针都拿不稳，更别说使力。”",
      },
      {
        id: "zh-log-4",
        entityId: "zh-ent-seal",
        chapterId: "zh-ch-4",
        chapterNumber: 4,
        stateChange: "沉香亭夜宴上被柳如烟偷走，如今在柳如烟手中。",
        evidenceQuote: "她没看见柳如烟指尖一挑，凤印便滑进了对方的袖中。",
      },
      {
        id: "zh-log-5",
        entityId: "zh-ent-ruyan",
        chapterId: "zh-ch-4",
        chapterNumber: 4,
        stateChange: "如今持有凤印。",
        evidenceQuote: "她没看见柳如烟指尖一挑，凤印便滑进了对方的袖中。",
      },
      {
        id: "zh-log-6",
        entityId: "zh-ent-luheng",
        chapterId: "zh-ch-5",
        chapterNumber: 5,
        stateChange: "在御前为沈清鸢担保，仍认定她只是个本分的绣娘。",
        evidenceQuote: "“她就是个本分的绣娘，臣愿以项上人头担保。”",
      },
      {
        id: "zh-log-7",
        entityId: "zh-ent-secret",
        chapterId: "zh-ch-5",
        chapterNumber: 5,
        stateChange: "秘密未泄：陆衡全然不知沈清鸢是前朝长公主。",
        evidenceQuote: "“她就是个本分的绣娘，臣愿以项上人头担保。”",
      },
    ],
    alerts: [],
  };
}
