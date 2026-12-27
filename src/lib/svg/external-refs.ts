/**
 * An address outside the file, with its attribute. The whole value goes with it:
 * leaving the rest of the address behind made the file unreadable.
 */
const LOCAL = '#|data:image\\/(?:png|jpeg|gif|webp)'
const EXTERNAL_REFS = new RegExp(`\\s(?:href|src|xlink:href)\\s*=\\s*(?:"(?!${LOCAL})[^"]*"|'(?!${LOCAL})[^']*')`, 'gi')

export const stripExternalRefs = (svg: string): string => svg.replace(EXTERNAL_REFS, '')
