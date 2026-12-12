export async function api<T>(
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/${path}`, {
    method: body === undefined ? "GET" : "POST",
    headers:
      body === undefined
        ? undefined
        : { "Content-Type": "application/json", "X-Nasaq-Client": "local" },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal,
  });
  let result;
  try {
    result = await response.json();
  } catch {
    throw new Error("الخادم لم يُعد نتيجة مفهومة. تحقق من تشغيل نسق محليًا.");
  }
  if (!response.ok) throw new Error(result.error ?? "تعذّر إكمال الطلب.");
  return result as T;
}
