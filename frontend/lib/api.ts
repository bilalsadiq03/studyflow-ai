const API_URL = process.env.NEXT_PUBLIC_API_URL;

export async function apiFetch(
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> {
  if (!API_URL) {
    throw new Error(
      "NEXT_PUBLIC_API_URL is missing. Check frontend/.env.local"
    );
  }

  const baseURL = API_URL.replace(/\/+$/, "");
  const path = endpoint.startsWith("/")
    ? endpoint
    : `/${endpoint}`;

  const url = `${baseURL}/api${path}`;

  console.log("[StudyFlow API]", url);

  return fetch(url, options);
}
