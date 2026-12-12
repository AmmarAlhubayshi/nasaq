using System.Text.Json;

// One JSON object in, one JSON object out. Diagnostics belong on stderr.
try
{
    var text = Console.In.ReadToEnd();
    if (text.Length > 65_536 || args.Length != 0) throw new ArgumentException();
    using var document = JsonDocument.Parse(text);
    var input = document.RootElement;
    if (input.ValueKind != JsonValueKind.Object || input.EnumerateObject().Count() != 1 ||
        !input.TryGetProperty("value", out var number) || number.ValueKind != JsonValueKind.Number ||
        !number.TryGetDouble(out var value) || !double.IsFinite(value) || Math.Abs(value) > 1_000_000_000)
        throw new ArgumentException();
    var output = value + 3;
    if (!double.IsFinite(output) || Math.Abs(output) > 1_000_000_000) throw new ArgumentException();
    Console.Write(JsonSerializer.Serialize(new { value = output }));
}
catch (Exception error) when (error is JsonException or ArgumentException)
{
    Console.Error.Write("Expected NumberValue with bounded numeric value.");
    Environment.ExitCode = 1;
}
