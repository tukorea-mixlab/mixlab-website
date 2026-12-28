// Native widths of the recovered covers. The original 1024px copies serve smaller tiles.
const nativeWidths: Record<string, number> = {
  '/media/5e12edbf1a61.webp': 1921,
  '/media/4f8e001d1fe6.webp': 2048,
  '/media/7b6489a7fb00.webp': 1424,
  '/media/fbeff59d1904.webp': 2048,
  '/media/2689e2ec233f.webp': 2048,
  '/media/ae58417e67b9.webp': 2048,
  '/media/90988bffa9fe.webp': 1280,
  '/media/24dd6a619c25.webp': 1921,
  '/media/241da7afc0ca.webp': 1921,
  '/media/41e2e23b51ef.webp': 2048,
  '/media/60a4c76fbe50.webp': 2048,
};

export function projectImageSource(src: string) {
  const width = nativeWidths[src];
  return width ? src.replace('.webp', '-' + width + '.webp') : src;
}

export function projectImageCandidates(src: string) {
  const width = nativeWidths[src];
  return width ? src + ' 1024w, ' + projectImageSource(src) + ' ' + width + 'w' : undefined;
}
