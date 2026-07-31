"""Catalogue statique des modeles de documents.

Ce ne sont pas des lignes vides avec juste un titre: chaque modele a un
vrai contenu de depart (structure + texte d'exemple), pour que "utiliser
un modele" cree un document immediatement exploitable, pas une coquille
vide qui oblige l'utilisateur a tout retaper depuis zero.

Pas de table en base pour ca: ce catalogue est fixe (meme contenu pour
tout le monde), donc un simple dict Python suffit — pas besoin de
CRUD ni de migration pour une liste qui ne change pas par utilisateur.
"""

TEMPLATES = [
    {
        "id": "meeting-notes",
        "title": "Meeting Notes",
        "category": "Business",
        "description": "Structured notes for any team meeting: attendees, agenda, decisions, action items.",
        "content": (
            "<h1>Meeting Notes</h1>"
            "<p><strong>Date:</strong> [date] &nbsp;|&nbsp; <strong>Attendees:</strong> [names]</p>"
            "<h2>Agenda</h2>"
            "<ul><li>[Topic 1]</li><li>[Topic 2]</li><li>[Topic 3]</li></ul>"
            "<h2>Discussion</h2>"
            "<p>[Summarize what was discussed for each agenda item.]</p>"
            "<h2>Decisions</h2>"
            "<ul><li>[Decision made]</li></ul>"
            "<h2>Action Items</h2>"
            "<ul><li>[Owner] &mdash; [Task] &mdash; [Due date]</li></ul>"
        ),
    },
    {
        "id": "sprint-review",
        "title": "Sprint Review",
        "category": "Technical",
        "description": "End-of-sprint summary: what shipped, what's blocked, and what's next.",
        "content": (
            "<h1>Sprint Review \u2014 [Sprint number]</h1>"
            "<p><strong>Sprint dates:</strong> [start] \u2013 [end]</p>"
            "<h2>Completed</h2>"
            "<ul><li>[Ticket/feature]</li></ul>"
            "<h2>In Progress / Carried Over</h2>"
            "<ul><li>[Ticket] &mdash; [reason]</li></ul>"
            "<h2>Blockers</h2>"
            "<ul><li>[Blocker and who owns unblocking it]</li></ul>"
            "<h2>Next Sprint Goals</h2>"
            "<ul><li>[Goal]</li></ul>"
        ),
    },
    {
        "id": "research-paper",
        "title": "Research Paper Outline",
        "category": "Research",
        "description": "A standard academic structure to start drafting a paper.",
        "content": (
            "<h1>[Paper Title]</h1>"
            "<p><em>[Author name(s)] &mdash; [Institution]</em></p>"
            "<h2>Abstract</h2>"
            "<p>[150\u2013250 word summary of the problem, method, and findings.]</p>"
            "<h2>1. Introduction</h2>"
            "<p>[Motivate the problem and state the research question.]</p>"
            "<h2>2. Related Work</h2>"
            "<p>[Summarize prior work and how this paper differs.]</p>"
            "<h2>3. Method</h2>"
            "<p>[Describe the approach, data, and experimental setup.]</p>"
            "<h2>4. Results</h2>"
            "<p>[Present findings, ideally with a table or figure.]</p>"
            "<h2>5. Conclusion</h2>"
            "<p>[Summarize contributions and future work.]</p>"
            "<h2>References</h2>"
            "<p>[1] [Citation]</p>"
        ),
    },
    {
        "id": "professional-resume",
        "title": "Professional Resume",
        "category": "HR",
        "description": "A clean, ATS-friendly resume structure.",
        "content": (
            "<h1>[Full Name]</h1>"
            "<p>[Email] &nbsp;|&nbsp; [Phone] &nbsp;|&nbsp; [City, Country] &nbsp;|&nbsp; [LinkedIn/Portfolio]</p>"
            "<h2>Summary</h2>"
            "<p>[2\u20133 sentences on your background and what you're looking for.]</p>"
            "<h2>Experience</h2>"
            "<p><strong>[Job Title] \u2014 [Company]</strong><br>[Start] \u2013 [End]</p>"
            "<ul><li>[Achievement with a measurable result.]</li></ul>"
            "<h2>Education</h2>"
            "<p><strong>[Degree] \u2014 [School]</strong><br>[Year]</p>"
            "<h2>Skills</h2>"
            "<p>[Skill], [Skill], [Skill]</p>"
        ),
    },
    {
        "id": "cover-letter",
        "title": "Cover Letter",
        "category": "HR",
        "description": "A short, direct cover letter structure.",
        "content": (
            "<p>[Date]</p>"
            "<p>Dear [Hiring Manager's name],</p>"
            "<p>[Opening: the role you're applying for and a one-line hook on why you're a fit.]</p>"
            "<p>[Middle paragraph: 1\u20132 concrete examples of relevant experience or results.]</p>"
            "<p>[Closing: why this company specifically, and a call to action.]</p>"
            "<p>Sincerely,<br>[Your name]</p>"
        ),
    },
    {
        "id": "business-proposal",
        "title": "Business Proposal",
        "category": "Business",
        "description": "A structure for pitching a project, partnership, or service to a client.",
        "content": (
            "<h1>Proposal: [Project Name]</h1>"
            "<p><strong>Prepared for:</strong> [Client] &nbsp;|&nbsp; <strong>Date:</strong> [date]</p>"
            "<h2>Problem</h2>"
            "<p>[What problem is the client facing?]</p>"
            "<h2>Proposed Solution</h2>"
            "<p>[What you're proposing to do about it.]</p>"
            "<h2>Scope & Deliverables</h2>"
            "<ul><li>[Deliverable 1]</li><li>[Deliverable 2]</li></ul>"
            "<h2>Timeline</h2>"
            "<p>[Key milestones and dates.]</p>"
            "<h2>Pricing</h2>"
            "<p>[Cost breakdown.]</p>"
        ),
    },
    {
        "id": "api-documentation",
        "title": "API Documentation",
        "category": "Technical",
        "description": "A template for documenting a single REST endpoint.",
        "content": (
            "<h1>[Endpoint Name]</h1>"
            "<p><code>[METHOD] /api/[path]</code></p>"
            "<h2>Description</h2>"
            "<p>[What this endpoint does.]</p>"
            "<h2>Authentication</h2>"
            "<p>[e.g., Bearer token required.]</p>"
            "<h2>Request Parameters</h2>"
            "<table><tr><th>Name</th><th>Type</th><th>Required</th><th>Description</th></tr>"
            "<tr><td>[param]</td><td>[type]</td><td>[yes/no]</td><td>[description]</td></tr></table>"
            "<h2>Response</h2>"
            "<pre><code>{\n  \"field\": \"value\"\n}</code></pre>"
            "<h2>Errors</h2>"
            "<p>[Status codes and what they mean.]</p>"
        ),
    },
    {
        "id": "case-study",
        "title": "Case Study",
        "category": "Marketing",
        "description": "A structure for telling a customer success story.",
        "content": (
            "<h1>[Customer Name]: [One-line result, e.g. \"Cut onboarding time by 40%\"]</h1>"
            "<h2>The Challenge</h2>"
            "<p>[What problem was the customer facing before?]</p>"
            "<h2>The Solution</h2>"
            "<p>[What they did / how they used your product.]</p>"
            "<h2>The Results</h2>"
            "<ul><li>[Metric 1]</li><li>[Metric 2]</li></ul>"
            "<blockquote><p>\"[A quote from the customer.]\" &mdash; [Name, Title]</p></blockquote>"
        ),
    },
    {
        "id": "product-requirements",
        "title": "Product Requirements Doc",
        "category": "Technical",
        "description": "A PRD structure for scoping a new feature before building it.",
        "content": (
            "<h1>PRD: [Feature Name]</h1>"
            "<p><strong>Author:</strong> [name] &nbsp;|&nbsp; <strong>Status:</strong> Draft</p>"
            "<h2>Problem</h2>"
            "<p>[What user problem does this solve, and how do we know it's real?]</p>"
            "<h2>Goals</h2>"
            "<ul><li>[Measurable goal]</li></ul>"
            "<h2>Non-Goals</h2>"
            "<ul><li>[Explicitly out of scope]</li></ul>"
            "<h2>Proposed Solution</h2>"
            "<p>[High-level approach.]</p>"
            "<h2>Success Metrics</h2>"
            "<ul><li>[Metric and target]</li></ul>"
            "<h2>Open Questions</h2>"
            "<ul><li>[Question]</li></ul>"
        ),
    },
    {
        "id": "weekly-status-report",
        "title": "Weekly Status Report",
        "category": "Business",
        "description": "A concise weekly update for stakeholders.",
        "content": (
            "<h1>Weekly Status \u2014 Week of [date]</h1>"
            "<h2>Highlights</h2>"
            "<ul><li>[Key win or milestone]</li></ul>"
            "<h2>In Progress</h2>"
            "<ul><li>[Task] &mdash; [% complete or expected date]</li></ul>"
            "<h2>Risks & Blockers</h2>"
            "<ul><li>[Risk and mitigation]</li></ul>"
            "<h2>Next Week</h2>"
            "<ul><li>[Planned focus]</li></ul>"
        ),
    },
    {
        "id": "job-posting",
        "title": "Job Posting",
        "category": "HR",
        "description": "A structure for writing a clear, candidate-friendly job ad.",
        "content": (
            "<h1>[Job Title]</h1>"
            "<p><strong>Location:</strong> [city / remote] &nbsp;|&nbsp; <strong>Type:</strong> [full-time / contract]</p>"
            "<h2>About the Role</h2>"
            "<p>[2\u20133 sentences on what this person will actually do.]</p>"
            "<h2>Responsibilities</h2>"
            "<ul><li>[Responsibility]</li></ul>"
            "<h2>Requirements</h2>"
            "<ul><li>[Must-have qualification]</li></ul>"
            "<h2>Nice to Have</h2>"
            "<ul><li>[Bonus qualification]</li></ul>"
            "<h2>How to Apply</h2>"
            "<p>[Application instructions.]</p>"
        ),
    },
    {
        "id": "performance-review",
        "title": "Performance Review",
        "category": "HR",
        "description": "A balanced structure for writing an employee performance review.",
        "content": (
            "<h1>Performance Review \u2014 [Employee Name]</h1>"
            "<p><strong>Review Period:</strong> [dates] &nbsp;|&nbsp; <strong>Reviewer:</strong> [name]</p>"
            "<h2>Key Accomplishments</h2>"
            "<ul><li>[Accomplishment with impact.]</li></ul>"
            "<h2>Strengths</h2>"
            "<ul><li>[Strength, with a concrete example.]</li></ul>"
            "<h2>Areas for Growth</h2>"
            "<ul><li>[Area, framed constructively.]</li></ul>"
            "<h2>Goals for Next Period</h2>"
            "<ul><li>[Specific, measurable goal.]</li></ul>"
        ),
    },
    {
        "id": "blog-post-outline",
        "title": "Blog Post Outline",
        "category": "Marketing",
        "description": "A structure for drafting a blog post that actually gets read.",
        "content": (
            "<h1>[Working Title]</h1>"
            "<p><em>[One-sentence promise: what will the reader get from this post?]</em></p>"
            "<h2>Hook</h2>"
            "<p>[Opening line or story that pulls the reader in.]</p>"
            "<h2>Main Points</h2>"
            "<ul><li>[Point 1]</li><li>[Point 2]</li><li>[Point 3]</li></ul>"
            "<h2>Examples / Evidence</h2>"
            "<p>[Data, case studies, or examples backing the main points.]</p>"
            "<h2>Conclusion & Call to Action</h2>"
            "<p>[Summarize, and tell the reader what to do next.]</p>"
        ),
    },
    {
        "id": "press-release",
        "title": "Press Release",
        "category": "Marketing",
        "description": "Standard press release format for an announcement.",
        "content": (
            "<p><strong>FOR IMMEDIATE RELEASE</strong></p>"
            "<h1>[Headline: the news, stated plainly]</h1>"
            "<p><em>[City, Date]</em> &mdash; [Opening paragraph: who, what, when, where, why \u2014 the core news in one paragraph.]</p>"
            "<p>[Second paragraph: supporting detail or context.]</p>"
            "<blockquote><p>\"[Quote from a spokesperson.]\" &mdash; [Name, Title]</p></blockquote>"
            "<h2>About [Company]</h2>"
            "<p>[Boilerplate company description.]</p>"
            "<h2>Media Contact</h2>"
            "<p>[Name, email, phone.]</p>"
        ),
    },
    {
        "id": "literature-review",
        "title": "Literature Review",
        "category": "Research",
        "description": "A structure for synthesizing existing research on a topic.",
        "content": (
            "<h1>Literature Review: [Topic]</h1>"
            "<h2>Scope</h2>"
            "<p>[What question is this review trying to answer, and what's included/excluded?]</p>"
            "<h2>Themes</h2>"
            "<h3>[Theme 1]</h3>"
            "<p>[Synthesize what multiple sources say about this theme, not just one at a time.]</p>"
            "<h3>[Theme 2]</h3>"
            "<p>[Same.]</p>"
            "<h2>Gaps in the Literature</h2>"
            "<p>[What hasn't been studied yet, or where findings conflict.]</p>"
            "<h2>References</h2>"
            "<p>[1] [Citation]</p>"
        ),
    },
    {
        "id": "sprint-retrospective",
        "title": "Sprint Retrospective",
        "category": "Technical",
        "description": "A structure for a team retro: what worked, what didn't, what to change.",
        "content": (
            "<h1>Retrospective \u2014 [Sprint number]</h1>"
            "<h2>What Went Well</h2>"
            "<ul><li>[Thing worth repeating.]</li></ul>"
            "<h2>What Didn't Go Well</h2>"
            "<ul><li>[Thing that caused friction.]</li></ul>"
            "<h2>Ideas to Try</h2>"
            "<ul><li>[Concrete experiment for next sprint.]</li></ul>"
            "<h2>Action Items</h2>"
            "<ul><li>[Owner] &mdash; [Action] &mdash; [By when]</li></ul>"
        ),
    },
]

CATEGORIES = sorted({t["category"] for t in TEMPLATES})


def get_template_or_none(template_id: str) -> dict | None:
    return next((t for t in TEMPLATES if t["id"] == template_id), None)
