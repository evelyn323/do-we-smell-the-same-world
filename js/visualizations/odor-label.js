export function odorLabel(name) {
  // Lowercase title-cased name words. Single-letter locants and stereo
  // identifiers, element symbols, and mixed-case or all-caps notation stay intact.
  return name.trim().replace(/\b[A-Z][a-z]{2,}\b/g, word => word.toLowerCase());
}
