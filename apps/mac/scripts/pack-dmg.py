# /// script
# requires-python = ">=3.12"
# dependencies = ["dmgbuild"]
# ///
"""Packs dist/Tarsomnia.app into a DMG. Run through build-dmg.sh. Usage: pack-dmg.py BACKGROUND.jpg OUT.dmg"""
import sys

import dmgbuild

background, out = sys.argv[1:]
dmgbuild.build_dmg(
    out,
    "Tarsomnia",
    settings={
        "files": ["dist/Tarsomnia.app"],
        "symlinks": {"Applications": "/Applications"},
        "icon": "Resources/AppIcon.icns",
        "background": background,
        "format": "UDZO",
        "window_rect": ((300, 300), (660, 568)),
        "icon_size": 112,
        "text_size": 13,
        "icon_locations": {"Tarsomnia.app": (165, 165), "Applications": (495, 165)},
        "show_toolbar": False,
        "show_status_bar": False,
        "show_pathbar": False,
        "show_sidebar": False,
        "show_tab_view": False,
    },
)
