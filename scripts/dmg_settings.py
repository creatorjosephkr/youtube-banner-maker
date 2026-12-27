# dmgbuild settings for ArtMaru (아트마루)
import os

app_path = defines.get("app", "build/ArtMaru.app")
app_name = os.path.basename(app_path)

format = "UDZO"
compression_level = 9

files = [app_path]
symlinks = {"Applications": "/Applications"}

icon = "assets/AppIcon.icns"
background = "assets/installer/dmg-bg.tiff"

window_rect = ((140, 140), (660, 420))
default_view = "icon-view"

show_status_bar = False
show_tab_view = False
show_toolbar = False
show_pathbar = False
show_sidebar = False

arrange_by = None
grid_offset = (0, 0)
grid_spacing = 100
scroll_position = (0, 0)
label_pos = "bottom"
text_size = 13
icon_size = 112

icon_locations = {
    app_name: (185, 222),
    "Applications": (475, 222),
}
