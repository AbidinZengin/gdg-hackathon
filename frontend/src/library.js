// Klasör ağacı: klasörler parentId, defterler folderId ile bağlanır; null en üst seviyedir.
const byName = (key) => (a, b) => a[key].localeCompare(b[key], "tr");

export function childrenOf(library, parentId) {
  const known = new Set(library.folders.map((f) => f.id));
  const parent = (id) => (known.has(id) ? id : null); // üst klasörü gelmeyen kayıt kaybolmasın
  return {
    folders: library.folders.filter((f) => parent(f.parentId) === parentId).sort(byName("name")),
    notebooks: library.notebooks.filter((n) => parent(n.folderId) === parentId).sort(byName("title")),
  };
}

// Kökten klasöre giden yol: [Okul, Matematik 1]
export function pathOf(library, folderId) {
  const path = [];
  let folder = library.folders.find((f) => f.id === folderId);
  while (folder && !path.includes(folder)) {
    path.unshift(folder);
    folder = library.folders.find((f) => f.id === path[0].parentId);
  }
  return path;
}

export const pathName = (library, folderId) =>
  pathOf(library, folderId)
    .map((f) => f.name)
    .join(" > ");

export const countNotebooks = (library, folderId) =>
  library.notebooks.filter((n) => pathOf(library, n.folderId).some((f) => f.id === folderId)).length;

// Klasör kendi içine taşınamaz
export const foldersOutside = (library, folderId) =>
  library.folders
    .filter((f) => !pathOf(library, f.id).some((p) => p.id === folderId))
    .map((f) => ({ id: f.id, name: pathName(library, f.id) }))
    .sort(byName("name"));
