"""
Shared helper for evaluating publication visibility status on `public.outputs`.
"""

from typing import Any, Mapping, Optional


def _is_published_output(row: Optional[Mapping[str, Any]]) -> bool:
    """
    Return True only when `outputs.status` is exactly lowercase `'published'`.

    All other statuses (e.g. 'draft', 'archived', 'under_review', 'unpublished',
    mixed-case 'Published', empty, or unknown values) are denied by default.
    """
    if not isinstance(row, Mapping):
        return False
    return row.get("status") == "published"
