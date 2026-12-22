"""Garde-fou des résumés IA : écarte les réponses qui parlent de la consigne au lieu de
résumer (« je n'ai pas accès aux passages », « pouvez-vous me transmettre… »)."""
from __future__ import annotations

import re

META_RX = re.compile(
    r"(je n'ai pas accès|je n’ai pas accès|aucun passage|pas de passage|passages? (textuels? )?(extraits? )?fournis?"
    r"|les passages fournis|vous ne m'avez|vous ne m’avez|pouvez-vous|pourriez-vous|je dois (vous )?(clarifier|signaler|préciser)"
    r"|j'aurais besoin|j’aurais besoin|merci de (me )?(fournir|transmettre)"
    r"|no passages?|passages? (were |was )?(not )?provided|the passages provided|i (cannot|can't|am unable to) (provide|write|generate)"
    r"|i need the passages|i am ready to generate|i notice that|could you (please )?(provide|share)|please provide"
    r"|\bPASSAGES\b)",
    re.I,
)


def is_meta_answer(text: str) -> bool:
    """Vrai si le « résumé » est en fait un commentaire sur la consigne ou une question."""
    t = (text or "").strip()
    return not t or bool(META_RX.search(t)) or t.endswith("?")
