from pathlib import Path

from app.models import Criteria
from app.rubric import CRITERIA
from docs.build_rubric import render


def test_rubric_and_validator_stay_aligned():
    assert set(Criteria.model_fields) == set(CRITERIA)
    assert (Path(__file__).resolve().parents[1] / "docs/RUBRIC.md").read_text(
        encoding="utf8"
    ) == render()
