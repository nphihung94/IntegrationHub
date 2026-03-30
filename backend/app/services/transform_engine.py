"""Transform engine — jq expressions. DEFERRED to post-v1. All methods are no-op."""


def transform(data: dict, expression: str | None) -> dict:
    """Apply jq expression to data. Returns data unchanged in v1 (jq deferred)."""
    if not expression:
        return data
    # TODO post-v1: compile and execute jq expression
    # import pyjq; return pyjq.first(expression, data)
    return data
