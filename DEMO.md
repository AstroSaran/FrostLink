# Codezilla demo plan · 2 minutes 35 seconds

Start a fresh shift from Demo mode. Keep reserve.cedar open in your editor and the FrostLink tab ready. Record only the app and the relevant source, keeping unrelated tabs and personal information out of view.

**0:00–0:20 · The decision**

A family of two is waiting outside Old Delhi Railway Station on a winter night. The nearest shelter appears to have room. Can the dispatcher trust that report? State that this is a simulation using historical Delhi shelter data.

**0:20–0:50 · Show why distance alone fails**

Open the urgent request. Point out the 0.29 km shelter with a stale report. Expand the exclusions and the score breakdown for the first eligible shelter. Explain that the ranking only considers candidates that satisfy the family's requirements.

**0:50–1:15 · Show AWS in the running app**

Show reserve.cedar and the visible Cedar version. Point out the report age, capacity and family checks. Reserve the beds and show the Cedar decision in Activity. Return to Dispatch. Explain that this is the local AWS open-source track.

**1:15–1:50 · Race for the last bed**

Run the conflict test. Two volunteers try the last bed. Show one reservation, one refusal and the suggested alternative. Explain that the database serializes writes and the second request checks the latest inventory.

**1:50–2:10 · A new request**

Enter “लाल किला के पास तीन लोग परिवार” in the phrase field, click Fill fields, verify three people and family space, and show the resulting matches. Call this keyword extraction. Use a typed phrase if microphone recognition is unavailable.

**2:10–2:28 · Keep the family together**

Open Plan queue and the four-bed example. Explain why the nearest eligible bed for a single traveller breaks up the only family-sized space. Show one versus four placements in this fixture.

**2:28–2:35 · Close**

Show how a simulated staff report changes availability in Shelters. Explain that the team would need verified partner updates and authenticated staff before field use.

## Submission draft

FrostLink helps a winter shelter dispatcher decide where a group can stay when the nearest vacancy report may be stale. We built a local prototype with a Delhi shelter sample, a request queue and an interactive map. AWS open-source Cedar checks freshness, group size and requested facilities before ranking and again at booking. Transactional storage prevents two volunteers from taking the same final bed. The conflict test shows the rejected request receiving an alternative. Our queue planner can preserve a scarce family room by comparing assignments across groups. In the four-bed simulation it places all four people, compared with one using nearest first. Availability, facilities and bookings are simulated. We used ChatGPT and OpenAI Codex for coding, testing and documentation.

Before submitting, review the implementation and AI disclosure, publish the event Git history, record a public or unlisted YouTube demo under three minutes, test both links while signed out and complete the single team entry. Check each member's AWS Builder Center student verification separately.
