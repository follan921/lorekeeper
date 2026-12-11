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
