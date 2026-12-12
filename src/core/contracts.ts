import type { FieldType, Schema, JsonValue } from "./types.ts";
export function validateContract(value: unknown, schema: Schema): string[] {
  const errors: string[] = [];
  let nodes = 0;
  const fail = (path: string, message: string) => {
    if (errors.length < 32) errors.push(`${path}: ${message}`);
  };
  const visit = (
    data: unknown,
    type: FieldType,
    path: string,
    depth: number,
  ): void => {
    if (++nodes > 2048 || depth > 8) {
      fail(path, "تجاوز حد تعقيد البيانات");
      return;
    }
    if (typeof type === "string") {
      if (typeof data !== type) {
        fail(path, `مطلوب ${type}`);
        return;
      }
      if (
        type === "number" &&
        (!Number.isFinite(data) || Math.abs(data as number) > 1e9)
      )
        fail(path, "العدد يجب أن يكون محدودًا وبين -1e9 و1e9");
      if (type === "string" && (data as string).length > 500)
        fail(path, "الحد الأقصى 500 حرف");
    } else if ("array" in type) {
      if (!Array.isArray(data)) {
        fail(path, "مطلوب قائمة");
        return;
      }
      if (data.length > Math.min(type.maxItems, 100)) {
        fail(path, "تجاوز حد عناصر القائمة");
        return;
      }
      for (let i = 0; i < data.length && errors.length < 32; i++)
        visit(data[i], type.array, `${path}[${i}]`, depth + 1);
    } else {
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        fail(path, "مطلوب كائن JSON");
        return;
      }
      const record = data as Record<string, unknown>;
      for (const [key, field] of Object.entries(type.object)) {
        if (!Object.hasOwn(record, key)) fail(`${path}.${key}`, "حقل مطلوب");
        else visit(record[key], field, `${path}.${key}`, depth + 1);
      }
      for (const key of Object.keys(record))
        if (!Object.hasOwn(type.object, key))
          fail(`${path}.${key}`, "حقل غير معلن");
    }
  };
  visit(value, { object: schema }, "input", 0);
  return errors;
}
export function sampleField(type: FieldType): JsonValue {
  if (type === "string") return "اختبار نسق";
  if (type === "number") return 120;
  if (type === "boolean") return true;
  if (typeof type === "string") throw new Error("Unknown field type");
  if ("array" in type) return [sampleField(type.array)];
  return Object.fromEntries(
    Object.entries(type.object).map(([key, field]) => [
      key,
      sampleField(field),
    ]),
  );
}
