// Round5 PixelLab /normal-map outputs (convention: opengl, mode: lite).
// Provenance: assets/pixellab/upgrade/normals/manifest.json
export const UPGRADE_NORMALS = Object.freeze({
  convention: 'opengl',
  floor: {
    'bleeding-seam': { image: 'upgrade/normals/floor-bleeding-seam.png', frame: 32, frames: 4, kind: 'iso' },
    bellworks: { image: 'upgrade/normals/floor-bellworks.png', frame: 32, frames: 4, kind: 'iso' },
    'caldera-cistern': { image: 'upgrade/normals/floor-caldera-cistern.png', frame: 32, frames: 4, kind: 'iso' },
    'crown-rootworks': { image: 'upgrade/normals/floor-crown-rootworks.png', frame: 32, frames: 4, kind: 'iso' },
  },
  playerIdle: {
    image: 'upgrade/normals/player-idle.png', frame: 64, frames: 32, framesPerDirection: 4,
    dirs: ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'], kind: 'character',
  },
});
