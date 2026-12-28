export const tipMapImage = '/media/contact-directions.webp';

export function isTipLocation(address: string) {
  return /산기대학로\s*237(?![\d-])/.test(address) && /TIP|기술혁신파크/i.test(address);
}
