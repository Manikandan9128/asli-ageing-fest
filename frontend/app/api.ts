const unavailable = "The event service is unavailable. Please try again shortly.";

export async function api(path: string, method = "GET", body?: unknown) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    let response: Response;
    try {
      response = await fetch("/api" + path, {
        method,
        credentials: "same-origin",
        signal: controller.signal,
        headers: body instanceof FormData ? {} : { "Content-Type": "application/json" },
        body: body instanceof FormData ? body : body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new Error(unavailable + " Check your internet connection if the problem continues.");
    }
    if ([502, 503, 504].includes(response.status)) throw new Error(unavailable);
    let data;
    try { data = await response.json(); }
    catch { throw new Error(unavailable); }
    if (!response.ok) {
      if (typeof data?.detail === "string") throw new Error(data.detail);
      if (Array.isArray(data?.detail)) throw new Error(data.detail.map((issue: {msg?: string}) => issue.msg || "Invalid input").join("; "));
      throw new Error(response.status >= 500 ? unavailable : "Please check your details and try again.");
    }
    return data;
  } finally { clearTimeout(timeout); }
}
