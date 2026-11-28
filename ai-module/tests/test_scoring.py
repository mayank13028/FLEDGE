import pytest

from app.checks import inspect
from app.models import Profile
from app.rubric import DEFAULT_WEIGHTS, score


@pytest.mark.parametrize("n,label", [(69.9, "normal"), (70, "premium"), (70.1, "premium")])
def test_boundary(n, label):
    assert score(dict.fromkeys(DEFAULT_WEIGHTS, n / 10), DEFAULT_WEIGHTS, 70) == (n, label)


def test_missing():
    c = inspect(Profile(startup_id=1))
    assert c.completeness == 0 and "funding.shareholding" in c.missing
