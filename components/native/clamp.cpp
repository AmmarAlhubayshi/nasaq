#include <stdio.h>
#include <math.h>

template <typename T> class Range {
public:
    static constexpr T clamp(T value, T lower, T upper) {
        return value < lower ? lower : (value > upper ? upper : value);
    }
};

int main() {
    char buffer[256];
    double value;
    int consumed = 0;
    const size_t count = fread(buffer, 1, sizeof(buffer) - 1, stdin);
    buffer[count] = '\0';
    if (sscanf(buffer, "{\"value\":%lf}%n", &value, &consumed) != 1 ||
        consumed == 0 || buffer[consumed] != '\0' || !isfinite(value) || fabs(value) > 1e9) {
        fputs("Invalid NumberValue contract", stderr);
        return 1;
    }
    printf("{\"value\":%.17g}", Range<double>::clamp(value, 0.0, 1000.0));
    return 0;
}
