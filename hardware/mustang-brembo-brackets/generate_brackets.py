#!/usr/bin/env python3
"""Locating blanks for 2015-2023 Mustang S550 + Performance Package / GT350 Brembo.

Knuckle spacing is measured on the car. Stud holes are not in the blank.
Rear plates are the round single and dual adapters.

Run:
  python3 generate_brackets.py
  python3 generate_brackets.py --self-test
"""

from __future__ import annotations

import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
COMMON = HERE.parent / "common"
sys.path.insert(0, str(COMMON))

from config import CONFIG  # noqa: E402
from platform_kit import main_for  # noqa: E402

if __name__ == "__main__":
    sys.exit(main_for(CONFIG, sys.argv[1:], HERE))
