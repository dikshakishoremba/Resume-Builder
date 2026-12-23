# Architecture decisions: Career Graph Resume Builder

A record of each decision, why it was made, and what was considered instead. New decisions get added at the bottom; old ones are never deleted, only marked "replaced by #N".

---

## 1. Product hypothesis

**Hypothesis:** a job seeker's experience stored as a graph (roles → accomplishments → skills) produces better-targeted resumes than the same experience stored as plain text, because the graph can follow a path *from* a job's requirements *back to* the evidence and see story threads that run across roles.

**How we'll know:** blind comparison of graph-built vs. text-only resumes for the same person and job (recruiter rating + ATS keyword match). Planned after Milestone 3.

---

## 2. One Next.js app for both frontend and API

**Decision:** Next.js (App Router, TypeScript). Pages and API routes live in one project.

**Why:** one codebase, one deploy (Vercel free tier), one language. For a solo builder, the fewer moving parts the better.

**Considered:** separate React frontend + Express backend (more wiring, two deploys); Python FastAPI backend (would split the codebase across two languages).

---

## 3. Neo4j AuraDB as the database

**Decision:** Neo4j AuraDB Free, accessed with the official `neo4j-driver`.

**Why:** the core question, "for this job requirement, which skills does it need, which accomplishments prove them, and which roles were they in?", is a *path*. In Cypher that's one line:

```cypher
(req)-[:NEEDS]->(skill)<-[:DEMONSTRATES]-(acc)<-[:ACHIEVED]-(role)
```

In a table database like Postgres, the same question needs 3–4 joins through link tables, and it gets harder with every new kind of relationship.

**Considered:** Postgres with link tables (fine at this size, but hides the idea we're testing); a JSON file per user (no cross-user queries later).

**Trade-off:** one more service to set up, and Cypher is a new language to learn.

---

## 4. The graph model

```
(:Person {userId})-[:HELD_ROLE]->(:Role)-[:AT]->(:Organization)
                                  (:Role)-[:FOR_CLIENT]->(:Organization)
                                  (:Role)-[:IN_DOMAIN]->(:Domain)
                                  (:Role)-[:ACHIEVED]->(:Accomplishment)
(:Accomplishment)-[:DEMONSTRATES {weight, reason}]->(:Skill)
(:Accomplishment)-[:USED]->(:Tool)
(:Person)-[:STUDIED]->(:Education)
```

Key choices:

- **Accomplishments are their own nodes,** not text inside a role. Each one can then link to several skills and be picked for a resume on its own.
- **Skill, Organization, Domain and Tool are shared by everyone.** Two users who both "worked with Johnson & Johnson" point at the same node. Milestone 2 adds job descriptions on the same Skill nodes, which is what makes matching possible.
- **Person, Role, Accomplishment and Education belong to one user.** Their ids are prefixed with the user id.
- **Facts about a relationship live on the relationship.** `DEMONSTRATES` carries `weight` (2 = direct proof, 1 = supporting) and `reason` (why). Order and dates live on the Role as `start`/`end`, not in relationship names like "Experience 2".
- **Rebuilding replaces the profile.** Saving deletes the user's old roles and accomplishments and writes the new ones in one transaction. Simple and always consistent. Milestone 4 (interview) will switch to editing single accomplishments. *(Replaced by #18: new wins are added to the graph; a full rebuild becomes an explicit action.)*

---

## 5. A fixed list of skills (taxonomy)

**Decision:** 34 canonical skills in `lib/skills.ts`. The AI may only use ids from this list.

**Why:** the whole idea depends on shared skill nodes. If the AI invented a new skill name for every phrase ("worked across teams", "partnered with engineering"), nothing would connect and no story threads would appear.

**Trade-off:** some nuance is lost, and the list needs care as the product grows. Ids never change once in use; names can.

**Later:** let the AI *propose* new skills, which we review before adding.

---

## 6. Claude reads the plain language, forced into a fixed shape

**Decision:** one Claude API call per extraction. We give Claude a single "tool" whose input schema is our `Extraction` schema (`lib/schema.ts`) and force it to call that tool.

**Why:** a forced tool call is the most reliable way to get exact JSON back. The same zod schema also validates the answer before saving and gives TypeScript types to the rest of the app, so there's one source of truth.

**Honesty rules in the prompt:** never invent numbers or outcomes; keep ownership honest from the person's own verbs (led / contributed / supported); list what's missing instead of filling it in; flag contradictions as notes.

**Model:** `claude-sonnet-5-5` by default (good quality for the cost), overridable with `ANTHROPIC_MODEL`.

---

## 7. Anonymous users for now

**Decision:** no login. Each browser gets a random id in an http-only cookie (`cg_uid`), and that id owns the person's graph.

**Why:** lets anyone try it with zero friction, which is what a prototype needs. Adding real accounts later only changes how `userId` is obtained (`lib/user.ts`); the graph model stays the same.

**Trade-off:** clearing cookies or switching browsers loses access to your graph.

---

## 8. Test mode (mock AI + in-memory graph)

**Decision:** two switches in `.env.local`:
- `MOCK_LLM=1` returns a sample extraction instead of calling Claude.
- `GRAPH_STORE=memory` keeps graphs in server memory instead of Neo4j.

**Why:** the app can run and be tested with no keys and no database. Both stores implement the same `GraphStore` interface (`lib/store/types.ts`), so the UI and API never know which one is running. This pattern, an interface with swappable implementations, is called an *adapter*.

---

## 9. Drawing the graph with plain SVG

**Decision:** a hand-written layered layout (`components/GraphView.tsx`), no graph library.

**Why:** a 3–4 column layered graph is easy to position by hand, and it reads as a *story* from left to right, which a force-directed "hairball" doesn't. Skills are ordered by the average height of the accomplishments that prove them, which reduces crossing lines.

**Later:** if graphs get big, consider a library such as Cytoscape.js.

---

## 10. Theory 1: two graphs joined by shared Skill nodes (Dec 10, 2026)

**The theory (Dee's sketch):**

1. The user describes their professional experience, skills and accomplishments in plain language. It becomes a graph.
2. The user pastes a job description. It also becomes a graph.
3. A Cypher query starts from the job graph, walks it one requirement at a time, and finds matching evidence in the career graph.
4. The query returns the curated evidence for the resume.
5. The AI writes an ATS-friendly resume from that evidence.

**Decision:** keep two logically separate graphs, joined through one shared layer.

- **Career graph:** one per user, permanent and always growing. Holds everything the person has done, relevant to the current job or not.
- **Job graph:** one per job description, made for one application and can be thrown away.
- **Skill nodes:** shared by both. This is the "handshake" layer.

```
(:Job)-[:REQUIRES {priority}]->(:Skill)<-[:DEMONSTRATES]-(:Accomplishment)
(:Job)-[:AT]->(:Organization)
```

The matching query:

```cypher
MATCH (job:Job {id:$jobId})-[:REQUIRES]->(s:Skill)
      <-[:DEMONSTRATES]-(acc:Accomplishment)
      <-[:ACHIEVED]-(r:Role)<-[:HELD_ROLE]-(:Person {userId:$uid})
RETURN s.name, acc, r
```

**Why shared skills and not two fully separate graphs:** Cypher can only follow paths that connect. With no shared nodes, matching becomes fuzzy text comparison ("drove alignment with execs" vs. "stakeholder management"), which Cypher can't do. With shared Skill nodes, matching is one path traversal.

**Where the hard work moves to:** when a job description comes in, the AI has to map its wording onto existing Skill ids, the same way it already does for experience (#5, #6).

**Considered:** two disconnected graphs matched with text or embedding similarity. Harder to explain, and it doesn't test the graph hypothesis (#1).

---

## 11. Accomplishments are captured in XYZ form

**Decision:** each Accomplishment holds three parts:
- **What you did** (the task or responsibility)
- **How you did it** (method, tools, people involved)
- **What changed** (the result, with a number if one exists)

**Why:** "what was done" and "how" overlapped in the first sketch, and nothing captured the outcome. These three map straight onto the XYZ bullet format ("Accomplished X, as measured by Y, by doing Z"). If no number exists, the extraction lists it as missing rather than inventing one (honesty rules, #6).

---

## 12. Cypher picks the evidence; the AI writes the resume

**Decision:** two separate steps.
1. **Select (Cypher):** return the accomplishments that prove the job's requirements, ranked by weighted coverage. Required skills count more than preferred ones (the `priority` on `REQUIRES`), and direct proof counts more than supporting (the `weight` on `DEMONSTRATES`).
2. **Write (AI):** turn the selected evidence into an ATS-friendly resume that tells one coherent story, using the job description's wording.

**Why:** a query returns nodes, not prose. Keeping the steps apart also keeps the output honest: the AI can only rephrase evidence the graph actually found.

---

## 13. What gets taken from a job description

| Job description part | Kept? | Where it goes |
|---|---|---|
| Required skills | Yes | `REQUIRES {priority: "required"}` → Skill |
| Preferred skills | Yes | `REQUIRES {priority: "preferred"}` → Skill |
| What you will do | Yes | Also mapped to Skills; wording kept for the writing step |
| About the company | Yes | Properties on the Organization node (mission, values, industry) |
| Benefits and compensation | No | Doesn't affect the resume |

**Why keep "about the company":** after the MVP, a cover letter will read from the same Organization node as the resume. That keeps the resume, the cover letter and the job description telling the same story.

---

## 14. Requirements with no evidence are gaps

**Decision:** any `REQUIRES` skill with no path to one of the user's accomplishments is reported as a gap.

**Why:** gaps feed directly into the gap interview (Milestone 4). It asks the user about experience they may have left out, instead of the resume quietly skipping the requirement.

---

## 15. Product promise: a story that passes the first scan

**The promise to users:** "Tell us your story in plain words. We turn it into a resume that tells one clear story to a recruiter and is always readable by the ATS, covering every requirement you can prove."

This is how we differ from keyword-first tools such as Teal, Jobscan and Rezi. They tune a resume *document* toward a job's keywords. We start from everything the person has done and pick the *proof* that fits the job.

**What "pass the first scan" means, and what we control:**

| Part of the first scan | What it checks | Do we control it? |
|---|---|---|
| Parsing | Can the ATS read the file correctly? | **Yes, fully:** single column, standard headings, real text, no tables or graphics |
| Keyword match | Recruiters search and rank by job description terms | **Yes:** every required skill with proof appears in the job's own wording |
| Knockout questions | Work authorization, years of experience, location, degree | **No:** these are usually application-form answers, not the resume |

**Why we don't promise "always passes":** no tool can control the knockout questions, and a requirement with no proof can't be covered honestly. So we promise always readable, full coverage of what you can prove, and gaps shown up front instead of faked.

---

## 16. A narrative-arc step before writing

**Decision:** between selecting evidence (#12, step 1) and writing (#12, step 2), the AI picks one **narrative arc** for this job. Example for Alex → TPM: "engineer who learned to align people, then delivered programs."

The writing step then:
- states the arc in the summary,
- orders and phrases each role's bullets so the role shows one step of the arc,
- drops evidence that doesn't serve the arc, even if it scores well.

**Why:** ranking alone gives a strong *list*. A recruiter needs a *story*. The skill links that run across roles in the graph are the threads an arc is built from, so this step uses the graph in a way keyword tools can't.

---

## 17. Acceptance criteria for every generated resume

A resume ships to the user only if it meets all of these:

1. **Parses cleanly:** a plain-text extraction (what the ATS sees) keeps every section, role, date and bullet in order.
2. **Covers what's provable:** every required skill that has proof appears in the job's own words.
3. **Traceable:** every bullet links back to a real Accomplishment node, and no number appears that isn't in the graph.
4. **One arc:** the summary names one arc, and each role supports it.
5. **One page.**

**Why:** these turn the promise in #15 into checks the app can run automatically, and they're the measures for the blind test (#1).

---

## 18. Capture any win, any size, any time, in plain words

**Decision:** users can add wins whenever they happen, big or small, by just describing them in natural language, with no need to write a proper bullet. Each entry is extracted into one or more Accomplishment nodes (XYZ form, #11) and **added** to the existing career graph.

**Changes:** replaces the "Rebuilding replaces the profile" rule in #4. Adding a win now writes new nodes into the graph instead of rebuilding the whole profile. A full rebuild stays available as an explicit action.

**What the app does with a small win:**
- drafts the XYZ parts and links it to skills, even if it seems minor,
- asks one short follow-up when the result or a number is missing (never invents one, #6),
- shows how the win connects to the user's existing threads (the "insights": which skills it strengthens, which arcs it supports).

**Why:** people forget small wins by the time they apply, and small wins often prove exactly the skill a job asks for. Capturing them as they happen makes the career graph compound (#10). It also removes the hardest part of resume writing: turning raw experience into polished bullets.

**Considered:** asking users to write bullets themselves (the friction we're trying to remove); only collecting experience at resume time (loses small wins).

---

## Milestones

1. ✅ Plain language → graph → saved → drawn
2. Job description → job graph on the same Skill nodes (required / preferred, company info) → coverage scores and gaps
3. Cypher selects and ranks evidence → narrative arc → AI writes a 1-page ATS-friendly resume that meets the acceptance criteria (#17)
4. Quick-add wins any time (#18) + gap interview → both add or edit single accomplishments in the graph
5. (Post-MVP) Cover letter using the same company and job context as the resume
