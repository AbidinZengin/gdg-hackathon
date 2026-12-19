// REST uçları: API_CONTRACT.md. Adres hep göreli (/api); yerelde Vite backend'e yönlendirir.
const MESSAGES = {
  400: "The request was not accepted.",
  403: "This folder does not belong to you.",
  404: "Not found.",
  413: "The file is too large. PDFs can be up to 20 MB.",
};

async function request(method, path, body) {
  const isForm = body instanceof FormData;
  let res;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body && !isForm ? { "Content-Type": "application/json" } : undefined,
      body: body && !isForm ? JSON.stringify(body) : body,
    });
  } catch {
    throw new Error("Could not reach the server.");
  }
  if (!res.ok) {
    const err = new Error(MESSAGES[res.status] || "The server is not responding right now.");
    err.status = res.status;
    throw err;
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const get = (path) => request("GET", path);
const post = (path, body) => request("POST", path, body);
const patch = (path, body) => request("PATCH", path, body);
// 404: başka cihaz zaten silmiş, sonuç aynı
const remove = (path) =>
  request("DELETE", path).catch((err) => {
    if (err.status !== 404) throw err;
  });

export const api = {
  demoLogin: () => post("/auth/demo"),

  getLibrary: (userId) => get(`/users/${userId}/library`),
  createFolder: (body) => post("/folders", body),
  updateFolder: (id, body) => patch(`/folders/${id}`, body),
  deleteFolder: (id) => remove(`/folders/${id}`),
  createNotebook: (body) => post("/notebooks", body),
  updateNotebook: (id, body) => patch(`/notebooks/${id}`, body),

  deleteNotebook: (id) => remove(`/notebooks/${id}`),

  getPages: (notebookId) => get(`/notebooks/${notebookId}/pages`),
  addPage: (notebookId, background) => post(`/notebooks/${notebookId}/pages`, { background }),
  deletePage: (id) => remove(`/pages/${id}`),
  getPage: (id) => get(`/pages/${id}`),

  runAgent: (body) => post("/agent/run", body),
  getTrace: (runId) => get(`/agent/runs/${runId}/trace`),
  dismissNote: (id) => post(`/annotations/${id}/dismiss`),
  acceptNote: (id) => post(`/annotations/${id}/accept`),

  getCheatsheet: (notebookId) => get(`/notebooks/${notebookId}/cheatsheet`),
  getMistakes: (userId) => get(`/users/${userId}/mistakes`),
  getReviews: (userId) => get(`/users/${userId}/reviews/today`),
  saveReview: (mistakeId, correct) => post(`/mistakes/${mistakeId}/review`, { correct }),

  uploadPdf: (notebookId, userId, file) => {
    const form = new FormData();
    form.append("file", file);
    return post(`/notebooks/${notebookId}/documents?userId=${userId}`, form);
  },
  getDocuments: (notebookId) => get(`/notebooks/${notebookId}/documents`),
  deleteDocument: (id) => remove(`/documents/${id}`),
};
