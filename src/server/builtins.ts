import type { Data } from "../core/types.ts";

export function executeBuiltin(id: string, input: Data): Data {
  if (id === "orders") {
    const amount = input.amount as number;
    if (amount <= 0 || amount > 1_000_000)
      throw new Error("مبلغ الطلب يجب أن يكون أكبر من صفر وحتى مليون.");
    // Demonstration pricing only. Production money requires decimal/minor-unit contracts.
    const discount = amount >= 200 ? Math.round(amount * 0.1 * 100) / 100 : 0;
    return {
      customer: input.customer,
      amount,
      discount,
      total: Math.round((amount - discount) * 100) / 100,
    };
  }
  if (id === "numbers") return { value: input.amount };
  throw new Error("مكوّن TypeScript غير مسجل.");
}
