from pydantic import BaseModel, Field

# Actions supportees par l'assistant IA de l'editeur. Chacune correspond a
# un system prompt different dans app/api/routes/assist.py.
ASSIST_ACTIONS = {
    "continue",
    "improve",
    "simplify",
    "shorten",
    "expand",
    "summarize",
    "fix_grammar",
    "professional_tone",
    "casual_tone",
    "academic_tone",
    "translate",
}


class AssistRequest(BaseModel):
    action: str = Field(description=f"One of: {', '.join(sorted(ASSIST_ACTIONS))}")
    text: str = Field(min_length=1, max_length=20000)
    target_language: str | None = Field(
        default=None, description="Required when action='translate' (e.g. 'French', 'Spanish')."
    )


class AssistResponse(BaseModel):
    result: str
