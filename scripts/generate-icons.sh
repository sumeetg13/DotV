#!/bin/bash

# Icon Generation Script for DotV PWA
# This script generates placeholder icons for the PWA manifest
# For production, replace with actual designed icons

ICON_DIR="./public/icons"
SCREENSHOT_DIR="./public/screenshots"

# Create directories if they don't exist
mkdir -p "$ICON_DIR"
mkdir -p "$SCREENSHOT_DIR"

# Simple SVG icon that can be converted to PNG
cat > "$ICON_DIR/icon-template.svg" << 'EOF'
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="100" fill="#1E3A8A"/>
  <circle cx="256" cy="180" r="80" fill="#FFFFFF"/>
  <rect x="156" y="280" width="200" height="120" rx="10" fill="#FFFFFF"/>
  <circle cx="216" cy="340" r="30" fill="#1E3A8A"/>
  <circle cx="296" cy="340" r="30" fill="#1E3A8A"/>
</svg>
EOF

# Create placeholder PNG files using ImageMagick if available
if command -v convert &> /dev/null; then
    echo "Generating icons using ImageMagick..."

    # Generate various icon sizes
    sizes=(16 32 72 96 120 128 144 152 180 192 384 512)

    for size in "${sizes[@]}"; do
        convert "$ICON_DIR/icon-template.svg" -resize "${size}x${size}" "$ICON_DIR/icon-${size}x${size}.png"
        echo "Generated icon-${size}x${size}.png"
    done

    # Generate maskable icons
    for size in 192 512; do
        convert -size "${size}x${size}" xc:none -fill "#1E3A8A" -draw "roundRectangle 0,0,$size,$size,40,40" \
                -alpha transparent -draw "circle $((size/2)),$((size/2)) $((size/2)),20" \
                "$ICON_DIR/maskable-icon-${size}x${size}.png"
        echo "Generated maskable-icon-${size}x${size}.png"
    done

    echo "Icon generation complete!"
else
    echo "ImageMagick not found. Please install ImageMagick or manually create icons."
    echo "SVG template created at: $ICON_DIR/icon-template.svg"
    echo ""
    echo "Required icon sizes:"
    echo "16, 32, 72, 96, 120, 128, 144, 152, 180, 192, 384, 512"
    echo ""
    echo "On macOS with ImageMagick:"
    echo "  brew install imagemagick"
    echo ""
    echo "On Ubuntu/Debian:"
    echo "  sudo apt-get install imagemagick"
    echo ""
    echo "On Windows:"
    echo "  Download from: https://imagemagick.org/script/download.php"
fi

# Create favicon.ico placeholder
cat > "$ICON_DIR/favicon.ico" << 'EOF'
AAABAAEAEBAAAAEAIABoBAAAFgAAACgAAAAQAAAAIAAAAAEAIAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wAzMzMDMzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wDMzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz/zMzM/8zMzP/MzMz////AP///wD///8A////AP///wD///8A////AP///wD///8A////AP///wA=
EOF

# Create browserconfig.xml
cat > "./public/browserconfig.xml" << 'EOF'
<?xml version="1.0" encoding="utf-8"?>
<browserconfig>
    <msapplication>
        <tile>
            <square70x70logo src="/icons/icon-72x72.png"/>
            <square150x150logo src="/icons/icon-152x152.png"/>
            <square310x310logo src="/icons/icon-310x310.png"/>
            <TileColor>#1E3A8A</TileColor>
        </tile>
    </msapplication>
</browserconfig>
EOF

echo "PWA icon setup complete!"
echo "Icon directory: $ICON_DIR"
echo "Screenshot directory: $SCREENSHOT_DIR"
echo ""
echo "Next steps:"
echo "1. If ImageMagick wasn't available, manually convert the SVG to PNG files"
echo "2. Add actual app screenshots to: $SCREENSHOT_DIR"
echo "3. Test the PWA install functionality in your browser"
